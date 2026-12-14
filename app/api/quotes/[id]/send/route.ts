import { NextResponse } from "next/server";
import { Resend } from "resend";
import { createClient } from "@/lib/supabase/server";

const DESIGNATED_STAFF_ID = "8915655f-3fdf-4159-91b5-5897ca2a5f1b";

function escapeHtml(value: string): string {
  return value
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#039;");
}

function respond(
  body: { success: boolean; message: string },
  status = 200
) {
  return NextResponse.json(body, {
    status,
    headers: { "Cache-Control": "no-store" },
  });
}

export async function POST(
  _request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params;

  if (
    !/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(id)
  ) {
    return respond({ success: false, message: "Invalid quote ID." }, 400);
  }

  const supabase = await createClient();
  const {
    data: { user },
    error: authError,
  } = await supabase.auth.getUser();

  if (authError || !user) {
    return respond(
      { success: false, message: "Please sign in as staff." },
      401
    );
  }

  if (user.id !== DESIGNATED_STAFF_ID) {
    return respond(
      { success: false, message: "You are not authorized to send quotes." },
      403
    );
  }

  const apiKey = process.env.RESEND_API_KEY;
  const from = process.env.EMAIL_FROM;
  const appUrl = process.env.APP_URL;

  if (!apiKey || !from || !appUrl) {
    console.error("Quote email configuration is incomplete.");
    return respond(
      {
        success: false,
        message: "Email is not configured. Check the server environment settings.",
      },
      500
    );
  }

  const { data: quote, error: quoteError } = await supabase
    .from("quotes")
    .select(
      "id, inquiry_reference, version, status, customer_email, total_amount_pkr, terms"
    )
    .eq("id", id)
    .maybeSingle();

  if (quoteError || !quote) {
    return respond({ success: false, message: "Quote not found." }, 404);
  }

  if (quote.status !== "draft") {
    return respond(
      { success: false, message: "Only draft quotes can be sent." },
      409
    );
  }

  const customerEmail =
    typeof quote.customer_email === "string"
      ? quote.customer_email.trim()
      : "";

  if (!customerEmail) {
    return respond(
      { success: false, message: "This quote has no customer email address." },
      422
    );
  }

  const { data: inquiry, error: inquiryError } = await supabase
    .from("inquiries")
    .select("full_name, room, event_date, time_slot")
    .eq("reference", quote.inquiry_reference)
    .maybeSingle();

  if (inquiryError || !inquiry) {
    return respond(
      { success: false, message: "The related inquiry could not be found." },
      404
    );
  }

  const quoteUrl = new URL(`/quotes/${id}`, appUrl).toString();
  const customerName = inquiry.full_name || "Guest";
  const room = inquiry.room || "Venue";
  const eventDate = inquiry.event_date || "To be confirmed";
  const timeSlot = inquiry.time_slot || "To be confirmed";
  const amount = Number(quote.total_amount_pkr).toLocaleString("en-PK", {
    maximumFractionDigits: 2,
  });
  const safeName = escapeHtml(customerName);
  const safeRoom = escapeHtml(room);
  const safeDate = escapeHtml(eventDate);
  const safeTimeSlot = escapeHtml(timeSlot);
  const safeQuoteUrl = escapeHtml(quoteUrl);

  const resend = new Resend(apiKey);

  const { error: emailError } = await resend.emails.send({
    from,
    to: customerEmail,
    subject: `Your Grace Events quotation — ${quote.inquiry_reference}`,
    text: [
      `Hello ${customerName},`,
      "",
      `Your quotation (version ${quote.version}) is ready.`,
      `Event: ${room}`,
      `Date: ${eventDate}`,
      `Time: ${timeSlot}`,
      `Total: PKR ${amount}`,
      "",
      `Review your quote: ${quoteUrl}`,
      "",
      "The quote does not reserve the date. The booking is confirmed only after the required checks are completed.",
    ].join("\n"),
    html: `
      <div style="font-family:Arial,sans-serif;line-height:1.6;color:#30283b;max-width:600px;margin:0 auto;padding:24px">
        <h1 style="color:#4b3961">Your Grace Events quotation</h1>
        <p>Hello ${safeName},</p>
        <p>Your quotation, version ${quote.version}, is ready to review.</p>
        <p><strong>Event:</strong> ${safeRoom}<br>
        <strong>Date:</strong> ${safeDate}<br>
        <strong>Time:</strong> ${safeTimeSlot}<br>
        <strong>Total:</strong> PKR ${amount}</p>
        <p><a href="${safeQuoteUrl}" style="display:inline-block;background:#8e6bb5;color:#fff;padding:12px 20px;border-radius:8px;text-decoration:none;font-weight:bold">Review your quote</a></p>
        <p style="font-size:13px;color:#6f5e85">This quote does not reserve the date. Your booking is confirmed only after the required checks are completed.</p>
      </div>
    `,
  });

  if (emailError) {
    console.error("Quote email delivery failed:", emailError.message);
    return respond(
      { success: false, message: "The email could not be sent. Check the sender setup and try again." },
      502
    );
  }

  const { data: updatedQuote, error: updateError } = await supabase
    .from("quotes")
    .update({ status: "sent" })
    .eq("id", id)
    .eq("status", "draft")
    .select("id")
    .maybeSingle();

  if (updateError || !updatedQuote) {
    console.error("Email sent, but quote status update failed:", updateError?.message);
    return respond(
      {
        success: false,
        message: "The email may have been delivered, but the quote status could not be updated. Check the quote before retrying.",
      },
      500
    );
  }

  const { error: inquiryUpdateError } = await supabase
    .from("inquiries")
    .update({ status: "quote_sent" })
    .eq("reference", quote.inquiry_reference);

  if (inquiryUpdateError) {
    console.error("Quote sent, but inquiry status update failed:", inquiryUpdateError.message);
  }

  return respond({
    success: true,
    message: "Quote emailed to the customer and marked as sent.",
  });
}