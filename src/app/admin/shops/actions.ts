"use server";

import { updateTag } from "next/cache";
import { requireAdmin } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";

type Result = { ok: true } | { ok: false; error: string };

const ACTIONS = {
  approve: { status: "approved" },
  reject: { status: "rejected" },
  suspend: { status: "suspended" },
  "license-approve": { pet_license_status: "approved" },
  "license-reject": { pet_license_status: "rejected" },
} as const;
export type ShopReviewAction = keyof typeof ACTIONS;

/** Admin decisions on a shop. Reject and suspend need a reason the seller will see. */
export async function reviewShop(shopId: string, action: ShopReviewAction, note: string): Promise<Result> {
  try {
    await requireAdmin();
  } catch {
    return { ok: false, error: "ไม่มีสิทธิ์" };
  }
  if (!/^[0-9a-f-]{36}$/i.test(shopId) || !(action in ACTIONS)) return { ok: false, error: "ข้อมูลไม่ถูกต้อง" };

  const reason = note.trim().slice(0, 1000);
  const needsReason = action === "reject" || action === "suspend" || action === "license-reject";
  if (needsReason && reason.length < 3) return { ok: false, error: "กรอกเหตุผลให้ร้านทราบ" };

  const change: Record<string, string | null> = { ...ACTIONS[action] };
  if (action.startsWith("license")) change.pet_license_note = needsReason ? reason : null;
  else change.review_note = needsReason ? reason : null;

  const supabase = await createClient();
  // count, not a returned row: shops' internal columns can't be read back directly
  const { count, error } = await supabase.from("shops").update(change, { count: "exact" }).eq("id", shopId);
  if (error || !count) return { ok: false, error: "บันทึกไม่สำเร็จ" };

  // Approval, suspension and licenses change which products are listed
  updateTag("products");
  return { ok: true };
}
