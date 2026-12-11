"use client";

import { FormEvent, useState } from "react";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";

export default function LoginPage() {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const [loading, setLoading] = useState(false);
  const [resetLoading, setResetLoading] = useState(false);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    setMessage("");
    setLoading(true);

    const supabase = createClient();
    const { error: signInError } = await supabase.auth.signInWithPassword({
      email,
      password,
    });

    setLoading(false);

    if (signInError) {
      setError("Sign-in failed. Check the email and password, then try again.");
      return;
    }

    router.replace("/staff");
    router.refresh();
  }

  async function handlePasswordReset() {
    if (!email.trim()) {
      setError("Please type your email address into the field above first.");
      setMessage("");
      return;
    }

    setError("");
    setMessage("");
    setResetLoading(true);

    const supabase = createClient();
    const { error: resetError } = await supabase.auth.resetPasswordForEmail(
      email.trim(),
      {
        redirectTo: `${window.location.origin}/auth/callback`,
      }
    );

    setResetLoading(false);

    if (resetError) {
      setError(resetError.message);
      return;
    }

    setMessage("Reset email sent! Check your inbox for the newest link.");
  }

  return (
    <main className="flex min-h-screen items-center justify-center bg-[#faf8fc] px-5 py-12 text-[#30283b]">
      <form
        onSubmit={handleSubmit}
        className="w-full max-w-md rounded-2xl border border-[#eedff7] bg-white p-8 shadow-sm"
      >
        <p className="text-sm font-semibold text-[#7c569f]">Grace Events</p>
        <h1 className="mt-2 text-2xl font-bold text-[#352549]">Staff sign in</h1>
        <p className="mt-2 text-sm text-[#7d6b92]">
          Use your development staff account.
        </p>

        <label className="mt-6 block text-sm font-medium" htmlFor="email">
          Email
        </label>
        <input
          id="email"
          type="email"
          autoComplete="email"
          required
          value={email}
          onChange={(event) => setEmail(event.target.value)}
          className="mt-1 w-full rounded-lg border border-[#d8c2ec] px-3 py-2.5 outline-none focus:ring-2 focus:ring-[#c9afe6]"
        />

        <label className="mt-4 block text-sm font-medium" htmlFor="password">
          Password
        </label>
        <input
          id="password"
          type="password"
          autoComplete="current-password"
          required
          value={password}
          onChange={(event) => setPassword(event.target.value)}
          className="mt-1 w-full rounded-lg border border-[#d8c2ec] px-3 py-2.5 outline-none focus:ring-2 focus:ring-[#c9afe6]"
        />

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
          {loading ? "Signing in..." : "Sign in"}
        </button>

        <button
          type="button"
          onClick={handlePasswordReset}
          disabled={resetLoading}
          className="mt-4 block w-full text-center text-xs font-medium text-[#7c569f] hover:underline disabled:opacity-60"
        >
          {resetLoading ? "Sending email..." : "Forgot password?"}
        </button>
      </form>
    </main>
  );
}