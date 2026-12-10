import { cacheLife, cacheTag } from "next/cache";
import { isSupabaseConfigured } from "@/lib/supabase/env";
import { createPublicClient } from "@/lib/supabase/server";

export type PaymentSettings = { promptpayId: string | null; promptpayName: string | null };

/** Where customers transfer to. Public: it is printed on the QR page anyway. */
export async function getPaymentSettings(): Promise<PaymentSettings> {
  "use cache";
  cacheTag("store-settings");
  cacheLife("minutes");

  if (!isSupabaseConfigured) return { promptpayId: null, promptpayName: null };
  const { data } = await createPublicClient()
    .from("store_settings")
    .select("promptpay_id, promptpay_name")
    .maybeSingle<{ promptpay_id: string | null; promptpay_name: string | null }>();
  return { promptpayId: data?.promptpay_id ?? null, promptpayName: data?.promptpay_name ?? null };
}
