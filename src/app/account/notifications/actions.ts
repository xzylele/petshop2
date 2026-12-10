"use server";

import { refresh } from "next/cache";
import { z } from "zod";
import { getCurrentUser } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";

type Result = { ok: true } | { ok: false; error: string };
const productId = z.guid();

/** Wait for a sold-out product. The database checks it's listed and caps alerts at 50. */
export async function subscribeStockAlert(id: string): Promise<Result> {
  if (!productId.safeParse(id).success) return { ok: false, error: "สินค้าไม่ถูกต้อง" };
  if (!(await getCurrentUser())) return { ok: false, error: "กรุณาเข้าสู่ระบบก่อน" };

  const supabase = await createClient();
  const { error } = await supabase.rpc("subscribe_stock_alert", { p_product_id: id });
  if (error) {
    if (error.message.includes("too many")) return { ok: false, error: "รอแจ้งเตือนได้สูงสุด 50 รายการ ยกเลิกบางรายการก่อน" };
    if (error.code === "PGRST202") return { ok: false, error: "ระบบแจ้งเตือนยังไม่พร้อม (ยังไม่ได้รัน SQL ล่าสุด)" };
    return { ok: false, error: "ตั้งแจ้งเตือนไม่สำเร็จ ลองใหม่อีกครั้ง" };
  }
  refresh();
  return { ok: true };
}

export async function cancelStockAlert(id: string): Promise<Result> {
  if (!productId.safeParse(id).success) return { ok: false, error: "สินค้าไม่ถูกต้อง" };
  const supabase = await createClient();
  const { error } = await supabase.from("stock_alerts").delete().eq("product_id", id);
  if (error) return { ok: false, error: "ยกเลิกไม่สำเร็จ ลองใหม่อีกครั้ง" };
  refresh();
  return { ok: true };
}

/** Marks every notification read (opening the list clears the bell). */
export async function markAllNotificationsRead(): Promise<Result> {
  const supabase = await createClient();
  const { error } = await supabase.rpc("mark_notifications_read", {});
  if (error) return { ok: false, error: "บันทึกไม่สำเร็จ" };
  refresh();
  return { ok: true };
}
