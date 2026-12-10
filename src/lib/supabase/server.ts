import { createServerClient } from "@supabase/ssr";
import { createClient as createPlainClient } from "@supabase/supabase-js";
import { io } from "next/cache";
import { cookies } from "next/headers";
import { supabaseKey, supabaseUrl } from "./env";

/**
 * Per-request client that acts as the signed-in user (reads auth cookies).
 * Use in Server Components, Server Actions and Route Handlers.
 * Under Cache Components, render the component that calls it inside <Suspense>.
 */
export async function createClient() {
  const cookieStore = await cookies();
  // With partial prefetching, cookies() can resolve during runtime prerender.
  // supabase-js then reads Date.now() to check the session expiry, which
  // Next.js rejects there. io() keeps the signed-in work out of prerenders.
  await io();

  return createServerClient(supabaseUrl, supabaseKey, {
    cookies: {
      getAll() {
        return cookieStore.getAll();
      },
      setAll(cookiesToSet) {
        try {
          cookiesToSet.forEach(({ name, value, options }) =>
            cookieStore.set(name, value, options),
          );
        } catch {
          // Called from a Server Component, which cannot set cookies.
          // proxy.ts refreshes the session, so this is safe to ignore.
        }
      },
    },
  });
}

/**
 * Anonymous client without cookies, for public data (catalog) inside "use cache".
 * RLS still applies: it only sees rows the public may read.
 */
export function createPublicClient() {
  return createPlainClient(supabaseUrl, supabaseKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
}
