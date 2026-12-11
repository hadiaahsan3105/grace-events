"use client";

import { useState, type FormEvent } from "react";
import { createClient } from "@/lib/supabase/client";

export default function UpdatePasswordPage() {
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    setMessage("");

    if (password.length < 8) {
      setError("Use at least 8 characters for your password.");
      return;
    }

    if (password !== confirmPassword) {
      setError("The passwords do not match.");
      return;
    }

    const supabase = createClient();
    const { error } = await supabase.auth.updateUser({ password });

    if (error) {
      setError("Could not update the password. You may need a fresh recovery email.");
      return;
    }

    await supabase.auth.signOut();
    setPassword("");
    setConfirmPassword("");
    setMessage("Password updated. You can now sign in with your new password.");
  }

  return (
    <main className="flex min-h-screen items-center justify-center bg-[#faf8fc] px-5 py-12 text-[#30283b]">
      <form
        onSubmit={handleSubmit}
        className="w-full max-w-md rounded-2xl border border-[#eedff7] bg-white p-8 shadow-sm"
      >
        <h1 className="text-2xl font-bold text-[#352549]">Set a new password</h1>

        <label className="mt-6 block text-sm font-medium" htmlFor="password">
          New password
        </label>
        <input
          id="password"
          type="password"
          autoComplete="new-password"
          minLength={8}
          required
          value={password}
          onChange={(event) => setPassword(event.target.value)}
          className="mt-1 w-full rounded-lg border border-[#d8c2ec] px-3 py-2.5"
        />

        <label className="mt-4 block text-sm font-medium" htmlFor="confirm">
          Confirm new password
        </label>
        <input
          id="confirm"
          type="password"
          autoComplete="new-password"
          minLength={8}
          required
          value={confirmPassword}
          onChange={(event) => setConfirmPassword(event.target.value)}
          className="mt-1 w-full rounded-lg border border-[#d8c2ec] px-3 py-2.5"
        />

        {error && <p role="alert" className="mt-4 text-sm text-red-700">{error}</p>}
        {message && <p role="status" className="mt-4 text-sm text-green-700">{message}</p>}

        <button
          type="submit"
          className="mt-6 w-full rounded-lg bg-[#8c67af] px-4 py-3 text-sm font-semibold text-white"
        >
          Update password
        </button>
      </form>
    </main>
  );
}