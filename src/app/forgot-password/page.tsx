"use client";

import { useState, type FormEvent } from "react";
import Link from "next/link";
import { SupabaseSetupMessage } from "@/components/supabase-setup-message";
import { createClient } from "@/lib/supabase/client";
import { hasSupabasePublicConfig } from "@/lib/supabase/config";

export default function ForgotPasswordPage() {
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const configured = hasSupabasePublicConfig();

  async function requestReset(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);
    setMessage(null);

    const formData = new FormData(event.currentTarget);
    const emailValue = formData.get("email");
    const email =
      typeof emailValue === "string" ? emailValue.trim() : "";

    if (!email) {
      setError("Enter the email address for your account.");
      return;
    }

    setPending(true);
    try {
      const redirectTo = new URL(
        "/auth/confirm",
        window.location.origin
      );
      redirectTo.searchParams.set("next", "/reset-password");

      const { error: resetError } = await createClient().auth.resetPasswordForEmail(
        email,
        { redirectTo: redirectTo.toString() }
      );

      if (resetError) {
        setError(resetError.message);
        return;
      }

      setMessage(
        "If an account exists for that email, a password reset email has been sent. Check your inbox and spam folder."
      );
    } catch (caughtError) {
      setError(
        caughtError instanceof Error
          ? caughtError.message
          : "Unable to request a password reset. Please try again."
      );
    } finally {
      setPending(false);
    }
  }

  if (!configured) {
    return <SupabaseSetupMessage />;
  }

  return (
    <main className="flex min-h-screen items-center justify-center bg-slate-50 p-6 text-slate-900">
      <section className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-8 shadow-sm">
        <div className="mb-6 flex items-center gap-3">
          <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-indigo-600 text-xl font-bold text-white">
            J
          </div>
          <div>
            <h1 className="text-xl font-bold">JobTrack</h1>
            <p className="text-sm text-slate-500">Account recovery</p>
          </div>
        </div>

        <h2 className="text-2xl font-bold">Forgot your password?</h2>
        <p className="mt-2 text-sm leading-6 text-slate-500">
          Enter your account email and we’ll send a reset link if an account
          exists.
        </p>

        <form onSubmit={requestReset} className="mt-6 space-y-4">
          <div>
            <label
              htmlFor="recovery-email"
              className="mb-1 block text-sm font-medium text-slate-700"
            >
              Email
            </label>
            <input
              id="recovery-email"
              name="email"
              type="email"
              autoComplete="email"
              required
              className="w-full rounded-lg border border-slate-300 px-3 py-2.5 outline-none focus:border-indigo-500"
            />
          </div>

          {error && (
            <p
              role="alert"
              className="rounded-lg bg-rose-50 p-3 text-sm text-rose-700"
            >
              {error}
            </p>
          )}
          {message && (
            <p
              role="status"
              className="rounded-lg bg-emerald-50 p-3 text-sm text-emerald-700"
            >
              {message}
            </p>
          )}

          <button
            type="submit"
            disabled={pending}
            className="w-full rounded-lg bg-indigo-600 px-4 py-3 text-sm font-semibold text-white hover:bg-indigo-700 disabled:opacity-60"
          >
            {pending ? "Sending..." : "Send reset link"}
          </button>
        </form>

        <p className="mt-5 text-center text-sm">
          <Link
            href="/login"
            className="font-semibold text-indigo-600 hover:text-indigo-700"
          >
            Back to sign in
          </Link>
        </p>
      </section>
    </main>
  );
}
