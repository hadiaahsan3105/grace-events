import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";

// Helper: ensure dates are genuine calendar dates (e.g. rejects 2026-02-31)
function isValidDateString(dateStr: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(dateStr)) return false;
  const [year, month, day] = dateStr.split("-").map(Number);
  const dateObj = new Date(Date.UTC(year, month - 1, day));
  return (
    dateObj.getUTCFullYear() === year &&
    dateObj.getUTCMonth() === month - 1 &&
    dateObj.getUTCDate() === day
  );
}

export async function POST(request: Request) {
  // 1. Enforce payload size limit (~32KB maximum)
  const contentLength = request.headers.get("content-length");
  if (contentLength && parseInt(contentLength, 10) > 32 * 1024) {
    return NextResponse.json(
      { success: false, message: "Payload too large." },
      { status: 413 }
    );
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json(
      { success: false, message: "Please send valid form data." },
      { status: 400 }
    );
  }

  if (typeof body !== "object" || body === null) {
    return NextResponse.json(
      { success: false, message: "Please send valid form data." },
      { status: 400 }
    );
  }

  const data = body as Record<string, unknown>;

  // 2. Clean & sanitize text fields
  const fullName =
    typeof data.fullName === "string"
      ? data.fullName.trim()
      : typeof data.name === "string"
        ? data.name.trim()
        : "";

  const email = typeof data.email === "string" ? data.email.trim() : "";
  const eventDate = typeof data.date === "string" ? data.date.trim() : "";
  const phone = typeof data.phone === "string" ? data.phone.trim() : null;
  const eventType =
    typeof data.eventType === "string" && data.eventType.trim()
      ? data.eventType.trim()
      : "Event";
  const room = typeof data.room === "string" ? data.room.trim() : null;
  const notes = typeof data.notes === "string" ? data.notes.trim() : null;

  // 3. Validate name & email
  if (!fullName || fullName.length > 150) {
    return NextResponse.json(
      { success: false, message: "Please provide a valid full name (max 150 characters)." },
      { status: 400 }
    );
  }

  if (!email || email.length > 254 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    return NextResponse.json(
      { success: false, message: "Please provide a valid email address." },
      { status: 400 }
    );
  }

  // 4. Validate real calendar date
  if (!isValidDateString(eventDate)) {
    return NextResponse.json(
      { success: false, message: "Please select a valid date in YYYY-MM-DD format." },
      { status: 400 }
    );
  }

  // 5. Validate whole positive number of guests
  let guests: number | null = null;
  if (data.guests !== undefined && data.guests !== null && data.guests !== "") {
    guests = Number(data.guests);
    if (!Number.isInteger(guests) || guests < 1 || guests > 5000) {
      return NextResponse.json(
        { success: false, message: "Guest count must be between 1 and 5,000." },
        { status: 400 }
      );
    }
  }

  // 6. Generate inquiry reference
  const reference = `GE-${crypto.randomUUID().slice(0, 8).toUpperCase()}`;
  const supabase = await createClient();

  const { error } = await supabase.from("inquiries").insert({
    reference,
    full_name: fullName,
    email,
    phone,
    event_type: eventType,
    room,
    guests,
    event_date: eventDate,
    time_slot: typeof data.timeSlot === "string" ? data.timeSlot : null,
    notes,
  });

  if (error) {
    console.error("Inquiry insert failed:", error.message);
    return NextResponse.json(
      { success: false, message: "Could not save the inquiry. Please try again." },
      { status: 500 }
    );
  }

  return NextResponse.json(
    {
      success: true,
      reference,
      message: "Inquiry received for staff review. It does not reserve a date.",
    },
    { status: 201 }
  );
}

export async function GET() {
  const supabase = await createClient();

  const {
    data: { user },
    error: authError,
  } = await supabase.auth.getUser();

  if (authError || !user) {
    return NextResponse.json(
      { success: false, message: "Please sign in to view inquiries." },
      { status: 401 }
    );
  }

  const { data, error } = await supabase
    .from("inquiries")
    .select(
      "reference, full_name, email, phone, event_type, room, guests, event_date, time_slot, notes, status, created_at"
    )
    .order("created_at", { ascending: false })
    .limit(100);

  if (error) {
    console.error("Inquiry read failed:", error.message);
    return NextResponse.json(
      { success: false, message: "Could not load inquiries." },
      { status: 500 }
    );
  }

  const inquiries = (data ?? []).map((item) => ({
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
    status: item.status === "new" ? "Needs Review" : item.status,
    createdAt: item.created_at,
    
  }));

  return NextResponse.json({ success: true, inquiries });
}