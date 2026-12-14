import { Suspense } from "react";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import Link from "next/link";
import { createClient } from "@/lib/supabase/server";

interface BlackoutRecord {
  id: string;
  room: string;
  event_date: string;
  reason: string | null;
  created_at: string;
}

const DESIGNATED_STAFF_ID = "8915655f-3fdf-4159-91b5-5897ca2a5f1b";

async function requireStaff() {
  const supabase = await createClient();
  const {
    data: { user },
    error,
  } = await supabase.auth.getUser();

  if (error || !user) redirect("/login");
  if (user.id !== DESIGNATED_STAFF_ID) redirect("/staff");

  return supabase;
}

async function addBlackoutAction(formData: FormData) {
  "use server";

  const room = formData.get("room")?.toString().trim();
  const eventDate = formData.get("eventDate")?.toString().trim();
  const reason = formData.get("reason")?.toString().trim() || null;

  if (!room || room.length > 120 || !eventDate || !/^\d{4}-\d{2}-\d{2}$/.test(eventDate)) {
    redirect("/staff/blackouts?error=invalid");
  }

  const supabase = await requireStaff();
  const { error } = await supabase.from("blackout_dates").insert({
    room,
    event_date: eventDate,
    reason: reason?.slice(0, 300) ?? null,
  });

  if (error) {
    console.error("Could not add blackout:", error.message);
    redirect(`/staff/blackouts?error=${error.code === "23505" ? "duplicate" : "save"}`);
  }

  revalidatePath("/staff/blackouts");
  revalidatePath("/api/availability");
  redirect("/staff/blackouts?success=added");
}

async function deleteBlackoutAction(formData: FormData) {
  "use server";

  const id = formData.get("id")?.toString();
  if (!id || !/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(id)) {
    redirect("/staff/blackouts?error=invalid");
  }

  const supabase = await requireStaff();
  const { error } = await supabase.from("blackout_dates").delete().eq("id", id);

  if (error) {
    console.error("Could not remove blackout:", error.message);
    redirect("/staff/blackouts?error=delete");
  }

  revalidatePath("/staff/blackouts");
  revalidatePath("/api/availability");
  redirect("/staff/blackouts?success=removed");
}

function Notice({ searchParams }: { searchParams: Record<string, string | string[] | undefined> }) {
  const error = typeof searchParams.error === "string" ? searchParams.error : "";
  const success = typeof searchParams.success === "string" ? searchParams.success : "";

  const message = error === "invalid"
    ? "Enter a valid room and date."
    : error === "duplicate"
      ? "A blackout already exists for that room and date."
      : error === "save"
        ? "Could not add the blackout. Check staff permissions and the database table."
        : error === "delete"
          ? "Could not remove the blackout."
          : success === "added"
            ? "Blackout date added."
            : success === "removed"
              ? "Blackout removed."
              : "";

  if (!message) return null;
  const isError = Boolean(error);

  return (
    <p role={isError ? "alert" : "status"} className={`mb-5 rounded-lg px-4 py-3 text-sm ${isError ? "bg-rose-50 text-rose-800" : "bg-emerald-50 text-emerald-800"}`}>
      {message}
    </p>
  );
}

