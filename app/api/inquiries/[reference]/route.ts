import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";

const VALID_STATUSES = ["new", "quote_sent", "declined", "archived"] as const;
type InquiryStatus = (typeof VALID_STATUSES)[number];

export async function PATCH(
  request: Request,
  { params }: { params: Promise<{ reference: string }> }
) {
  const { reference } = await params;

  if (!reference || typeof reference !== "string") {
    return NextResponse.json(
      { success: false, message: "A valid reference is required." },
      { status: 400 }
    );
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json(
      { success: false, message: "Invalid JSON payload." },
      { status: 400 }
    );
  }

  if (typeof body !== "object" || body === null || !("status" in body)) {
    return NextResponse.json(
      { success: false, message: "Status field is required." },
      { status: 400 }
    );
  }

  const newStatus = (body as { status: unknown }).status;
  if (
    typeof newStatus !== "string" ||
    !VALID_STATUSES.includes(newStatus as InquiryStatus)
  ) {
    return NextResponse.json(
      {
        success: false,
        message: `Invalid status. Must be one of: ${VALID_STATUSES.join(", ")}`,
      },
      { status: 400 }
    );
  }

  const supabase = await createClient();

  // Verify authentication before attempting update
  const {
    data: { user },
    error: authError,
  } = await supabase.auth.getUser();

  if (authError || !user) {
    return NextResponse.json(
      { success: false, message: "Unauthorized. Please sign in." },
      { status: 401 }
    );
  }

  const { error: updateError, count } = await supabase
    .from("inquiries")
    .update({ status: newStatus }, { count: "exact" })
    .eq("reference", reference);

  if (updateError) {
    return NextResponse.json(
      { success: false, message: "Could not update inquiry status." },
      { status: 500 }
    );
  }

  if (count === 0) {
    return NextResponse.json(
      { success: false, message: "Inquiry not found or not authorized to update." },
      { status: 404 }
    );
  }

  return NextResponse.json({
    success: true,
    message: `Inquiry status updated to ${newStatus}.`,
  });
}