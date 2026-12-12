import { Suspense } from "react";
import { connection } from "next/server";
import Link from "next/link";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import AcceptQuoteButton from "./accept-button";

interface QuoteRecord {
  id: string;
  inquiry_reference: string;
  customer_email: string | null;
  version: number;
  status: string;
  total_amount_pkr: number;
  deposit_required_pkr: number;
  valid_until: string;
  terms: string | null;
  line_items: unknown;
}

interface QuoteItem {
  category?: string;
  description?: string;
  amountPkr: number;
}

function parseItems(raw: unknown): QuoteItem[] {
  if (!Array.isArray(raw)) return [];

  return raw.flatMap((value): QuoteItem[] => {
    if (typeof value !== "object" || value === null) return [];

    const item = value as Record<string, unknown>;

    return [
      {
        category:
          typeof item.category === "string" ? item.category : undefined,
        description:
          typeof item.description === "string"
            ? item.description
            : undefined,
        amountPkr:
          typeof item.amountPkr === "number" &&
          Number.isFinite(item.amountPkr)
            ? item.amountPkr
            : 0,
      },
    ];
  });
}

function formatPkr(amount: number): string {
  return `PKR ${amount.toLocaleString("en-PK")}`;
}

function formatValidUntil(value: string): string {
  const date = new Date(value);

  if (Number.isNaN(date.getTime())) {
    return "Date unavailable";
  }

  return new Intl.DateTimeFormat("en-PK", {
    dateStyle: "medium",
    timeZone: "Asia/Karachi",
  }).format(date);
}

