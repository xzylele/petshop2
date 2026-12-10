"use server";

import { requireAdmin } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";

type Result = { ok: true } | { ok: false; error: string };
const UUID = /^[0-9a-f-]{36}$/i;

async function adminOrError() {
  try {
    await requireAdmin();
    return null;
  } catch {
    return "ไม่มีสิทธิ์";
  }
}

/** The money is in the PromptPay account: every order in the checkout becomes paid. */
export async function confirmPayment(checkoutId: string, reference: string): Promise<Result> {
  const denied = await adminOrError();
  if (denied) return { ok: false, error: denied };
  if (!UUID.test(checkoutId)) return { ok: false, error: "ข้อมูลไม่ถูกต้อง" };

  const supabase = await createClient();
  const ref = reference.trim().slice(0, 100) || "slip";
  const { data, error } = await supabase.rpc("confirm_checkout_payment", { p_checkout_id: checkoutId, p_payment_ref: ref });
  if (error) return { ok: false, error: "ยืนยันไม่สำเร็จ ลองใหม่อีกครั้ง" };
  if (!data) return { ok: false, error: "คำสั่งซื้อนี้ไม่ได้รอชำระแล้ว (อาจถูกยกเลิกหรือยืนยันไปแล้ว)" };
  return { ok: true };
}

/** Wrong slip: the customer sees the reason and can send another. */
export async function rejectSlip(checkoutId: string, note: string): Promise<Result> {
  const denied = await adminOrError();
  if (denied) return { ok: false, error: denied };
  if (!UUID.test(checkoutId)) return { ok: false, error: "ข้อมูลไม่ถูกต้อง" };
  if (note.trim().length < 3) return { ok: false, error: "กรอกเหตุผลให้ลูกค้าทราบ" };

  const supabase = await createClient();
  const { error } = await supabase.rpc("reject_payment_slip", { p_checkout_id: checkoutId, p_note: note.trim().slice(0, 500) });
  if (error) return { ok: false, error: "บันทึกไม่สำเร็จ (สลิปอาจถูกจัดการไปแล้ว)" };
  return { ok: true };
}
