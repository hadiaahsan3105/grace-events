import { Suspense } from "react";
import { connection } from "next/server";
import Link from "next/link";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import CustomerSignOutButton from "./sign-out-button";

interface CustomerQuote {
  id: string;
  inquiry_reference: string;
  version: number;
  status: string;
  total_amount_pkr: number;
  deposit_required_pkr: number;
  valid_until: string;
}

function formatPkr(value: number) {
  return `PKR ${Number(value).toLocaleString("en-PK", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;
}

function formatDate(value: string) {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "Date unavailable";

  return new Intl.DateTimeFormat("en-PK", {
    dateStyle: "medium",
    timeZone: "Asia/Karachi",
  }).format(date);
}

async function CustomerQuotes() {
  await connection();

  const supabase = await createClient();
  const {
    data: { user },
    error: authError,
  } = await supabase.auth.getUser();

  if (authError || !user?.email) {
    redirect("/customer-login?next=%2Fcustomer-portal");
  }

  const customerEmail = user.email.trim().toLowerCase();
  const { data, error } = await supabase
    .from("quotes")
    .select(
      "id, inquiry_reference, version, status, total_amount_pkr, deposit_required_pkr, valid_until"
    )
    .ilike("customer_email", customerEmail)
    .order("created_at", { ascending: false })
    .limit(100);

  if (error) {
    console.error("Customer quote list failed:", error.message);
  }

  const quotes = (data ?? []) as CustomerQuote[];

  return (
    <main className="mx-auto max-w-4xl px-5 py-10 text-[#30283b] sm:px-8">
      <header className="mb-8 flex flex-wrap items-start justify-between gap-4">
        <div>
          <Link href="/" className="text-sm font-semibold text-[#7c569f] hover:underline">
            Grace Events
          </Link>
          <h1 className="mt-2 text-3xl font-bold tracking-tight text-[#352549]">
            Customer portal
          </h1>
        </div>
        <CustomerSignOutButton />
      </header>

      <section aria-labelledby="quotes-heading">
        <h2 id="quotes-heading" className="mb-4 text-xl font-semibold text-[#352549]">
          Your quotes
        </h2>

        {error ? (
          <div
            role="alert"
            className="rounded-2xl border border-rose-200 bg-rose-50 p-6 text-sm text-rose-800"
          >
            We couldn’t load your quotes. Please try again later.
          </div>
        ) : quotes.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-[#d8c2ec] bg-white p-8 text-center">
            <p className="font-semibold text-[#4c3963]">No quotes available yet</p>
            <p className="mt-2 text-sm leading-6 text-[#827297]">
              Quotes appear here after the events team sends them to this email address.
              An inquiry or availability check does not reserve a date.
            </p>
            <Link
              href="/"
              className="mt-5 inline-flex rounded-lg bg-[#8c67af] px-4 py-2 text-sm font-semibold text-white hover:bg-[#7b579e]"
            >
              Return to the website
            </Link>
          </div>
        ) : (
          <ul className="space-y-4">
            {quotes.map((quote) => (
              <li
                key={quote.id}
                className="rounded-2xl border border-[#eedff7] bg-white p-5 shadow-sm"
              >
                <div className="flex flex-wrap items-start justify-between gap-4">
                  <div>
                    <p className="text-xs font-semibold uppercase tracking-wide text-[#8e6bb5]">
                      Quote v{quote.version}
                    </p>
                    <p className="mt-1 font-semibold text-[#352549]">
                      Inquiry {quote.inquiry_reference}
                    </p>
                    <p className="mt-1 text-sm text-[#7d6b92]">
                      Status: <span className="font-medium capitalize">{quote.status}</span>
                    </p>
                  </div>
                  <Link
                    href={`/quotes/${quote.id}`}
                    className="rounded-lg border border-[#d8c2ec] px-4 py-2 text-sm font-semibold text-[#70518f] hover:bg-[#faf7fd] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#8e6bb5]"
                  >
                    Review quote
                  </Link>
                </div>
                <dl className="mt-4 grid gap-3 border-t border-[#f3eaf8] pt-4 sm:grid-cols-3">
                  <div>
                    <dt className="text-xs text-[#827297]">Quote total</dt>
                    <dd className="mt-1 text-sm font-semibold text-[#352549]">
                      {formatPkr(quote.total_amount_pkr)}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-xs text-[#827297]">Deposit required</dt>
                    <dd className="mt-1 text-sm font-semibold text-[#352549]">
                      {formatPkr(quote.deposit_required_pkr)}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-xs text-[#827297]">Valid until</dt>
                    <dd className="mt-1 text-sm font-semibold text-[#352549]">
                      {formatDate(quote.valid_until)}
                    </dd>
                  </div>
                </dl>
              </li>
            ))}
          </ul>
        )}
      </section>

      <p className="mt-6 rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm leading-6 text-amber-900">
        This portal currently shows quotes only. Inquiry, booking, and deposit details
        are not displayed here. Quote acceptance alone does not confirm a booking.
      </p>
    </main>
  );
}

export default function CustomerPortalPage() {
  return (
    <div className="min-h-screen bg-[#faf8fc]">
      <Suspense
        fallback={
          <main className="mx-auto max-w-4xl px-5 py-10 sm:px-8">
            <div
              role="status"
              className="rounded-2xl border border-[#eedff7] bg-white p-8 text-center text-sm text-[#827297]"
            >
              Loading your customer portal…
            </div>
          </main>
        }
      >
        <CustomerQuotes />
      </Suspense>
    </div>
  );
}