async function QuoteDetailsView({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  // Request-time auth, params, and database access stay below the Suspense boundary.
  await connection();

  const { id } = await params;

  if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(id)) {
    return (
      <div className="rounded-2xl border border-rose-200 bg-rose-50 p-8 text-center text-sm text-rose-700">
        This quote link is invalid. Check the link and try again.
      </div>
    );
  }

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user?.email) {
    redirect(`/customer-login?next=${encodeURIComponent(`/quotes/${id}`)}`);
  }

  const { data, error } = await supabase
    .from("quotes")
    .select(
      "id, inquiry_reference, customer_email, version, status, total_amount_pkr, deposit_required_pkr, valid_until, terms, line_items"
    )
    .eq("id", id)
    .maybeSingle();

  if (error || !data) {
    return (
      <div className="rounded-2xl border border-purple-200 bg-white p-8 text-center">
        <h1 className="text-lg font-bold text-[#352549]">Quote unavailable</h1>
        <p className="mt-2 text-sm text-[#7d6b92]">
          This quote may not have been sent yet, may have expired, or may not
          belong to the signed-in account.
        </p>
        <Link
          href="/customer-login"
          className="mt-5 inline-flex rounded-lg bg-[#8e6bb5] px-4 py-2 text-sm font-semibold text-white hover:bg-[#7b57a3]"
        >
          Switch account
        </Link>
      </div>
    );
  }

  const quote = data as QuoteRecord;

  if (
    !quote.customer_email ||
    quote.customer_email.trim().toLowerCase() !== user.email.trim().toLowerCase()
  ) {
    return (
      <div className="rounded-2xl border border-amber-200 bg-amber-50 p-8 text-center">
        <h1 className="text-lg font-bold text-amber-900">Unauthorized access</h1>
        <p className="mt-2 text-sm text-amber-800">
          This quote was issued to a different client email.
        </p>
        <Link
          href={`/customer-login?next=${encodeURIComponent(`/quotes/${id}`)}`}
          className="mt-5 inline-flex rounded-lg bg-[#8e6bb5] px-4 py-2 text-sm font-semibold text-white hover:bg-[#7b57a3]"
        >
          Switch account
        </Link>
      </div>
    );
  }

  const items = parseItems(quote.line_items);
  const isExpired = quote.status === "expired";

  return (
    <article className="overflow-hidden rounded-2xl border border-[#eedff7] bg-white shadow-sm">
      <header className="border-b border-[#f3eaf8] bg-[#faf7fd] p-6 sm:p-8">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <p className="text-xs font-bold uppercase tracking-[0.16em] text-[#8e6bb5]">
              Grace Events · Quotation v{quote.version}
            </p>
            <h1 className="mt-2 text-2xl font-bold text-[#352549]">
              Your event proposal
            </h1>
            <p className="mt-2 text-sm text-[#7d6b92]">
              Inquiry reference:{" "}
              <span className="font-mono font-semibold text-[#624b7a]">
                {quote.inquiry_reference}
              </span>
            </p>
          </div>

          <span
            className={`rounded-full px-3 py-1.5 text-xs font-bold uppercase tracking-wide ${
              quote.status === "accepted"
                ? "bg-emerald-100 text-emerald-800"
                : isExpired
                  ? "bg-amber-100 text-amber-800"
                  : "bg-blue-100 text-blue-800"
            }`}
          >
            {quote.status === "accepted"
              ? "Accepted"
              : isExpired
                ? "Expired"
                : "Sent"}
          </span>
        </div>

        <p className="mt-4 text-sm text-[#7d6b92]">
          Valid until{" "}
          <span className="font-semibold text-[#4e3b65]">
            {formatValidUntil(quote.valid_until)}
          </span>
        </p>
      </header>

      <div className="p-6 sm:p-8">
        <section aria-labelledby="items-heading">
          <h2
            id="items-heading"
            className="mb-3 text-xs font-bold uppercase tracking-[0.14em] text-[#4e3b65]"
          >
            Itemized services
          </h2>

          {items.length > 0 ? (
            <div className="divide-y divide-[#f3eaf8] rounded-xl border border-[#ebdff5]">
              {items.map((item, index) => (
                <div
                  key={`${item.category ?? "item"}-${index}`}
                  className="flex flex-col gap-1 p-4 sm:flex-row sm:items-center sm:justify-between sm:gap-4"
                >
                  <div>
                    <p className="text-sm font-medium text-[#352549]">
                      {item.description || "Venue service"}
                    </p>
                    {item.category && (
                      <p className="mt-1 text-xs capitalize text-[#8b7a9c]">
                        {item.category.replaceAll("_", " ")}
                      </p>
                    )}
                  </div>
                  <p className="text-sm font-semibold text-[#4e3b65]">
                    {formatPkr(item.amountPkr)}
                  </p>
                </div>
              ))}
            </div>
          ) : (
            <p className="rounded-xl border border-[#ebdff5] bg-[#faf7fd] p-4 text-sm text-[#7d6b92]">
              Item details are unavailable. Please contact the events team.
            </p>
          )}
        </section>

        <section
          aria-label="Quote totals"
          className="mt-6 rounded-xl bg-[#f6effc] p-5"
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="text-sm text-[#624b7a]">Total quotation</span>
            <span className="text-xl font-extrabold text-[#7c569f]">
              {formatPkr(Number(quote.total_amount_pkr) || 0)}
            </span>
          </div>
          <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-[#ebdff5] pt-3">
            <span className="text-sm text-[#624b7a]">
              Advance deposit required
            </span>
            <span className="text-sm font-bold text-[#4e3b65]">
              {formatPkr(Number(quote.deposit_required_pkr) || 0)}
            </span>
          </div>
        </section>

        {quote.terms && (
          <section
            aria-labelledby="terms-heading"
            className="mt-6 rounded-xl border border-[#ebdff5] bg-[#faf7fd] p-5"
          >
            <h2
              id="terms-heading"
              className="text-sm font-bold text-[#4e3b65]"
            >
              Terms and inclusions
            </h2>
            <p className="mt-2 whitespace-pre-wrap text-sm leading-6 text-[#624b7a]">
              {quote.terms}
            </p>
          </section>
        )}

        <AcceptQuoteButton
          quoteId={quote.id}
          status={quote.status}
          isExpired={isExpired}
        />

        <p className="mt-4 text-center text-xs leading-5 text-[#8b7a9c]">
          Accepting a quotation records your agreement to its terms. It does not
          itself confirm or reserve the event date.
        </p>
      </div>
    </article>
  );
}

export default async function QuotePage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  return (
    <main className="min-h-screen bg-[#faf8fc] px-4 py-8 text-[#30283b] sm:py-12">
      <div className="mx-auto max-w-3xl">
        <header className="mb-6 flex items-center justify-between">
          <Link href="/" className="text-lg font-bold tracking-tight text-[#4c3963]">
            Grace Events
          </Link>
          <span className="text-xs font-medium text-[#7d6b92]">
            Customer portal
          </span>
        </header>

        <Suspense
          fallback={
            <div className="rounded-2xl border border-[#eedff7] bg-white p-10 text-center text-sm text-[#827297]">
              Loading your quote…
            </div>
          }
        >
          <QuoteDetailsView params={params} />
        </Suspense>
      </div>
    </main>
  );
}