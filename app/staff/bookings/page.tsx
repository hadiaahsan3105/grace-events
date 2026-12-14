import { connection } from "next/server";
import { Suspense } from "react";
import { redirect } from "next/navigation";
import Link from "next/link";
import { createClient } from "@/lib/supabase/server";

interface AllocationItem {
  id: string;
  room: string;
  event_date: string;
  time_slot: string | null;
  inquiry_reference: string | null;
}

function formatEventDate(value: string): string {
  const [year, month, day] = value.split("-").map(Number);
  if (!year || !month || !day) return value;
  return new Intl.DateTimeFormat("en-PK", {
    dateStyle: "full",
    timeZone: "UTC",
  }).format(new Date(Date.UTC(year, month - 1, day)));
}

async function ConfirmedBookings() {
  await connection();

  const supabase = await createClient();
  const {
    data: { user },
    error: authError,
  } = await supabase.auth.getUser();

  if (authError || !user) {
    redirect("/login");
  }

  const { data, error } = await supabase
    .from("allocations")
    .select("id, room, event_date, time_slot, inquiry_reference")
    .eq("status", "confirmed")
    .order("event_date", { ascending: true })
    .limit(300);

  if (error) {
    return (
      <section className="rounded-2xl border border-rose-200 bg-rose-50 p-6 text-sm text-rose-800">
        Could not load confirmed bookings. Check staff access to the allocations table.
      </section>
    );
  }

  const bookings = (data ?? []) as AllocationItem[];

  if (bookings.length === 0) {
    return (
      <section className="rounded-2xl border border-dashed border-[#d8c2ec] bg-white p-14 text-center">
        <div className="mx-auto mb-4 flex h-12 w-12 items-center justify-center rounded-2xl bg-[#f3eafa] text-xl text-[#7c569f]" aria-hidden="true">
          ◷
        </div>
        <h2 className="text-base font-semibold text-[#4c3963]">No confirmed bookings yet</h2>
        <p className="mx-auto mt-2 max-w-md text-sm leading-6 text-[#827297]">
          Accepted quotes and pending deposits are not reservations. Confirmed allocations will appear here once the booking checks have completed.
        </p>
      </section>
    );
  }

  return (
    <div className="overflow-hidden rounded-2xl border border-[#eedff7] bg-white shadow-sm">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#f3eaf8] px-5 py-4">
        <div>
          <h2 className="font-semibold text-[#4c3963]">Confirmed allocations</h2>
          <p className="mt-1 text-xs text-[#827297]">Read-only view · {bookings.length} shown</p>
        </div>
        <span className="rounded-full bg-emerald-50 px-3 py-1 text-xs font-semibold text-emerald-800">
          Confirmed only
        </span>
      </div>

      <div className="divide-y divide-[#f3eaf8]">
        {bookings.map((booking) => (
          <article key={booking.id} className="grid gap-3 px-5 py-4 sm:grid-cols-[minmax(0,1fr)_minmax(0,1fr)_auto] sm:items-center">
            <div>
              <p className="text-sm font-semibold text-[#352549]">{formatEventDate(booking.event_date)}</p>
              <p className="mt-1 text-xs text-[#827297]">{booking.room || "Room not specified"}</p>
            </div>
            <div>
              <p className="text-xs font-medium text-[#56416f]">{booking.time_slot?.trim() || "Full day"}</p>
              <p className="mt-1 text-[11px] text-[#9a89af]">Inquiry {booking.inquiry_reference || "—"}</p>
            </div>
            <span className="w-fit rounded-full border border-emerald-200 bg-emerald-50 px-2.5 py-1 text-[10px] font-bold uppercase tracking-wide text-emerald-800">
              Confirmed
            </span>
          </article>
        ))}
      </div>
    </div>
  );
}

export default function StaffBookingsPage() {
  return (
    <main className="min-h-screen bg-[#faf8fc] px-5 py-8 text-[#30283b] sm:px-8 sm:py-10">
      <div className="mx-auto max-w-5xl">
        <header className="mb-8 flex flex-wrap items-center justify-between gap-4">
          <div>
            <p className="text-xs font-semibold uppercase tracking-[0.18em] text-[#8e6bb5]">Grace Events · Staff</p>
            <h1 className="mt-2 text-3xl font-bold tracking-tight text-[#352549]">Bookings</h1>
            <p className="mt-2 max-w-2xl text-sm leading-6 text-[#7d6b92]">
              A read-only list of confirmed room allocations. Quotes and customer acceptance alone do not reserve a date.
            </p>
          </div>
          <Link href="/staff" className="inline-flex items-center rounded-xl border border-[#d8c2ec] bg-white px-4 py-2.5 text-sm font-semibold text-[#70518f] shadow-sm transition hover:bg-[#faf7fd]">
            ← Staff inquiries
          </Link>
        </header>

        <Suspense fallback={<div className="rounded-2xl border border-[#eedff7] bg-white p-10 text-center text-sm text-[#827297]">Loading confirmed bookings…</div>}>
          <ConfirmedBookings />
        </Suspense>

        <p className="mt-5 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-xs leading-5 text-amber-900">
          This page only displays allocations already marked confirmed. It does not create bookings, verify payments, or determine whether an unconfirmed date is available.
        </p>
      </div>
    </main>
  );
}

/* Sources: EventHall Development Blueprint, pages 2–3 (staff calendar scope); pages 5–7 (quotes do not reserve dates and confirmation follows backend checks). */