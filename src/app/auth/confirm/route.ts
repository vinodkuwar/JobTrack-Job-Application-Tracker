import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";

export async function GET(request: NextRequest) {
  const { searchParams, origin } = new URL(request.url);
  const tokenHash = searchParams.get("token_hash");
  const type = searchParams.get("type");
  const code = searchParams.get("code");
  const resetUrl = new URL("/reset-password", origin);
  const invalidUrl = new URL("/reset-password?error=invalid-link", origin);
  const supabase = await createClient();

  if (tokenHash && type === "recovery") {
    const { error } = await supabase.auth.verifyOtp({
      token_hash: tokenHash,
      type: "recovery",
    });

    return NextResponse.redirect(error ? invalidUrl : resetUrl);
  }

  if (code) {
    const { error } = await supabase.auth.exchangeCodeForSession(code);

    return NextResponse.redirect(error ? invalidUrl : resetUrl);
  }

  return NextResponse.redirect(invalidUrl);
}
