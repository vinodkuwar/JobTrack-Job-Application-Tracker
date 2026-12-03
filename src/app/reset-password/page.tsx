"use client";

import { useEffect, useState, type FormEvent } from "react";
import Link from "next/link";
import { SupabaseSetupMessage } from "@/components/supabase-setup-message";
import { createClient } from "@/lib/supabase/client";
import { hasSupabasePublicConfig } from "@/lib/supabase/config";

type RecoveryStatus =
  | { kind: "checking" }
  | { kind: "ready" }
  | { kind: "missing-session" }
  | { kind: "error"; message: string };

export default function ResetPasswordPage() {
  const [status, setStatus] = useState<RecoveryStatus>({ kind: "checking" });
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [updated, setUpdated] = useState(false);
  const configured = hasSupabasePublicConfig();

  useEffect(() => {
    if (!configured) {
      return;
    }

    let active = true;

    void createClient()
      .auth.getUser()
      .then(({ data, error: userError }) => {
        if (!active) {
          return;
        }

        if (userError) {
          setStatus({ kind: "error", message: userError.message });
        } else if (data.user) {
          setStatus({ kind: "ready" });
        } else {
          setStatus({ kind: "missing-session" });
        }
      })
      .catch((caughtError: unknown) => {
        if (active) {
          setStatus({
            kind: "error",
            message:
              caughtError instanceof Error
                ? caughtError.message
                : "Unable to validate this reset link.",
          });
        }
      });

    return () => {
      active = false;
    };
  }, [configured]);

  async function updatePassword(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);

    const form = event.currentTarget;
    const formData = new FormData(form);
    const passwordValue = formData.get("password");
    const confirmationValue = formData.get("confirmPassword");
    const password =
      typeof passwordValue === "string" ? passwordValue : "";
    const confirmation =
      typeof confirmationValue === "string" ? confirmationValue : "";

    if (password.length < 6) {
      setError("Your password must be at least 6 characters.");
      return;
    }
    if (password !== confirmation) {
      setError("The passwords do not match.");
      return;
    }

    setPending(true);
    try {
      const { error: updateError } = await createClient().auth.updateUser({
        password,
      });

      if (updateError) {
        setError(updateError.message);
        return;
      }

      form.reset();
      setUpdated(true);
    } catch (caughtError) {
      setError(
        caughtError instanceof Error
          ? caughtError.message
          : "Unable to update your password. Please try again."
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
            <p className="text-sm text-slate-500">Secure account recovery</p>
          </div>
        </div>

        {status.kind === "checking" ? (
          <p role="status" className="text-sm text-slate-500">
            Validating your reset link...
          </p>
        ) : status.kind === "missing-session" ? (
          <>
            <h2 className="text-2xl font-bold">Reset link unavailable</h2>
            <p role="alert" className="mt-3 text-sm leading-6 text-slate-600">
              This reset link is invalid, expired, or already used. Request a
              new one to continue.
            </p>
            <Link
              href="/forgot-password"
              className="mt-6 inline-flex rounded-lg bg-indigo-600 px-4 py-3 text-sm font-semibold text-white hover:bg-indigo-700"
            >
              Request a new reset link
            </Link>
          </>
        ) : status.kind === "error" ? (
          <>
            <h2 className="text-2xl font-bold">Unable to validate link</h2>
            <p role="alert" className="mt-3 text-sm leading-6 text-rose-700">
              {status.message}
            </p>
            <Link
              href="/forgot-password"
              className="mt-6 inline-flex font-semibold text-indigo-600 hover:text-indigo-700"
            >
              Request another reset link
            </Link>
          </>
        ) : updated ? (
          <>
            <h2 className="text-2xl font-bold">Password updated</h2>
            <p role="status" className="mt-3 text-sm leading-6 text-slate-600">
              Your password has been updated. You can continue to your
              dashboard.
            </p>
            <Link
              href="/"
              className="mt-6 inline-flex rounded-lg bg-indigo-600 px-4 py-3 text-sm font-semibold text-white hover:bg-indigo-700"
            >
              Continue to JobTrack
            </Link>
          </>
        ) : (
          <>
            <h2 className="text-2xl font-bold">Choose a new password</h2>
            <p className="mt-2 text-sm leading-6 text-slate-500">
              Enter and confirm a new password for your account.
            </p>

            <form onSubmit={updatePassword} className="mt-6 space-y-4">
              <div>
                <label
                  htmlFor="new-password"
                  className="mb-1 block text-sm font-medium text-slate-700"
                >
                  New password
                </label>
                <input
                  id="new-password"
                  name="password"
                  type="password"
                  autoComplete="new-password"
                  minLength={6}
                  required
                  className="w-full rounded-lg border border-slate-300 px-3 py-2.5 outline-none focus:border-indigo-500"
                />
              </div>

              <div>
                <label
                  htmlFor="confirm-password"
                  className="mb-1 block text-sm font-medium text-slate-700"
                >
                  Confirm new password
                </label>
                <input
                  id="confirm-password"
                  name="confirmPassword"
                  type="password"
                  autoComplete="new-password"
                  minLength={6}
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

              <button
                type="submit"
                disabled={pending}
                className="w-full rounded-lg bg-indigo-600 px-4 py-3 text-sm font-semibold text-white hover:bg-indigo-700 disabled:opacity-60"
              >
                {pending ? "Updating..." : "Update password"}
              </button>
            </form>
          </>
        )}
      </section>
    </main>
  );
}
