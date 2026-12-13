"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";

const DESIGNATED_STAFF_ID = "8915655f-3fdf-4159-91b5-5897ca2a5f1b";

interface QuoteRow {
  id: string;
  inquiry_reference: string;
  version: number;
  status: string;
  deposit_required_pkr: number | string | null;
  customer_email: string | null;
}

interface DepositStatus {
  verifiedTotalPkr: number;
  depositRequiredPkr: number;
}

function formatPkr(value: number) {
  return `PKR ${value.toLocaleString("en-PK", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;
}

export default function StaffDepositsPage() {
  const router = useRouter();
  const [quotes, setQuotes] = useState<QuoteRow[]>([]);
  const [depositStatuses, setDepositStatuses] = useState<
    Record<string, DepositStatus>
  >({});
  const [loading, setLoading] = useState(true);
  const [errorMessage, setErrorMessage] = useState("");

  useEffect(() => {
    let active = true;

    async function loadQuotes() {
      const supabase = createClient();
      const {
        data: { user },
        error: authError,
      } = await supabase.auth.getUser();

      if (!active) return;

      if (authError || !user) {
        router.replace("/login");
        return;
      }

      if (user.id !== DESIGNATED_STAFF_ID) {
        setErrorMessage("This page is restricted to designated staff.");
        setLoading(false);
        return;
      }

      const { data, error } = await supabase
        .from("quotes")
        .select(
          "id, inquiry_reference, version, status, deposit_required_pkr, customer_email"
        )
        .eq("status", "accepted")
        .order("created_at", { ascending: false })
        .limit(100);

      if (!active) return;

      if (error) {
        setErrorMessage("Could not load accepted quotes.");
        setLoading(false);
        return;
      }

      const acceptedQuotes = (data ?? []) as QuoteRow[];
      setQuotes(acceptedQuotes);

      const statuses = await Promise.all(
        acceptedQuotes.map(async (quote) => {
          const { data: statusData, error: statusError } = await supabase.rpc(
            "get_manual_deposit_status",
            { p_quote_id: quote.id }
          );

          if (statusError) {
            return [
              quote.id,
              {
                verifiedTotalPkr: 0,
                depositRequiredPkr: Number(quote.deposit_required_pkr ?? 0),
              },
            ] as const;
          }

          const result = statusData as {
            verified_total_pkr?: number;
            deposit_required_pkr?: number;
          } | null;

          return [
            quote.id,
            {
              verifiedTotalPkr: Number(result?.verified_total_pkr ?? 0),
              depositRequiredPkr: Number(
                result?.deposit_required_pkr ?? quote.deposit_required_pkr ?? 0
              ),
            },
          ] as const;
        })
      );

      if (!active) return;

      setDepositStatuses(Object.fromEntries(statuses));
      setLoading(false);
    }

    void loadQuotes();

    return () => {
      active = false;
    };
  }, [router]);

  if (loading) {
    return (
      <main className="min-h-screen bg-[#faf8fc] p-6 text-[#30283b]">
        <div className="mx-auto max-w-4xl rounded-2xl border border-[#eedff7] bg-white p-8">
          Loading accepted quotes…
        </div>
      </main>
    );
  }

  return (
    <main className="min-h-screen bg-[#faf8fc] px-5 py-8 text-[#30283b]">
      <div className="mx-auto max-w-4xl">
        <header className="mb-6">
          <p className="text-sm font-semibold text-[#7c569f]">Grace Events</p>
          <h1 className="mt-1 text-2xl font-bold text-[#352549]">
            Deposit verification
          </h1>
          <p className="mt-2 text-sm text-[#7d6b92]">
            Record a bank transfer only after independently confirming the funds
            arrived. This page does not contact or verify with your bank.
          </p>
        </header>

        {errorMessage && (
          <div
            role="alert"
            className="mb-5 rounded-xl border border-rose-200 bg-rose-50 p-4 text-sm text-rose-800"
          >
            {errorMessage}
          </div>
        )}

        {!errorMessage && quotes.length === 0 && (
          <div className="rounded-2xl border border-dashed border-[#d8c2ec] bg-white p-10 text-center text-sm text-[#7d6b92]">
            No accepted quotes found.
          </div>
        )}

        <div className="space-y-4">
          {quotes.map((quote) => {
            const depositStatus = depositStatuses[quote.id] ?? {
              verifiedTotalPkr: 0,
              depositRequiredPkr: Number(quote.deposit_required_pkr ?? 0),
            };

            return (
              <DepositCard
                key={quote.id}
                quote={quote}
                initialStatus={depositStatus}
                onStatusChange={(nextStatus) =>
                  setDepositStatuses((current) => ({
                    ...current,
                    [quote.id]: nextStatus,
                  }))
                }
              />
            );
          })}
        </div>
      </div>
    </main>
  );
}

function DepositCard({
  quote,
  initialStatus,
  onStatusChange,
}: {
  quote: QuoteRow;
  initialStatus: DepositStatus;
  onStatusChange: (status: DepositStatus) => void;
}) {
  const [amount, setAmount] = useState("");
  const [paymentReference, setPaymentReference] = useState("");
  const [confirmedFunds, setConfirmedFunds] = useState(false);
  const [verifiedTotalPkr, setVerifiedTotalPkr] = useState(
    initialStatus.verifiedTotalPkr
  );
  const [depositRequiredPkr] = useState(initialStatus.depositRequiredPkr);
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState("");
  const [isConfirmed, setIsConfirmed] = useState(false);

  const depositComplete = verifiedTotalPkr >= depositRequiredPkr;
  const remaining = Math.max(depositRequiredPkr - verifiedTotalPkr, 0);

  async function recordTransfer() {
    if (!confirmedFunds) {
      setNotice("Confirm that you independently checked the bank account first.");
      return;
    }

    setBusy(true);
    setNotice("");

    try {
      const response = await fetch(
        `/api/quotes/${quote.id}/verify-deposit`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            amountPkr: Number(amount),
            paymentReference,
          }),
        }
      );

      const result = await response.json();

      if (!response.ok || !result.success) {
        setNotice(result.message || "Could not record the verified transfer.");
        return;
      }

      const nextStatus = {
        verifiedTotalPkr: Number(result.verifiedTotalPkr ?? 0),
        depositRequiredPkr: Number(
          result.depositRequiredPkr ?? depositRequiredPkr
        ),
      };

      setVerifiedTotalPkr(nextStatus.verifiedTotalPkr);
      onStatusChange(nextStatus);
      setNotice(result.message || "Verified transfer recorded.");
      setAmount("");
      setPaymentReference("");
      setConfirmedFunds(false);
    } catch {
      setNotice("Network error. Try again.");
    } finally {
      setBusy(false);
    }
  }

  async function confirmBooking() {
    setBusy(true);
    setNotice("");

    try {
      const response = await fetch(
        `/api/quotes/${quote.id}/confirm-booking`,
        { method: "POST" }
      );

      const result = await response.json();

      if (!response.ok || !result.success) {
        setNotice(result.message || "Could not confirm booking.");
        return;
      }

      setIsConfirmed(true);
      setNotice(result.message || "Booking confirmed.");
    } catch {
      setNotice("Network error. Try again.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className="rounded-2xl border border-[#eedff7] bg-white p-5 shadow-sm">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 className="font-semibold text-[#352549]">
            Inquiry {quote.inquiry_reference} · v{quote.version}
          </h2>
          <p className="mt-1 break-all text-xs text-[#7d6b92]">
            Quote ID: {quote.id}
          </p>
          {quote.customer_email && (
            <p className="mt-1 text-xs text-[#7d6b92]">
              Customer: {quote.customer_email}
            </p>
          )}
        </div>
        <span className="rounded-full bg-emerald-50 px-3 py-1 text-xs font-semibold text-emerald-800">
          Accepted
        </span>
      </div>

      <div className="mt-4 grid gap-3 sm:grid-cols-3">
        <div className="rounded-xl bg-[#faf7fd] p-3">
          <p className="text-xs text-[#7d6b92]">Deposit required</p>
          <p className="mt-1 font-semibold text-[#352549]">
            {formatPkr(depositRequiredPkr)}
          </p>
        </div>
        <div className="rounded-xl bg-[#faf7fd] p-3">
          <p className="text-xs text-[#7d6b92]">Verified so far</p>
          <p className="mt-1 font-semibold text-[#352549]">
            {formatPkr(verifiedTotalPkr)}
          </p>
        </div>
        <div className="rounded-xl bg-[#faf7fd] p-3">
          <p className="text-xs text-[#7d6b92]">Remaining</p>
          <p className="mt-1 font-semibold text-[#352549]">
            {formatPkr(remaining)}
          </p>
        </div>
      </div>

      {depositRequiredPkr > verifiedTotalPkr && (
        <div className="mt-5 space-y-3">
          <label className="block text-sm font-medium text-[#4e3b65]">
            Transfer amount (PKR)
            <input
              type="number"
              min="0.01"
              step="0.01"
              value={amount}
              onChange={(event) => setAmount(event.target.value)}
              className="mt-1 w-full rounded-lg border border-[#d8c2ec] px-3 py-2"
            />
          </label>

          <label className="block text-sm font-medium text-[#4e3b65]">
            Bank transfer reference
            <input
              type="text"
              maxLength={200}
              value={paymentReference}
              onChange={(event) => setPaymentReference(event.target.value)}
              className="mt-1 w-full rounded-lg border border-[#d8c2ec] px-3 py-2"
            />
          </label>

          <label className="flex items-start gap-2 text-sm text-[#624b7a]">
            <input
              type="checkbox"
              checked={confirmedFunds}
              onChange={(event) => setConfirmedFunds(event.target.checked)}
              className="mt-1"
            />
            <span>
              I independently confirmed the funds arrived in the venue’s bank
              account.
            </span>
          </label>

          <button
            type="button"
            disabled={busy || !amount || !paymentReference.trim()}
            onClick={recordTransfer}
            className="rounded-lg bg-[#8e6bb5] px-4 py-2.5 text-sm font-semibold text-white hover:bg-[#7b57a3] disabled:opacity-50"
          >
            {busy ? "Working…" : "Record verified transfer"}
          </button>
        </div>
      )}

      {depositComplete && !isConfirmed && (
        <div className="mt-5 rounded-xl border border-emerald-200 bg-emerald-50 p-4">
          <p className="text-sm font-semibold text-emerald-900">
            Required deposit is recorded.
          </p>
          <p className="mt-1 text-xs text-emerald-800">
            Confirming checks the room/date again. Your staff action is the
            approval to confirm this reservation.
          </p>
          <button
            type="button"
            disabled={busy}
            onClick={confirmBooking}
            className="mt-3 rounded-lg bg-emerald-700 px-4 py-2.5 text-sm font-semibold text-white hover:bg-emerald-800 disabled:opacity-50"
          >
            {busy ? "Confirming…" : "Confirm booking"}
          </button>
        </div>
      )}

      {isConfirmed && (
        <div className="mt-5 rounded-xl border border-emerald-200 bg-emerald-50 p-4 text-sm font-semibold text-emerald-900">
          Booking confirmed.
        </div>
      )}

      {notice && (
        <p role="status" className="mt-3 text-sm text-[#624b7a]">
          {notice}
        </p>
      )}
    </section>
  );
}