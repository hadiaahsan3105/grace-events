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

  if (authError || !user) {
    return NextResponse.json(
      { success: false, message: "Unauthorized. Please sign in as staff." },
      { status: 401 }
    );
  }

  // 1. Fetch quote and verify it is currently in 'draft'
  const { data: quote, error: quoteError } = await supabase
    .from("quotes")
    .select("id, inquiry_reference, status, customer_email")
    .eq("id", id)
    .single();

  if (quoteError || !quote) {
    return NextResponse.json(
      { success: false, message: "Quote not found or not authorized." },
      { status: 404 }
    );
  }

  if (quote.status !== "draft") {
    return NextResponse.json(
      {
        success: false,
        message: `Quote is already in '${quote.status}' status and cannot be sent again.`,
      },
      { status: 400 }
    );
  }

  // 2. Transition quote to 'sent'
  const { error: updateQuoteError } = await supabase
    .from("quotes")
    .update({ status: "sent" })
    .eq("id", id);

  if (updateQuoteError) {
    console.error("Failed to mark quote as sent:", updateQuoteError.message);
    return NextResponse.json(
      { success: false, message: "Could not update quote status to sent." },
      { status: 500 }
    );
  }

  // 3. Update the parent inquiry status to 'quote_sent'
  await supabase
    .from("inquiries")
    .update({ status: "quote_sent" })
    .eq("reference", quote.inquiry_reference);

  return NextResponse.json({
    success: true,
    message: "Quote sent! Customer can now view and accept this quote.",
    quoteUrl: `/quotes/${quote.id}`,
  });
}