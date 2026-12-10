"use server";

import { refresh, updateTag } from "next/cache";
import { getCurrentUser } from "@/lib/auth";
import { SHOP_DOCUMENTS_BUCKET } from "@/lib/images";
import { createClient } from "@/lib/supabase/server";
import { toSatang } from "@/lib/validations/product";
import { SELLER_AGREEMENT_VERSION } from "@/lib/legal";
import { payoutSchema, shopSchema } from "@/lib/validations/shop";

type Result = { ok: true } | { ok: false; error: string };

/** Accepts the current seller agreement. The database stamps the time. */
export async function acceptSellerAgreement(): Promise<Result> {
  const shopId = await myShopId();
  if (!shopId) return { ok: false, error: "ไม่พบร้านของคุณ" };

  const supabase = await createClient();
  const { error } = await supabase.from("shops").update({ agreement_version: SELLER_AGREEMENT_VERSION }).eq("id", shopId);
  if (error) {
    if (error.code === "PGRST204" || error.code === "42703") return { ok: false, error: "ระบบยังไม่พร้อม (ยังไม่ได้รัน SQL ล่าสุด)" };
    return { ok: false, error: "บันทึกไม่สำเร็จ ลองใหม่อีกครั้ง" };
  }
  refresh();
  return { ok: true };
}

async function myShopId(): Promise<string | null> {
  const user = await getCurrentUser();
  return user?.shop?.id ?? null;
}

/** Shop details. Status and license review stay with admins (enforced in the database). */
export async function updateShop(input: unknown): Promise<Result> {
  const shopId = await myShopId();
  if (!shopId) return { ok: false, error: "ไม่พบร้านของคุณ" };

  const parsed = shopSchema.safeParse(input);
  if (!parsed.success) return { ok: false, error: parsed.error.issues[0].message };
  const s = parsed.data;

  const supabase = await createClient();
  const { error } = await supabase
    .from("shops")
    .update({
      name: s.name,
      phone: s.phone,
      province: s.province,
      description: s.description || null,
      shipping_fee_satang: toSatang(s.shipping_fee),
    })
    .eq("id", shopId);
  if (error) return { ok: false, error: "บันทึกไม่สำเร็จ ลองใหม่อีกครั้ง" };

  // Shop names and fees appear on cached product pages
  updateTag("products");
  return { ok: true };
}

export async function savePayoutAccount(input: unknown): Promise<Result> {
  const shopId = await myShopId();
  if (!shopId) return { ok: false, error: "ไม่พบร้านของคุณ" };

  const parsed = payoutSchema.safeParse(input);
  if (!parsed.success) return { ok: false, error: parsed.error.issues[0].message };

  const supabase = await createClient();
  const { error } = await supabase.from("shop_payout_accounts").upsert({ shop_id: shopId, ...parsed.data });
  if (error) return { ok: false, error: "บันทึกบัญชีไม่สำเร็จ ลองใหม่อีกครั้ง" };
  return { ok: true };
}

/** Records an uploaded license file. The database puts it back in review. */
export async function saveLicense(licenseNumber: string, path: string): Promise<Result> {
  const shopId = await myShopId();
  if (!shopId) return { ok: false, error: "ไม่พบร้านของคุณ" };

  const number = licenseNumber.trim();
  if (number.length < 3 || number.length > 100) return { ok: false, error: "กรอกเลขที่ใบอนุญาต" };
  if (!path.startsWith(`${shopId}/`)) return { ok: false, error: "ไฟล์ไม่ถูกต้อง" };

  const supabase = await createClient();
  const { data: before } = await supabase.from("shops").select("pet_license_path").eq("id", shopId).single();
  const { error } = await supabase
    .from("shops")
    .update({ pet_license_number: number, pet_license_path: path })
    .eq("id", shopId);
  if (error) {
    await supabase.storage.from(SHOP_DOCUMENTS_BUCKET).remove([path]);
    return { ok: false, error: "ส่งใบอนุญาตไม่สำเร็จ ลองใหม่อีกครั้ง" };
  }

  if (before?.pet_license_path && before.pet_license_path !== path) {
    await supabase.storage.from(SHOP_DOCUMENTS_BUCKET).remove([before.pet_license_path]);
  }
  updateTag("products");
  return { ok: true };
}

/** After a rejection: fixed the details, send the application again. */
export async function resubmitShop(): Promise<Result> {
  const shopId = await myShopId();
  if (!shopId) return { ok: false, error: "ไม่พบร้านของคุณ" };
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("shops")
    .update({ status: "pending" })
    .eq("id", shopId)
    .select("status")
    .single();
  if (error || data?.status !== "pending") return { ok: false, error: "ส่งตรวจอีกครั้งไม่สำเร็จ" };
  return { ok: true };
}
