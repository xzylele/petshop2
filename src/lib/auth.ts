import "server-only";
import { cache } from "react";
import { isSupabaseConfigured } from "@/lib/supabase/env";
import { createClient } from "@/lib/supabase/server";

export type ShopStatus = "pending" | "approved" | "rejected" | "suspended";
export type LicenseStatus = "none" | "pending" | "approved" | "rejected";

export type MyShop = {
  id: string;
  name: string;
  slug: string;
  status: ShopStatus;
  review_note: string | null;
  pet_license_status: LicenseStatus;
  /** Seller agreement version accepted; missing before the agreement SQL is run */
  agreement_version?: string | null;
};

export type CurrentUser = {
  id: string;
  email: string | null;
  fullName: string | null;
  isAdmin: boolean;
  shop: MyShop | null;
};

/** The signed-in user, whether profiles.role is 'admin', and the shop they own. null when signed out. */
// cache(): layouts and pages in one request share the lookup
export const getCurrentUser = cache(async (): Promise<CurrentUser | null> => {
  if (!isSupabaseConfigured) return null;
  const supabase = await createClient();
  const { data } = await supabase.auth.getClaims();
  const sub = data?.claims?.sub;
  if (!sub) return null;

  const [{ data: profile }, { data: shop, error: shopError }] = await Promise.all([
    supabase
      .from("profiles")
      .select("role, full_name")
      .eq("id", sub)
      .maybeSingle<{ role: string; full_name: string | null }>(),
    // Every column of your own shop; others only see its public ones
    supabase.rpc("my_shop").maybeSingle<MyShop>(),
  ]);

  return {
    id: sub,
    email: typeof data.claims.email === "string" ? data.claims.email : null,
    fullName: profile?.full_name ?? null,
    isAdmin: profile?.role === "admin",
    // shopError: the marketplace SQL hasn't been run yet
    shop: shopError ? null : shop,
  };
});

/**
 * For Server Actions. The database's RLS policies are the real guard;
 * this gives a clear error before any write is attempted.
 */
export async function requireAdmin() {
  const user = await getCurrentUser();
  if (!user?.isAdmin) throw new Error("FORBIDDEN");
  return user;
}

/** Admins, or sellers with a shop. RLS limits sellers to their own shop. */
export async function requireShopStaff() {
  const user = await getCurrentUser();
  if (!user || (!user.isAdmin && !user.shop)) throw new Error("FORBIDDEN");
  return user;
}
