import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";

function getSafeCustomerPath(value: string | null): string | null {
  if (
    value !== "/customer-portal" &&
    (!value || !/^\/quotes\/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(value))
  ) {
    return null;
  }

  return value;
}

export async function GET(request: Request) {
  const url = new URL(request.url);
  const code = url.searchParams.get("code");
  const nextCustomerPath = getSafeCustomerPath(url.searchParams.get("next"));

  if (code) {
    const supabase = await createClient();
    const { error } = await supabase.auth.exchangeCodeForSession(code);

    if (!error) {
      const destination = nextCustomerPath ?? "/update-password";
      return NextResponse.redirect(new URL(destination, url.origin));
    }
  }

  return NextResponse.redirect(new URL("/login", url.origin));
}