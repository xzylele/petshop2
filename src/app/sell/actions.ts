"use server";

import { redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { SELLER_AGREEMENT_VERSION } from "@/lib/legal";
import { shopApplySchema } from "@/lib/validations/shop";
import { toSatang } from "@/lib/validations/product";

/** Applies for a shop. It starts as "pending" until an admin approves it (the database enforces this). */
export async function createShop(input: unknown): Promise<{ ok: false; error: string }> {
  const user = await getCurrentUser();
  if (!user) return { ok: false, error: "กรุณาเข้าสู่ระบบก่อน" };
  if (user.shop) redirect("/seller");

  const parsed = shopApplySchema.safeParse(input);
  if (!parsed.success) return { ok: false, error: parsed.error.issues[0].message };
  const s = parsed.data;

  const supabase = await createClient();
  const { error } = await supabase.from("shops").insert({
    owner_id: user.id,
    name: s.name,
    slug: s.slug,
    phone: s.phone,
    province: s.province,
    description: s.description || null,
    shipping_fee_satang: toSatang(s.shipping_fee),
    // The database stamps when it was accepted
    agreement_version: SELLER_AGREEMENT_VERSION,
  });

  if (error) {
    if (error.code === "23505" && error.message.includes("slug")) return { ok: false, error: "ชื่อลิงก์ร้านนี้มีคนใช้แล้ว ลองชื่ออื่น" };
    if (error.code === "23505") redirect("/seller");
    if (error.code === "PGRST205" || error.code === "PGRST204" || error.code === "42703") return { ok: false, error: "ระบบเปิดร้านยังไม่พร้อม (ยังไม่ได้รัน SQL ล่าสุด)" };
    return { ok: false, error: "สมัครเปิดร้านไม่สำเร็จ ลองใหม่อีกครั้ง" };
  }

  redirect("/seller/settings?welcome=1");
}
