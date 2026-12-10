"use server";

import { updateTag } from "next/cache";
import { requireAdmin } from "@/lib/auth";
import { isPromptPayId } from "@/lib/payments/promptpay";
import { createClient } from "@/lib/supabase/server";

export async function savePromptPay(id: string, name: string): Promise<{ ok: true } | { ok: false; error: string }> {
  try {
    await requireAdmin();
  } catch {
    return { ok: false, error: "ไม่มีสิทธิ์" };
  }
  const digits = id.replace(/\D/g, "");
  if (!isPromptPayId(digits)) return { ok: false, error: "เลขพร้อมเพย์ต้องเป็นเบอร์มือถือ 10 หลัก หรือเลขบัตร/เลขผู้เสียภาษี 13 หลัก" };
  const accountName = name.trim();
  if (accountName.length < 2 || accountName.length > 100) return { ok: false, error: "กรอกชื่อบัญชีตามที่ธนาคารแสดง" };

  const supabase = await createClient();
  const { data, error } = await supabase
    .from("store_settings")
    .update({ promptpay_id: digits, promptpay_name: accountName, updated_at: new Date().toISOString() })
    .eq("id", true)
    .select("id");
  if (error?.code === "42703" || error?.code === "PGRST204") return { ok: false, error: "ยังไม่ได้รัน SQL พร้อมเพย์" };
  if (error || !data?.length) return { ok: false, error: "บันทึกไม่สำเร็จ" };

  updateTag("store-settings");
  return { ok: true };
}
