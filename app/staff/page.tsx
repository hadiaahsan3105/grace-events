import { connection } from "next/server";
import { Suspense } from "react";
import { redirect } from "next/navigation";
import Link from "next/link";
import { createClient } from "@/lib/supabase/server";
import SignOutButton from "./sign-out-button";
import InquiryActions from "./inquiry-actions";

interface QuoteSummary {
  id: string;
  version: number;
  status: string;
}

interface InquiryItem {
  reference: string;
  fullName: string;
  email: string;
  phone: string;
  eventType: string;
  room: string;
  guests: string;
  date: string;
  timeSlot: string;
  notes: string;
  status: string;
  createdAt: string;
  latestQuote: QuoteSummary | null;
}

async function StaffInquiriesList() {
  await connection();

  const supabase = await createClient();
  const {
    data: { user },
    error: authError,
  } = await supabase.auth.getUser();

  if (authError || !user) {
    redirect("/login");
  }

  // 1. Fetch inquiries
  const { data: inquiriesData, error: inquiriesError } = await supabase
    .from("inquiries")
    .select(
      "reference, full_name, email, phone, event_type, room, guests, event_date, time_slot, notes, status, created_at"
    )
    .order("created_at", { ascending: false })
    .limit(100);

  if (inquiriesError) {
    return (
      <div className="rounded-2xl border border-red-200 bg-red-50 p-8 text-center text-sm text-red-700">
        Could not load inquiries. Verify your database permissions.
      </div>
    );
  }

  // 2. Fetch associated quotes to link latest version and status
  const { data: quotesData } = await supabase
    .from("quotes")
    .select("id, inquiry_reference, version, status")
    .order("version", { ascending: false });

  const latestQuoteMap = new Map<string, QuoteSummary>();
  for (const quote of quotesData ?? []) {
    if (!latestQuoteMap.has(quote.inquiry_reference)) {
      latestQuoteMap.set(quote.inquiry_reference, {
        id: quote.id,
        version: quote.version,
        status: quote.status,
      });
    }
  }

  const inquiries: InquiryItem[] = (inquiriesData ?? []).map((item) => ({
    reference: item.reference,
    fullName: item.full_name,
    email: item.email,
    phone: item.phone ?? "",
    eventType: item.event_type,
    room: item.room ?? "",
    guests: item.guests?.toString() ?? "",
    date: item.event_date,
    timeSlot: item.time_slot ?? "",
    notes: item.notes ?? "",
    status: item.status ?? "new",
    createdAt: item.created_at,
    latestQuote: latestQuoteMap.get(item.reference) ?? null,
  }));

  if (inquiries.length === 0) {
    return (
      <div className="rounded-2xl border border-dashed border-[#d8c2ec] bg-white p-16 text-center">
        <p className="text-base font-medium text-[#56416f]">No inquiries yet</p>
        <p className="mt-1 text-xs text-[#827297]">
          Submit an inquiry on the homepage to see it appear here.
        </p>
        <Link
          href="/"
          className="mt-4 inline-block rounded-lg bg-[#8c67af] px-4 py-2 text-xs font-semibold text-white hover:bg-[#7b579e]"
        >
          Go to Homepage
        </Link>
      </div>
    );
  }

  return (
    <div className="overflow-hidden rounded-2xl border border-[#eedff7] bg-white shadow-sm">
      <div className="overflow-x-auto">
        <table className="w-full text-left text-xs">
          <thead className="border-b border-[#eedff7] bg-[#fcfaff] text-[#6b5883]">
            <tr>
              <th className="px-5 py-3.5 font-semibold">Reference</th>
              <th className="px-5 py-3.5 font-semibold">Client</th>
              <th className="px-5 py-3.5 font-semibold">Event Details</th>
              <th className="px-5 py-3.5 font-semibold">Date &amp; Space</th>
              <th className="px-5 py-3.5 font-semibold">Status / Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[#f3eaf8]">
            {inquiries.map((item) => (
              <tr key={item.reference} className="hover:bg-[#faf7fd]">
                <td className="px-5 py-4 font-mono font-semibold text-[#7c569f]">
                  {item.reference}
                </td>
                <td className="px-5 py-4">
                  <div className="font-semibold text-[#30283b]">{item.fullName}</div>
                  <div className="text-[11px] text-[#7d6b92]">{item.email}</div>
                  <div className="text-[11px] text-[#9a89af]">{item.phone}</div>
                </td>
                <td className="px-5 py-4">
                  <span className="inline-block rounded bg-[#f5ecfc] px-2 py-0.5 text-[11px] font-medium text-[#7c569f]">
                    {item.eventType}
                  </span>
                  <div className="mt-1 text-[11px] text-[#7d6b92]">
                    {item.guests} guests
                  </div>
                </td>
                <td className="px-5 py-4">
                  <div className="font-medium text-[#30283b]">{item.date}</div>
                  <div className="text-[11px] text-[#7d6b92]">{item.room}</div>
                  {item.timeSlot && (
                    <div className="text-[11px] text-[#7d6b92]">
                      Preferred slot: {item.timeSlot}
                    </div>
                  )}
                  {item.notes && (
                    <div className="mt-1 line-clamp-2 max-w-xs text-[10px] text-[#917ea7]">
                      {item.notes}
                    </div>
                  )}
                </td>
                <td className="px-5 py-4">
                  <InquiryActions
                    reference={item.reference}
                    initialStatus={item.status}
                    clientName={item.fullName}
                    room={item.room}
                    date={item.date}
                    timeSlot={item.timeSlot}
                    latestQuote={item.latestQuote}
                  />
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

export default function StaffInquiriesPage() {
  return (
    <div className="min-h-screen bg-[#faf8fc] text-[#30283b]">
      <header className="border-b border-[#eedff7] bg-white px-8 py-5">
        <div className="mx-auto flex max-w-6xl items-center justify-between">
          <div>
            <div className="flex items-center gap-3">
              <span className="text-xl font-bold tracking-tight text-[#4c3963]">
                Grace Events
              </span>
              <span className="rounded-full bg-[#f1e6fa] px-2.5 py-0.5 text-xs font-semibold text-[#7c569f]">
                Staff Portal
              </span>
            </div>
            <p className="mt-0.5 text-xs text-[#827297]">
              Inquiry Review &amp; Follow-up Queue
            </p>
          </div>

          <div className="flex items-center gap-4">
            <SignOutButton />
            <Link
              href="/"
              className="text-xs font-medium text-[#7c569f] hover:underline"
            >
              ← Back to Website
            </Link>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-6xl px-8 py-10">
        <div className="mb-6 flex items-center justify-between">
          <div>
            <h1 className="text-2xl font-bold text-[#352549]">
              Customer Inquiries
            </h1>
            <p className="text-xs text-[#7d6b92]">
              Inquiries do not hold a date. Review requests to prepare a quote or schedule a tour.
            </p>
          </div>
        </div>

        <Suspense
          fallback={
            <div className="rounded-2xl border border-[#eedff7] bg-white p-12 text-center text-sm text-[#827297]">
              Loading inquiries...
            </div>
          }
        >
          <StaffInquiriesList />
        </Suspense>
      </main>
    </div>
  );
}