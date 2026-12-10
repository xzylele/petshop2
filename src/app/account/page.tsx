import type { Metadata } from "next";
import { Suspense } from "react";
import { AddressBook } from "@/components/account/address-book";
import { ProfileForm } from "@/components/account/profile-form";
import { getCurrentUser } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import type { SavedAddress } from "@/lib/validations/account";

export const metadata: Metadata = { title: "โปรไฟล์และที่อยู่" };

async function AccountContent() {
  const user = await getCurrentUser();
  if (!user) return null;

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

  const defaultName = profile?.full_name ?? "";
  const defaultPhone = profile?.phone ?? "";

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <h1 className="text-4xl font-bold">โปรไฟล์และที่อยู่</h1>
      <ProfileForm email={user.email} defaultName={defaultName} defaultPhone={defaultPhone} />
      <AddressBook
        addresses={addresses ?? []}
        defaultName={defaultName}
        defaultPhone={defaultPhone}
      />
    </div>
  );
}

// Sign-in is enforced by proxy.ts (/account is a protected prefix)
export default function AccountPage() {
  return (
    <Suspense fallback={<p className="text-muted-foreground">กำลังโหลดข้อมูลบัญชี…</p>}>
      <AccountContent />
    </Suspense>
  );
}