async function BlackoutsContent({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const query = await searchParams;
  const supabase = await requireStaff();
  const { data, error } = await supabase
    .from("blackout_dates")
    .select("id, room, event_date, reason, created_at")
    .order("event_date", { ascending: true });

  const rows = (data ?? []) as BlackoutRecord[];

  return (
    <>
      <Notice searchParams={query} />
      <section className="mb-8 rounded-2xl border border-[#eedff7] bg-white p-6 shadow-sm">
        <h2 className="text-lg font-semibold text-[#352549]">Add unavailable date</h2>
        <form action={addBlackoutAction} className="mt-5 grid gap-4 sm:grid-cols-2">
          <div>
            <label htmlFor="blackout-room" className="mb-1.5 block text-sm font-medium">Room name or *</label>
            <input id="blackout-room" name="room" required maxLength={120} placeholder="e.g. Grand Hall or *" className="w-full rounded-lg border border-[#d8c2ec] bg-white px-3 py-2.5 outline-none focus:ring-2 focus:ring-[#c9afe6]" />
          </div>
          <div>
            <label htmlFor="blackout-date" className="mb-1.5 block text-sm font-medium">Date</label>
            <input id="blackout-date" name="eventDate" required type="date" className="w-full rounded-lg border border-[#d8c2ec] bg-white px-3 py-2.5 outline-none focus:ring-2 focus:ring-[#c9afe6]" />
          </div>
          <div className="sm:col-span-2">
            <label htmlFor="blackout-reason" className="mb-1.5 block text-sm font-medium">Reason (optional)</label>
            <input id="blackout-reason" name="reason" maxLength={300} placeholder="Maintenance, private event, staff closure…" className="w-full rounded-lg border border-[#d8c2ec] bg-white px-3 py-2.5 outline-none focus:ring-2 focus:ring-[#c9afe6]" />
          </div>
          <div className="sm:col-span-2">
            <button type="submit" className="rounded-lg bg-[#8c67af] px-5 py-3 text-sm font-semibold text-white transition hover:bg-[#7b579e]">Add blackout</button>
          </div>
        </form>
      </section>

      <section className="overflow-hidden rounded-2xl border border-[#eedff7] bg-white shadow-sm">
        <div className="border-b border-[#f3eaf8] px-6 py-4">
          <h2 className="font-semibold text-[#352549]">Scheduled blackouts ({rows.length})</h2>
        </div>
        {error ? (
          <p role="alert" className="p-8 text-center text-sm text-rose-700">Could not load blackout dates. Check the table and staff permissions.</p>
        ) : rows.length === 0 ? (
          <p className="p-8 text-center text-sm text-[#827297]">No blackout dates recorded.</p>
        ) : (
          <ul className="divide-y divide-[#f3eaf8]">
            {rows.map((item) => (
              <li key={item.id} className="flex flex-col gap-3 px-6 py-4 sm:flex-row sm:items-center sm:justify-between">
                <div>
                  <p className="font-semibold text-[#352549]">{item.event_date} · {item.room === "*" ? "All rooms" : item.room}</p>
                  <p className="mt-1 text-sm text-[#7d6b92]">{item.reason || "No reason provided"}</p>
                </div>
                <form action={deleteBlackoutAction}>
                  <input type="hidden" name="id" value={item.id} />
                  <button type="submit" className="min-h-11 rounded-lg border border-rose-200 px-3 py-2 text-sm font-semibold text-rose-700 hover:bg-rose-50">Remove</button>
                </form>
              </li>
            ))}
          </ul>
        )}
      </section>
      <p className="mt-5 rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm leading-6 text-amber-900">
        This page records blackout dates only. Availability and booking-confirmation logic must also query this table before treating a date as blocked.
      </p>
    </>
  );
}

export default function StaffBlackoutsPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  return (
    <main className="min-h-screen bg-[#faf8fc] px-5 py-10 text-[#30283b] sm:px-8">
      <div className="mx-auto max-w-4xl">
        <header className="mb-8 flex flex-wrap items-center justify-between gap-4">
          <div>
            <p className="text-sm font-semibold text-[#7c569f]">Grace Events · Staff</p>
            <h1 className="mt-2 text-3xl font-bold tracking-tight text-[#352549]">Blackout dates</h1>
            <p className="mt-2 max-w-2xl text-sm leading-6 text-[#7d6b92]">Record dates when a room—or the whole venue—is unavailable. Enter “*” as the room to block every room for that date.</p>
          </div>
          <Link href="/staff" className="rounded-lg border border-[#d8c2ec] bg-white px-3 py-2 text-xs font-semibold text-[#7c569f] hover:bg-[#faf7fd]">← Inquiries</Link>
        </header>
        <Suspense fallback={<div className="rounded-2xl border border-[#eedff7] bg-white p-10 text-center text-sm text-[#827297]">Loading blackout dates…</div>}>
          <BlackoutsContent searchParams={searchParams} />
        </Suspense>
      </div>
    </main>
  );
}