"use server";

import { updateTag } from "next/cache";
import { getCurrentUser } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { reviewSchema } from "@/lib/validations/review";

export type ReviewActionResult = { ok: true } | { ok: false; error: string };

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export async function saveReview(input: unknown): Promise<ReviewActionResult> {
  const user = await getCurrentUser();
  if (!user) return { ok: false, error: "กรุณาเข้าสู่ระบบก่อนเขียนรีวิว" };

  const parsed = reviewSchema.safeParse(input);
  if (!parsed.success) return { ok: false, error: parsed.error.issues[0].message };
  const { productId, rating, body } = parsed.data;

  const supabase = await createClient();

  // Verified-buyer check in app code too, so it holds even before the extra RLS migration is applied
  const { data: completed } = await supabase
    .from("order_items")
    .select("id, orders!inner(status, user_id)")
    .eq("product_id", productId)
    .eq("orders.user_id", user.id)
    .eq("orders.status", "completed")
    .limit(1);

  if (!completed?.length) {
    return { ok: false, error: "รีวิวได้เฉพาะสินค้าที่คุณสั่งซื้อและได้รับเรียบร้อยแล้ว" };
  }

  const { error } = await supabase
    .from("reviews")
    .upsert(
      {
        product_id: productId,
        user_id: user.id,
        rating,
        body: body || null,
      },
      { onConflict: "product_id,user_id" },
    )
    .select("id")
    .single();

  if (error) {
    if (error.code === "42501") {
      return { ok: false, error: "รีวิวได้เฉพาะสินค้าที่คุณสั่งซื้อและได้รับเรียบร้อยแล้ว" };
    }
    return { ok: false, error: "บันทึกรีวิวไม่สำเร็จ กรุณาลองใหม่" };
  }

  updateTag(`reviews:${productId}`);
  updateTag("products");
  return { ok: true };
}

export async function deleteReview(reviewId: string, productId: string): Promise<ReviewActionResult> {
  const user = await getCurrentUser();
  if (!user) return { ok: false, error: "กรุณาเข้าสู่ระบบ" };
  if (!UUID.test(reviewId) || !UUID.test(productId)) {
    return { ok: false, error: "รหัสรีวิวไม่ถูกต้อง" };
  }

  const supabase = await createClient();
  const { data, error } = await supabase
    .from("reviews")
    .delete()
    .eq("id", reviewId)
    .eq("product_id", productId)
    .select("id");

  if (error || !data?.length) {
    return { ok: false, error: "ลบรีวิวไม่สำเร็จ" };
  }

  updateTag(`reviews:${productId}`);
  updateTag("products");
  return { ok: true };
}
