function isConfiguredValue(value: string | undefined) {
  return Boolean(
    value &&
      !/(your-project-ref|your-supabase-publishable-key|YOUR_ACTUAL_PUBLISHABLE_KEY|PASTE_YOUR_PUBLISHABLE_KEY_HERE)/i.test(
        value
      )
  );
}

export function hasSupabasePublicConfig() {
  return (
    isConfiguredValue(process.env.NEXT_PUBLIC_SUPABASE_URL) &&
    isConfiguredValue(process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY)
  );
}

export function getSupabasePublicConfig() {
  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const supabasePublishableKey =
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;

  if (
    !supabaseUrl ||
    !supabasePublishableKey ||
    !isConfiguredValue(supabaseUrl) ||
    !isConfiguredValue(supabasePublishableKey)
  ) {
    throw new Error(
      "Supabase is not configured. Set NEXT_PUBLIC_SUPABASE_URL and NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY."
    );
  }

  return { supabaseUrl, supabasePublishableKey };
}
