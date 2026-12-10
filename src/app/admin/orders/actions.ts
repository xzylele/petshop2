"use server";

import { updateTag } from "next/cache";
import { requireShopStaff } from "@/lib/auth";
import type { OrderStatus } from "@/lib/orders";
import { createClient } from "@/lib/supabase/server";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const TARGETS: OrderStatus[] = ["cancelled", "shipped", "completed", "refunded"];

function explain(message: string) {
  if (message.includes("tracking number required")) return "กรอกเลขพัสดุก่อน";
  if (message.includes("tracking number too long")) return "เลขพัสดุยาวเกินไป";
  if (message.includes("nothing to ship")) return "คำสั่งซื้อนี้ไม่มีสินค้าที่ต้องจัดส่ง";
  if (message.includes("cannot change order")) return "สถานะเปลี่ยนไปแล้ว รีเฟรชหน้านี้แล้วลองใหม่";
  if (message.includes("admin only")) return "ยกเลิกหรือคืนเงินได้เฉพาะแอดมิน";
  if (message.includes("already paid out")) return "โอนเงินให้ร้านไปแล้ว คืนเงินจากหน้านี้ไม่ได้";
  if (message.includes("order not found")) return "ไม่พบคำสั่งซื้อนี้";
  return "บันทึกไม่สำเร็จ ลองใหม่อีกครั้ง";
}

/** Moves an order to its next status. The database decides which moves are allowed. */
export async function updateOrderStatus(
  orderId: string,
  status: OrderStatus,
  tracking?: string,
): Promise<{ ok: true } | { ok: false; error: string }> {
  let isAdmin: boolean;
  try {
    isAdmin = (await requireShopStaff()).isAdmin;
  } catch {
    return { ok: false, error: "ไม่มีสิทธิ์จัดการคำสั่งซื้อ" };
  }
  // The platform holds the money, so only admins cancel or refund 
  if ((status === "cancelled" || status === "refunded") && !isAdmin) {
    return { ok: false, error: "ยกเลิกหรือคืนเงินได้เฉพาะแอดมิน ติดต่อแอดมินแพลตฟอร์ม" };
  }
  if (!UUID.test(orderId) || !TARGETS.includes(status)) return { ok: false, error: "ข้อมูลไม่ถูกต้อง" };

  const supabase = await createClient();

  const { error } = await supabase.rpc("update_order_status", {
    p_order_id: orderId,
    p_status: status,
    p_tracking: tracking?.trim() || null,
  });
  if (error?.code === "PGRST202") return { ok: false, error: "ยังไม่ได้รัน SQL ล่าสุด (marketplace)" };
  if (error) return { ok: false, error: explain(error.message) };

  // Cancel and refund put stock back on the shelf
  if (status === "cancelled" || status === "refunded") updateTag("products");
  return { ok: true };
}
