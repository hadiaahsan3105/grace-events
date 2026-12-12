import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";

const VALID_ROOMS = new Set([
  "The Lilac Ballroom",
  "The Lavender Garden Terrace",
  "The Rose & Violet Suite",
]);

function isValidDateString(value: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;

  const [year, month, day] = value.split("-").map(Number);
  const date = new Date(Date.UTC(year, month - 1, day));

  return (
    date.getUTCFullYear() === year &&
    date.getUTCMonth() === month - 1 &&
    date.getUTCDate() === day
  );
}

// Get current date string in Asia/Karachi (UTC+5)
function getTodayPKT(): string {
  const formatter = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Karachi",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  });
  return formatter.format(new Date());
}

export async function GET(request: Request) {
  const params = new URL(request.url).searchParams;
  const room = params.get("room") ?? "";
  const date = params.get("date") ?? "";

  if (!VALID_ROOMS.has(room) || !isValidDateString(date)) {
    return NextResponse.json(
      { success: false, message: "Choose a valid room and date." },
      { status: 400 }
    );
  }

  // Reject past dates
  const todayPKT = getTodayPKT();
  if (date < todayPKT) {
    return NextResponse.json(
      { success: true, available: false, reason: "past_date" },
      { headers: { "Cache-Control": "no-store" } }
    );
  }

  const supabase = await createClient();

  const { data, error } = await supabase.rpc("check_room_availability", {
    p_room: room,
    p_event_date: date,
  });

  if (error) {
    console.error("Availability check failed:", error.message);
    return NextResponse.json(
      { success: false, message: "Could not check availability." },
      { status: 500 }
    );
  }

  return NextResponse.json(
    { success: true, available: data === true },
    { headers: { "Cache-Control": "no-store" } }
  );
}