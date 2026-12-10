import { isSupabaseConfigured } from "@/lib/supabase/env";
import { createClient } from "@/lib/supabase/server";

export type PaymentSettings = { promptpayId: string | null; promptpayName: string | null };

/**
 * Where customers transfer to. Read with the visitor's session: the database
 * shows the PromptPay number to signed-in users only (it is on their QR).
 */
export async function getPaymentSettings(): Promise<PaymentSettings> {
  if (!isSupabaseConfigured) return { promptpayId: null, promptpayName: null };
  const supabase = await createClient();
  const { data } = await supabase
    .from("store_settings")
    .select("promptpay_id, promptpay_name")
    .maybeSingle<{ promptpay_id: string | null; promptpay_name: string | null }>();
  return { promptpayId: data?.promptpay_id ?? null, promptpayName: data?.promptpay_name ?? null };
}
