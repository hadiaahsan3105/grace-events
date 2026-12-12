import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";

export async function POST(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params;

  if (!id || !/^[0-9a-f-]{36}$/i.test(id)) {
    return NextResponse.json(
      { success: false, message: "Invalid quote identifier." },
      { status: 400 }
    );
  }

  const supabase = await createClient();
  const {
    data: { user },
    error: authError,
  } = await supabase.auth.getUser();

  if (authError || !user || !user.email) {
    return NextResponse.json(
      { success: false, message: "Please sign in to accept this quote." },
      { status: 401 }
    );
  }

  // 1. Fetch quote details
  const { data: quote, error: quoteError } = await supabase
    .from("quotes")
    .select("id, inquiry_reference, customer_email, status, valid_until")
    .eq("id", id)
    .single();

  if (quoteError || !quote) {
    return NextResponse.json(
      { success: false, message: "Quote not found or you are not authorized." },
      { status: 404 }
    );
  }

  // 2. Security validation: email must match
  if (quote.customer_email?.toLowerCase() !== user.email.toLowerCase()) {
    return NextResponse.json(
      { success: false, message: "You are not authorized to accept this quote." },
      { status: 403 }
    );
  }

  // 3. Status checks
  if (quote.status === "accepted") {
    return NextResponse.json(
      { success: false, message: "This quote has already been accepted." },
      { status: 400 }
    );
  }

  if (quote.status !== "sent") {
    return NextResponse.json(
      { success: false, message: "This quote is not currently open for acceptance." },
      { status: 400 }
    );
  }

  // 4. Expiry check
  if (new Date(quote.valid_until).getTime() <= Date.now()) {
    return NextResponse.json(
      { success: false, message: "This quote has expired. Please contact our team for a revised quote." },
      { status: 410 }
    );
  }

  // 5. Record acceptance
  const now = new Date().toISOString();
  const { error: updateError } = await supabase
    .from("quotes")
    .update({
      status: "accepted",
      accepted_at: now,
      accepted_by_email: user.email.toLowerCase(),
    })
    .eq("id", id);

  if (updateError) {
    console.error("Quote acceptance failed:", updateError.message);
    return NextResponse.json(
      { success: false, message: "Could not record quote acceptance. Please try again." },
      { status: 500 }
    );
  }

  return NextResponse.json({
    success: true,
    message: "Quotation accepted! Our concierge team has been notified.",
  });
}