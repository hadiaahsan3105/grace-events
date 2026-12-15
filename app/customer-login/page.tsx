"use client";

import { Suspense, useState, type FormEvent } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { createClient } from "@/lib/supabase/client";

function getSafeCustomerPath(value: string | null): string | null {
  if (!value) return null;

  return value === "/customer-portal" ||
    /^\/quotes\/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(value)
    ? value
    : null;
}

function CustomerLoginForm() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const nextPath = getSafeCustomerPath(searchParams.get("next"));
  const destination = nextPath ?? "/customer-portal";

  const [mode, setMode] = useState<"signin" | "signup">("signin");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const [loading, setLoading] = useState(false);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (loading) return;

    setError("");
    setMessage("");
    setLoading(true);

    const supabase = createClient();
    const normalizedEmail = email.trim().toLowerCase();

    try {
      if (mode === "signin") {
        const { error: signInError } = await supabase.auth.signInWithPassword({
          email: normalizedEmail,
          password,
        });

        if (signInError) {
          setError("Sign-in failed. Check your email and password, then try again.");
          return;
        }

        router.replace(destination);
        router.refresh();
        return;
      }

      const callbackUrl = new URL("/auth/callback", window.location.origin);
      callbackUrl.searchParams.set("next", destination);

      const { data, error: signUpError } = await supabase.auth.signUp({
        email: normalizedEmail,
        password,
        options: { emailRedirectTo: callbackUrl.toString() },
      });

      if (signUpError) {
        setError(signUpError.message);
        return;
      }

      if (data.session) {
        router.replace(destination);
        router.refresh();
        return;
      }

      setMessage(
        "Account created. Check your email to confirm your account, then sign in to continue to your customer portal."
      );
    } catch {
      setError("Could not reach the sign-in service. Please try again.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <main className="flex min-h-screen items-center justify-center bg-[#faf8fc] px-5 py-12 text-[#30283b]">
      <form
        onSubmit={handleSubmit}
        className="w-full max-w-md rounded-2xl border border-[#eedff7] bg-white p-8 shadow-sm"
      >
        <p className="text-sm font-semibold text-[#7c569f]">Grace Events</p>
        <h1 className="mt-2 text-2xl font-bold text-[#352549]">
          {mode === "signin" ? "Customer sign in" : "Create customer account"}
        </h1>
        <p className="mt-2 text-sm text-[#7d6b92]">
          Sign in with the email address used for your event inquiry to view your quote.
        </p>

        {nextPath && (
          <div className="mt-5 rounded-lg border border-[#ebdff5] bg-[#faf7fd] p-3 text-xs text-[#624b7a]">
            {nextPath === "/customer-portal"
              ? "After signing in, you’ll continue to your customer portal."
              : "After signing in, you’ll return to your quote."}
          </div>
        )}

        <label className="mt-6 block text-sm font-medium" htmlFor="customer-email">
          Email
        </label>
        <input
          id="customer-email"
          type="email"
          autoComplete="email"
          required
          value={email}
          onChange={(event) => setEmail(event.target.value)}
          className="mt-1 w-full rounded-lg border border-[#d8c2ec] px-3 py-2.5 outline-none focus:ring-2 focus:ring-[#c9afe6]"
        />

        <label className="mt-4 block text-sm font-medium" htmlFor="customer-password">
          Password
        </label>
        <input
          id="customer-password"
          type="password"
          autoComplete={mode === "signin" ? "current-password" : "new-password"}
          minLength={8}
          required
          value={password}
          onChange={(event) => setPassword(event.target.value)}
          className="mt-1 w-full rounded-lg border border-[#d8c2ec] px-3 py-2.5 outline-none focus:ring-2 focus:ring-[#c9afe6]"
        />
        <p className="mt-1 text-[11px] text-[#827297]">Use at least 8 characters.</p>

        {error && (
          <p role="alert" className="mt-4 text-sm text-red-700">
            {error}
          </p>
        )}

        {message && (
          <p role="status" className="mt-4 text-sm text-green-700">
            {message}
          </p>
        )}

        <button
          type="submit"
          disabled={loading}
          className="mt-6 w-full rounded-lg bg-[#8c67af] px-4 py-3 text-sm font-semibold text-white hover:bg-[#7b579e] disabled:opacity-60"
        >
          {loading
            ? mode === "signin"
              ? "Signing in..."
              : "Creating account..."
            : mode === "signin"
              ? "Sign in"
              : "Create account"}
        </button>

        <p className="mt-5 text-center text-sm text-[#7d6b92]">
          {mode === "signin" ? "New to Grace Events?" : "Already have an account?"}{" "}
          <button
            type="button"
            onClick={() => {
              setMode(mode === "signin" ? "signup" : "signin");
              setError("");
              setMessage("");
            }}
            className="font-semibold text-[#7c569f] hover:underline"
          >
            {mode === "signin" ? "Create an account" : "Sign in"}
          </button>
        </p>
      </form>
    </main>
  );
}

export default function CustomerLoginPage() {
  return (
    <Suspense
      fallback={
        <main className="flex min-h-screen items-center justify-center bg-[#faf8fc] px-5 py-12 text-[#30283b]">
          <div className="w-full max-w-md rounded-2xl border border-[#eedff7] bg-white p-8 text-sm text-[#7d6b92] shadow-sm">
            Loading customer sign-in...
          </div>
        </main>
      }
    >
      <CustomerLoginForm />
    </Suspense>
  );
}