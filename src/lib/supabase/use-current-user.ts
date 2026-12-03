"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import type { User } from "@supabase/supabase-js";
import { createClient } from "./client";
import { hasSupabasePublicConfig } from "./config";

export type CurrentUserState =
  | { status: "loading" }
  | { status: "ready"; user: User }
  | { status: "missing-config" }
  | { status: "error"; message: string };

function getErrorMessage(error: unknown) {
  return error instanceof Error
    ? error.message
    : "Unable to verify your sign-in. Please try again.";
}

export function useCurrentUser() {
  const router = useRouter();
  const [state, setState] = useState<CurrentUserState>(() =>
    hasSupabasePublicConfig()
      ? { status: "loading" }
      : { status: "missing-config" }
  );

  useEffect(() => {
    if (!hasSupabasePublicConfig()) {
      return;
    }

    let active = true;

    void createClient()
      .auth.getUser()
      .then(({ data, error }) => {
        if (!active) {
          return;
        }

        if (error) {
          setState({ status: "error", message: error.message });
          return;
        }

        if (!data.user) {
          router.replace("/login");
          return;
        }

        setState({ status: "ready", user: data.user });
      })
      .catch((error: unknown) => {
        if (active) {
          setState({ status: "error", message: getErrorMessage(error) });
        }
      });

    return () => {
      active = false;
    };
  }, [router]);

  return state;
}
