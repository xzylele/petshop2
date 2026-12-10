"use server";

import { refresh } from "next/cache";
import { z } from "zod";
import { getCurrentUser } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { discountSchema } from "@/lib/validations/discount";

type Result = { ok: true } | { ok: false; error: string };
const id = z.guid();
const satang = (baht: number) => Math.round(baht * 100);
// Dates are typed as Thai calendar days: start of the first day, end of the last
const startOf = (d: string) => `${d}T00:00:00+07:00`;
const endOf = (d: string) => `${d}T23:59:59+07:00`;

export async function createDiscount(input: unknown): Promise<Result> {
  const user = await getCurrentUser();
  if (!user?.shop) return { ok: false, error: "ต้องมีร้านก่อน" };

  const parsed = discountSchema.safeParse(input);
  if (!parsed.success) return { ok: false, error: parsed.error.issues[0].message };
  const d = parsed.data;

  const supabase = await createClient();
  const { error } = await supabase.from("discount_codes").insert({
    shop_id: user.shop.id,
    code: d.code,
    kind: d.kind,
    value: d.kind === "percent" ? d.value : satang(d.value),
    min_subtotal_satang: d.min ? satang(d.min) : 0,
    max_discount_satang: d.kind === "percent" && d.max ? satang(d.max) : null,
    usage_limit: d.limit ?? null,
    once_per_customer: d.once,
    starts_at: d.starts ? startOf(d.starts) : null,
    ends_at: d.ends ? endOf(d.ends) : null,
  });
  if (error) {
    if (error.code === "23505") return { ok: false, error: `ร้านมีโค้ด ${d.code} อยู่แล้ว` };
    if (error.message.includes("too many")) return { ok: false, error: "สร้างโค้ดได้สูงสุด 100 โค้ดต่อร้าน" };
    return { ok: false, error: "สร้างโค้ดไม่สำเร็จ" };
  }
  refresh();
  return { ok: true };
}

/** Pause or resume a code. RLS keeps it to the seller's own codes. */
export async function setDiscountActive(codeId: string, active: boolean): Promise<Result> {
  if (!id.safeParse(codeId).success) return { ok: false, error: "รหัสไม่ถูกต้อง" };
  const supabase = await createClient();
  const { error, count } = await supabase
    .from("discount_codes")
    .update({ is_active: active }, { count: "exact" })
    .eq("id", codeId);
  if (error || !count) return { ok: false, error: "บันทึกไม่สำเร็จ" };
  refresh();
  return { ok: true };
}

/** Orders that used it keep the code text and the amount taken off. */
export async function deleteDiscount(codeId: string): Promise<Result> {
  if (!id.safeParse(codeId).success) return { ok: false, error: "รหัสไม่ถูกต้อง" };
  const supabase = await createClient();
  const { error, count } = await supabase.from("discount_codes").delete({ count: "exact" }).eq("id", codeId);
  if (error || !count) return { ok: false, error: "ลบไม่สำเร็จ" };
  refresh();
  return { ok: true };
}
