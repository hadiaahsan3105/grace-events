import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";

interface VerifyDepositResult {
  success?: boolean;
  message?: string;
  verified_total_pkr?: number;
  deposit_required_pkr?: number;
}

function respond(body: Record<string, unknown>, status = 200) {
  return NextResponse.json(body, {
    status,
    headers: { "Cache-Control": "no-store" },
  });
}

export async function POST(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params;

  if (
    !/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(id)
  ) {
    return respond(
      { success: false, message: "Invalid quote ID." },
      400
    );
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

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return respond(
      { success: false, message: "Invalid request body." },
      400
    );
  }

  if (
    typeof body !== "object" ||
    body === null ||
    Array.isArray(body)
  ) {
    return respond(
      { success: false, message: "A JSON object is required." },
      400
    );
  }

  const input = body as {
    amountPkr?: unknown;
    paymentReference?: unknown;
  };

  if (
    typeof input.amountPkr !== "number" ||
    !Number.isFinite(input.amountPkr) ||
    input.amountPkr <= 0 ||
    input.amountPkr > 9_999_999_999.99
  ) {
    return respond(
      { success: false, message: "Enter a valid payment amount." },
      422
    );
  }

  const paymentReference =
    typeof input.paymentReference === "string"
      ? input.paymentReference.trim()
      : "";

  if (paymentReference.length < 1 || paymentReference.length > 200) {
    return respond(
      { success: false, message: "Enter a valid bank transfer reference." },
      422
    );
  }

  // The database function restricts this operation to the designated staff user.
  // Only record the transfer after independently confirming it arrived in the bank.
  const { data, error } = await supabase.rpc("verify_manual_deposit", {
    p_quote_id: id,
    p_amount_pkr: input.amountPkr,
    p_payment_reference: paymentReference,
  });

  if (error) {
    console.error("Manual deposit verification failed:", error.message);

    return respond(
      {
        success: false,
        message:
          error.code === "42501"
            ? "You are not authorized to verify deposits."
            : "Could not record the verified deposit.",
      },
      error.code === "42501" ? 403 : 500
    );
  }

  const result = data as VerifyDepositResult | null;

  return respond(
    {
      success: result?.success === true,
      message: result?.message ?? "Unexpected deposit verification response.",
      verifiedTotalPkr:
        typeof result?.verified_total_pkr === "number"
          ? result.verified_total_pkr
          : null,
      depositRequiredPkr:
        typeof result?.deposit_required_pkr === "number"
          ? result.deposit_required_pkr
          : null,
    },
    result?.success === true ? 200 : 409
  );
}