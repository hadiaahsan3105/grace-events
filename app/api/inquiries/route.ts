import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";

export async function POST(request: Request) {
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

  const fullName =
    typeof data.fullName === "string"
      ? data.fullName.trim()
      : typeof data.name === "string"
        ? data.name.trim()
        : "";

  const email = typeof data.email === "string" ? data.email.trim() : "";
  const eventDate = typeof data.date === "string" ? data.date : "";

  if (
    !fullName ||
    fullName.length > 150 ||
    !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) ||
    !/^\d{4}-\d{2}-\d{2}$/.test(eventDate)
  ) {
    return NextResponse.json(
      { success: false, message: "Enter a valid name, email, and date." },
      { status: 400 }
    );
  }

  let guests: number | null = null;
  if (data.guests !== undefined && data.guests !== null && data.guests !== "") {
    guests = Number(data.guests);
    if (!Number.isInteger(guests) || guests < 1) {
      return NextResponse.json(
        { success: false, message: "Guest count must be a positive whole number." },
        { status: 400 }
      );
    }
  }

  const reference = `GE-${crypto.randomUUID().slice(0, 8).toUpperCase()}`;
  const supabase = await createClient();

  const { error } = await supabase.from("inquiries").insert({
    reference,
    full_name: fullName,
    email,
    phone: typeof data.phone === "string" ? data.phone : null,
    event_type:
      typeof data.eventType === "string" && data.eventType.trim()
        ? data.eventType.trim()
        : "Event",
    room: typeof data.room === "string" ? data.room : null,
    guests,
    event_date: eventDate,
    notes: typeof data.notes === "string" ? data.notes : null,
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
  return NextResponse.json(
    {
      success: false,
      message: "Staff inquiry access is disabled until sign-in is added.",
    },
    { status: 503 }
  );
}