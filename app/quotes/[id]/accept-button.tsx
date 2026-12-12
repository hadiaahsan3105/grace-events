"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";

interface AcceptQuoteButtonProps {
  quoteId: string;
  status: string;
  isExpired: boolean;
}

export default function AcceptQuoteButton({
  quoteId,
  status,
  isExpired,
}: AcceptQuoteButtonProps) {
  const router = useRouter();
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState("");
  const [successMsg, setSuccessMsg] = useState("");

  if (status === "accepted") {
    return (
      <div className="mt-8 rounded-2xl border border-emerald-200 bg-emerald-50 p-6 text-center">
        <p className="text-sm font-bold text-emerald-800">
          Quotation Accepted
        </p>
        <p className="mt-1 text-xs text-emerald-700">
          Thank you for confirming your quotation. Our venue concierge will contact you regarding next steps and formal reservation paperwork.
        </p>
      </div>
    );
  }

  if (isExpired || status === "expired") {
    return (
      <div className="mt-8 rounded-2xl border border-amber-200 bg-amber-50 p-6 text-center">
        <p className="text-sm font-bold text-amber-800">Quotation Validity Expired</p>
        <p className="mt-1 text-xs text-amber-700">
          This quotation validity window has elapsed. Please contact our events team to generate a renewed quote.
        </p>
      </div>
    );
  }

  const handleAccept = async () => {
    if (submitting) return;
    setErrorMsg("");
    setSuccessMsg("");
    setSubmitting(true);

    try {
      const response = await fetch(`/api/quotes/${quoteId}/accept`, {
        method: "POST",
      });
      const data = await response.json();

      if (!response.ok || !data.success) {
        setErrorMsg(data.message || "Failed to accept quote.");
        setSubmitting(false);
        return;
      }

      setSuccessMsg(data.message);
      router.refresh();
    } catch {
      setErrorMsg("Network error. Please try again.");
      setSubmitting(false);
    }
  };

  return (
    <div className="mt-8 border-t border-[#eedff7] pt-6">
      {errorMsg && (
        <div className="mb-4 rounded-xl border border-rose-200 bg-rose-50 p-3 text-xs text-rose-700">
          {errorMsg}
        </div>
      )}

      {successMsg && (
        <div className="mb-4 rounded-xl border border-emerald-200 bg-emerald-50 p-3 text-xs text-emerald-800">
          {successMsg}
        </div>
      )}

      <div className="flex flex-col items-center justify-between gap-4 sm:flex-row">
        <p className="text-xs text-[#7d6b92]">
          By accepting, you agree to the itemized charges and venue terms outlined above.
        </p>
        <button
          type="button"
          onClick={handleAccept}
          disabled={submitting}
          className="w-full shrink-0 rounded-xl bg-[#8e6bb5] px-8 py-3.5 text-xs font-bold uppercase tracking-wider text-white shadow-md shadow-[#8e6bb5]/25 hover:bg-[#7a57a3] transition-colors disabled:opacity-50 sm:w-auto"
        >
          {submitting ? "Confirming..." : "Accept Quotation"}
        </button>
      </div>
    </div>
  );
}