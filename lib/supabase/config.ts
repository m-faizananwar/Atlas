export const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
export const supabasePublishableKey =
  process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ||
  process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

/**
 * Which auth store the app uses.
 *
 * This used to be inferred purely from whether the NEXT_PUBLIC_SUPABASE_* vars
 * were present. Those variables are inlined at BUILD time, not read at runtime,
 * so a build produced without them bakes `isSupabaseConfigured() === false`
 * into the server bundle permanently — and the app silently falls back to the
 * local SQLite store even when .env.local is fully configured at run time.
 *
 * That silent fallback is why accounts appeared to vanish: a user would create
 * an account against one store and sign in against the other, depending only on
 * which environment happened to be present when each build was compiled. Same
 * email, different database, "wrong password".
 *
 * ATLAS_AUTH_PROVIDER is a server-only runtime variable — not inlined — and
 * makes the choice explicit. Set it to `supabase` and a build that is missing
 * its client keys fails loudly instead of quietly downgrading to local; set it
 * to `local` to commit to SQLite regardless. Left unset, behaviour is
 * unchanged: inferred from the presence of the public keys.
 */
function authProviderOverride(): "supabase" | "local" | null {
  const value = process.env.ATLAS_AUTH_PROVIDER?.trim().toLowerCase();
  return value === "supabase" || value === "local" ? value : null;
}

export function isSupabaseConfigured() {
  const override = authProviderOverride();
  if (override === "local") return false;
  if (override === "supabase") {
    if (!(supabaseUrl && supabasePublishableKey)) {
      // Explicitly asked for Supabase but the client keys were not compiled in.
      // Fail loudly rather than silently serving the wrong store.
      throw new Error(
        "ATLAS_AUTH_PROVIDER=supabase but NEXT_PUBLIC_SUPABASE_URL / _ANON_KEY were not present at build time. " +
          "Rebuild with those variables set, or unset ATLAS_AUTH_PROVIDER.",
      );
    }
    return true;
  }
  return Boolean(supabaseUrl && supabasePublishableKey);
}

export function requireSupabaseConfig() {
  if (!supabaseUrl || !supabasePublishableKey) {
    throw new Error(
      "Supabase Auth is not configured. Set NEXT_PUBLIC_SUPABASE_URL and NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY.",
    );
  }
  return { url: supabaseUrl, key: supabasePublishableKey };
}
