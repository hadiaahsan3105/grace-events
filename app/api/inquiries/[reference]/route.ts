import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";

type QuoteCategory = "base_rental" | "cleaning_deposit" | "service_charge";

interface QuoteLineItem {
  description: string;
  category: QuoteCategory;
  amountPkr: number;
}

const VALID_CATEGORIES = new Set<QuoteCategory>([
  "base_rental",
  "cleaning_deposit",
  "service_charge",
]);

const MAX_AMOUNT_PKR = 9_999_999_999.99;
const DESIGNATED_STAFF_ID = "8915655f-3fdf-4159-91b5-5897ca2a5f1b";
const INQUIRY_STATUSES = new Set([
  "new",
  "quote_sent",
  "declined",
  "archived",
]);

function jsonResponse(
  body: Record<string, unknown>,
  status = 200
) {
  return NextResponse.json(body, {
    status,
    headers: { "Cache-Control": "no-store" },
  });
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function toValidMoney(value: unknown): number | null {
  if (
    typeof value !== "number" ||
    !Number.isFinite(value) ||
    value < 0 ||
    value > MAX_AMOUNT_PKR
  ) {
    return null;
  }

  const cents = Math.round(value * 100);
  if (!Number.isSafeInteger(cents)) return null;

  return cents / 100;
}

export async function PATCH(
  request: Request,
  { params }: { params: Promise<{ reference: string }> }
) {
  const { reference } = await params;

  if (typeof reference !== "string" || reference.trim().length === 0) {
    return jsonResponse(
      { success: false, message: "A valid inquiry reference is required." },
      400
    );
  }

  const supabase = await createClient();
  const {
    data: { user },
    error: authError,
  } = await supabase.auth.getUser();

  if (authError || !user) {
    return jsonResponse(
      { success: false, message: "Please sign in." },
      401
    );
  }

  if (user.id !== DESIGNATED_STAFF_ID) {
    return jsonResponse(
      { success: false, message: "You are not authorized to update inquiry status." },
      403
    );
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return jsonResponse(
      { success: false, message: "Invalid request body." },
      400
    );
  }

  if (!isRecord(body) || typeof body.status !== "string" || !INQUIRY_STATUSES.has(body.status)) {
    return jsonResponse(
      { success: false, message: "Choose a valid inquiry status." },
      422
    );
  }

  const { data: updatedInquiry, error: updateError } = await supabase
    .from("inquiries")
    .update({ status: body.status })
    .eq("reference", reference.trim())
    .select("reference")
    .maybeSingle();

  if (updateError) {
    console.error("Inquiry status update failed:", updateError.message);
    return jsonResponse(
      { success: false, message: "Could not update inquiry status." },
      500
    );
  }

  if (!updatedInquiry) {
    return jsonResponse(
      { success: false, message: "Inquiry not found or not authorized." },
      404
    );
  }

  return jsonResponse({ success: true, message: "Inquiry status updated." });
}

export async function POST(
  request: Request,
  { params }: { params: Promise<{ reference: string }> }
) {
  const { reference } = await params;

  if (typeof reference !== "string" || reference.trim().length === 0) {
    return jsonResponse(
      { success: false, message: "A valid inquiry reference is required." },
      400
    );
  }

  const supabase = await createClient();
  const {
    data: { user },
    error: authError,
  } = await supabase.auth.getUser();

  if (authError || !user) {
    return jsonResponse(
      { success: false, message: "Please sign in." },
      401
    );
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return jsonResponse(
      { success: false, message: "Invalid request body." },
      400
    );
  }

  if (!isRecord(body)) {
    return jsonResponse(
      { success: false, message: "Invalid quote details." },
      400
    );
  }

  const input = body as {
    lineItems?: unknown;
    validUntil?: unknown;
    terms?: unknown;
    depositRequiredPkr?: unknown;
  };

  if (
    !Array.isArray(input.lineItems) ||
    input.lineItems.length < 1 ||
    input.lineItems.length > 50
  ) {
    return jsonResponse(
      { success: false, message: "Add between 1 and 50 quote items." },
      422
    );
  }

  const lineItems: QuoteLineItem[] = [];

  for (const rawItem of input.lineItems) {
    if (!isRecord(rawItem)) {
      return jsonResponse(
        { success: false, message: "A quote item is invalid." },
        422
      );
    }

    const description = rawItem.description;
    const category = rawItem.category;
    const amountPkr = toValidMoney(rawItem.amountPkr);

    if (
      typeof description !== "string" ||
      description.trim().length < 1 ||
      description.trim().length > 200 ||
      typeof category !== "string" ||
      !VALID_CATEGORIES.has(category as QuoteCategory) ||
      amountPkr === null
    ) {
      return jsonResponse(
        {
          success: false,
          message: "Check the description, category, and amount for each item.",
        },
        422
      );
    }

    lineItems.push({
      description: description.trim(),
      category: category as QuoteCategory,
      amountPkr,
    });
  }

  if (typeof input.validUntil !== "string") {
    return jsonResponse(
      { success: false, message: "A quote expiry date is required." },
      422
    );
  }

  const validUntilDate = new Date(input.validUntil);
  if (
    Number.isNaN(validUntilDate.getTime()) ||
    validUntilDate.getTime() <= Date.now()
  ) {
    return jsonResponse(
      { success: false, message: "Expiry must be a future date and time." },
      422
    );
  }

  const depositRequiredPkr = toValidMoney(input.depositRequiredPkr ?? 0);
  if (depositRequiredPkr === null) {
    return jsonResponse(
      { success: false, message: "Enter a valid advance deposit." },
      422
    );
  }

  const terms = typeof input.terms === "string" ? input.terms.trim() : "";
  if (terms.length > 3000) {
    return jsonResponse(
      { success: false, message: "Terms must be 3,000 characters or fewer." },
      422
    );
  }

  // RLS must restrict this inquiry lookup to an authorized staff account.
  const { data: inquiry, error: inquiryError } = await supabase
    .from("inquiries")
    .select("reference, email")
    .eq("reference", reference.trim())
    .maybeSingle();

  if (inquiryError || !inquiry) {
    return jsonResponse(
      { success: false, message: "Inquiry not found or not authorized." },
      404
    );
  }

  const totals = {
    base_rental_pkr: 0,
    cleaning_deposit_pkr: 0,
    service_charge_pkr: 0,
  };

  for (const item of lineItems) {
    const cents = Math.round(item.amountPkr * 100);

    switch (item.category) {
      case "base_rental":
        totals.base_rental_pkr += cents;
        break;
      case "cleaning_deposit":
        totals.cleaning_deposit_pkr += cents;
        break;
      case "service_charge":
        totals.service_charge_pkr += cents;
        break;
    }
  }

  const { data: previousQuotes, error: versionError } = await supabase
    .from("quotes")
    .select("version")
    .eq("inquiry_reference", reference.trim())
    .order("version", { ascending: false })
    .limit(1);

  if (versionError) {
    console.error("Quote version lookup failed:", versionError.message);
    return jsonResponse(
      { success: false, message: "Could not prepare the quote." },
      500
    );
  }

  const nextVersion = (previousQuotes?.[0]?.version ?? 0) + 1;

  const { data: quote, error: insertError } = await supabase
    .from("quotes")
    .insert({
      inquiry_reference: reference.trim(),
      customer_email: inquiry.email
        ? inquiry.email.trim().toLowerCase()
        : null,
      version: nextVersion,
      status: "draft",
      base_rental_pkr: totals.base_rental_pkr / 100,
      cleaning_deposit_pkr: totals.cleaning_deposit_pkr / 100,
      service_charge_pkr: totals.service_charge_pkr / 100,
      deposit_required_pkr: depositRequiredPkr,
      valid_until: validUntilDate.toISOString(),
      line_items: lineItems,
      terms: terms || "Subject to venue availability and staff approval.",
    })
    .select(
      "id, inquiry_reference, version, status, total_amount_pkr, deposit_required_pkr, valid_until"
    )
    .single();

  if (insertError) {
    if (insertError.code === "23505") {
      return jsonResponse(
        {
          success: false,
          message:
            "A quote version was created at the same time. Refresh and try again.",
        },
        409
      );
    }

    console.error("Quote draft insert failed:", insertError.message);
    return jsonResponse(
      { success: false, message: "Could not save the quote draft." },
      500
    );
  }

  return jsonResponse({ success: true, quote }, 201);
}