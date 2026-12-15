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

export async function POST(
  request: Request,
  { params }: { params: Promise<{ reference: string }> }
) {
  const { reference } = await params;

  const supabase = await createClient();
  const {
    data: { user },
    error: authError,
  } = await supabase.auth.getUser();

  if (authError || !user) {
    return NextResponse.json(
      { success: false, message: "Please sign in." },
      { status: 401 }
    );
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json(
      { success: false, message: "Invalid request body." },
      { status: 400 }
    );
  }

  if (!body || typeof body !== "object") {
    return NextResponse.json(
      { success: false, message: "Invalid quote details." },
      { status: 400 }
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
    return NextResponse.json(
      { success: false, message: "Add between 1 and 50 quote items." },
      { status: 422 }
    );
  }

  const lineItems: QuoteLineItem[] = [];

  for (const rawItem of input.lineItems) {
    if (!rawItem || typeof rawItem !== "object") {
      return NextResponse.json(
        { success: false, message: "A quote item is invalid." },
        { status: 422 }
      );
    }

    const item = rawItem as {
      description?: unknown;
      category?: unknown;
      amountPkr?: unknown;
    };

    if (
      typeof item.description !== "string" ||
      item.description.trim().length < 1 ||
      item.description.length > 200 ||
      typeof item.category !== "string" ||
      !VALID_CATEGORIES.has(item.category as QuoteCategory) ||
      typeof item.amountPkr !== "number" ||
      !Number.isFinite(item.amountPkr) ||
      item.amountPkr < 0
    ) {
      return NextResponse.json(
        { success: false, message: "Check the description, category, and amount for each item." },
        { status: 422 }
      );
    }

    lineItems.push({
      description: item.description.trim(),
      category: item.category as QuoteCategory,
      amountPkr: Math.round(item.amountPkr * 100) / 100,
    });
  }

  if (typeof input.validUntil !== "string") {
    return NextResponse.json(
      { success: false, message: "A quote expiry date is required." },
      { status: 422 }
    );
  }

  const validUntilDate = new Date(input.validUntil);
  if (
    Number.isNaN(validUntilDate.getTime()) ||
    validUntilDate.getTime() <= Date.now()
  ) {
    return NextResponse.json(
      { success: false, message: "Expiry must be a future date and time." },
      { status: 422 }
    );
  }

  const terms =
    typeof input.terms === "string" ? input.terms.trim() : "";

  // Confirm staff authorization
  const { data: inquiry, error: inquiryError } = await supabase
    .from("inquiries")
    .select("reference, email")
    .eq("reference", reference)
    .maybeSingle();

  if (inquiryError || !inquiry) {
    return NextResponse.json(
      { success: false, message: "Inquiry not found or not authorized." },
      { status: 404 }
    );
  }

  // Calculate totals on server; never trust client-submitted totals [1]
  const toCents = (amount: number) => Math.round(amount * 100);
  const totals = {
    base_rental_pkr: 0,
    cleaning_deposit_pkr: 0,
    service_charge_pkr: 0,
  };

  for (const item of lineItems) {
    totals[`${item.category}_pkr` as keyof typeof totals] += toCents(item.amountPkr);
  }

  const depositRequired =
    typeof input.depositRequiredPkr === "number" && input.depositRequiredPkr >= 0
      ? input.depositRequiredPkr
      : 0;

  const { data: previousQuotes, error: versionError } = await supabase
    .from("quotes")
    .select("version")
    .eq("inquiry_reference", reference)
    .order("version", { ascending: false })
    .limit(1);

  if (versionError) {
    return NextResponse.json(
      { success: false, message: "Could not prepare the quote." },
      { status: 500 }
    );
  }

  const nextVersion = (previousQuotes?.[0]?.version ?? 0) + 1;

  const { data: quote, error: insertError } = await supabase
    .from("quotes")
    .insert({
      inquiry_reference: reference,
      customer_email: inquiry.email.trim().toLowerCase(),
      version: nextVersion,
      status: "draft",
      base_rental_pkr: totals.base_rental_pkr / 100,
      cleaning_deposit_pkr: totals.cleaning_deposit_pkr / 100,
      service_charge_pkr: totals.service_charge_pkr / 100,
      deposit_required_pkr: depositRequired,
      valid_until: validUntilDate.toISOString(),
      line_items: lineItems,
      terms: terms || "Subject to venue availability and staff approval.",
    })
    .select("id, inquiry_reference, version, status, total_amount_pkr, valid_until")
    .single();

  if (insertError) {
    console.error("Quote draft insert failed:", insertError.message);
    return NextResponse.json(
      { success: false, message: "Could not save the quote draft." },
      { status: 500 }
    );
  }

  return NextResponse.json({ success: true, quote }, { status: 201 });
}