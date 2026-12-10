import type { Metadata } from "next";
import { Suspense } from "react";
import { CheckoutForm } from "@/components/shop/checkout-form";
import { getCurrentUser } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import type { SavedAddress } from "@/lib/validations/account";

export const metadata: Metadata = { title: "ชำระเงิน" };

// Reads the signed-in profile and saved address book to pre-fill checkout
async function Checkout() {
  const user = await getCurrentUser();
  let defaultName = "";
  let defaultPhone = "";
  let savedAddresses: SavedAddress[] = [];

  if (user) {
    const supabase = await createClient();
    const [{ data: profile }, { data: addresses }] = await Promise.all([
      supabase
        .from("profiles")
        .select("full_name, phone")
        .eq("id", user.id)
        .maybeSingle<{ full_name: string | null; phone: string | null }>(),
      supabase
        .from("addresses")
        .select("id, recipient_name, phone, line1, subdistrict, district, province, postal_code, is_default, created_at")
        .eq("user_id", user.id)
        .order("is_default", { ascending: false })
        .order("created_at", { ascending: false })
        .overrideTypes<SavedAddress[], { merge: false }>(),
    ]);
    defaultName = profile?.full_name ?? "";
    defaultPhone = profile?.phone ?? "";
    savedAddresses = addresses ?? [];
  }

  return (
    <CheckoutForm
      defaultName={defaultName}
      defaultPhone={defaultPhone}
      savedAddresses={savedAddresses}
    />
  );
}

// Sign-in is enforced by proxy.ts (/checkout is a protected prefix)
export default function CheckoutPage() {
  return (
    <>
      <h1 className="mb-8 text-4xl font-bold">ชำระเงิน</h1>
      <Suspense fallback={<p className="text-muted-foreground">กำลังโหลด…</p>}>
        <Checkout />
      </Suspense>
    </>
  );
}
