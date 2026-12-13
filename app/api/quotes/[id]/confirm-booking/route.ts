import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";

interface ConfirmationResult {
  success?: boolean;
  message?: string;
  allocationId?: string;
}

export async function POST(
  _request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params;

  if (
    !/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(id)
  ) {
    return NextResponse.json(
      { success: false, message: "Invalid quote identifier." },
      { status: 400, headers: { "Cache-Control": "no-store" } }
    );
  }

  const supabase = await createClient();
  const {
    data: { user },
    error: authError,
  } = await supabase.auth.getUser();

  if (authError || !user) {
    return NextResponse.json(
      { success: false, message: "Please sign in as staff." },
      { status: 401, headers: { "Cache-Control": "no-store" } }
    );
  }

  const { data, error } = await supabase.rpc("confirm_accepted_quote", {
    p_quote_id: id,
  });

  if (error) {
    console.error("Booking confirmation failed:", error.message);

    const status = error.code === "42501" ? 403 : 500;

    return NextResponse.json(
      {
        success: false,
        message:
          status === 403
            ? "You are not authorized to confirm bookings."
            : "Could not confirm booking. Check server logs for details.",
      },
      { status, headers: { "Cache-Control": "no-store" } }
    );
  }

  const result = data as ConfirmationResult | null;
  const success = result?.success === true;

  return NextResponse.json(
    {
      success,
      message: result?.message ?? "Unexpected booking response.",
      allocationId:
        typeof result?.allocationId === "string"
          ? result.allocationId
          : null,
    },
    {
      status: success ? 200 : 409,
      headers: { "Cache-Control": "no-store" },
    }
  );
}