"use server";

import { requireAdmin } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";

/** Records that the platform transferred these completed orders' money to the shop. */
export async function markPaidOut(orderIds: string[], reference: string): Promise<{ ok: true; count: number } | { ok: false; error: string }> {
  try {
    await requireAdmin();
  } catch {
    return { ok: false, error: "ไม่มีสิทธิ์" };
  }
  const ids = orderIds.filter((id) => /^[0-9a-f-]{36}$/i.test(id));
  if (!ids.length) return { ok: false, error: "ไม่มีคำสั่งซื้อให้บันทึก" };
  const ref = reference.trim();
  if (ref.length < 3 || ref.length > 100) return { ok: false, error: "กรอกเลขอ้างอิงการโอน" };

  const supabase = await createClient();
  const { data, error } = await supabase.rpc("mark_paid_out", { p_order_ids: ids, p_ref: ref });
  if (error) return { ok: false, error: "บันทึกไม่สำเร็จ ลองใหม่อีกครั้ง" };
  return { ok: true, count: Number(data ?? 0) };
}
