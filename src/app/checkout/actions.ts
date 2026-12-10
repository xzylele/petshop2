"use server";

import { redirect } from "next/navigation";
import { getPaymentSettings } from "@/lib/payments/settings";
import { isSupabaseConfigured } from "@/lib/supabase/env";
import { createClient } from "@/lib/supabase/server";
import { discountError } from "@/lib/discounts";
import { MAX_ADDRESSES } from "@/lib/validations/account";
import { checkoutSchema } from "@/lib/validations/checkout";
import { typedCode } from "@/lib/validations/discount";

export type CheckoutResult = { ok: false; error: string };

/** Database error messages (from place_order) shown to the customer in Thai. */
function explain(message: string): string {
  const discount = discountError(message);
  if (discount) return discount;
  if (message.startsWith("out of stock")) return "สินค้าบางรายการหมดแล้ว กรุณาปรับตะกร้า";
  if (message.includes("product not available")) return "สินค้าบางรายการไม่มีขายแล้ว กรุณาลบออกจากตะกร้า";
  if (message.includes("option not available")) return "ตัวเลือกสินค้าบางรายการไม่มีแล้ว กรุณาลบออกจากตะกร้าแล้วเลือกใหม่";
  if (message.startsWith("choose an option")) return "สินค้าบางรายการต้องเลือกตัวเลือกก่อน กรุณาลบออกจากตะกร้าแล้วเลือกใหม่";
  if (message.includes("pet can only be reserved once")) return "จองสัตว์เลี้ยงได้ตัวละ 1 ครั้ง";
  if (message.includes("visit date")) return "กรุณาเลือกวันนัดดูตัว";
  if (message.includes("shipping address")) return "กรุณากรอกที่อยู่จัดส่ง";
  if (message.includes("too many unpaid orders")) return "มีคำสั่งซื้อที่ยังไม่ชำระหลายรายการ กรุณาชำระหรือยกเลิกรายการเดิมก่อน";
  if (message.includes("not signed in")) return "กรุณาเข้าสู่ระบบก่อนชำระเงิน";
  return "สร้างคำสั่งซื้อไม่สำเร็จ ลองใหม่อีกครั้ง";
}

/**
 * Places the order (prices and stock are decided in the database), then
 * sends the customer to the PromptPay QR page. On success this redirects
 * and never returns; on failure it returns a message for the form.
 */
export async function startCheckout(input: unknown): Promise<CheckoutResult> {
  if (!isSupabaseConfigured) return { ok: false, error: "ยังไม่ได้ตั้งค่า Supabase" };
  const { promptpayId } = await getPaymentSettings();
  if (!promptpayId) return { ok: false, error: "ร้านยังไม่ได้ตั้งค่าบัญชีพร้อมเพย์ ยังรับชำระเงินไม่ได้" };

  const parsed = checkoutSchema.safeParse(input);
  if (!parsed.success) return { ok: false, error: parsed.error.issues[0].message };
  const data = parsed.data;

  if (data.hasPet && !data.visitDate) return { ok: false, error: "กรุณาเลือกวันนัดดูตัว" };
  if (data.hasPet && !data.contactPhone) return { ok: false, error: "กรุณากรอกเบอร์โทรสำหรับนัดดูตัว" };
  if (data.hasSupply && !data.address) return { ok: false, error: "กรุณากรอกที่อยู่จัดส่ง" };

  const supabase = await createClient();
  const { data: claims } = await supabase.auth.getClaims();
  if (!claims?.claims) return { ok: false, error: "กรุณาเข้าสู่ระบบก่อนชำระเงิน" };

  // Kept on the profile: the shop sees it on the order and the form fills it in next time
  if (data.contactPhone) {
    const { error: phoneError } = await supabase
      .from("profiles")
      .update({ phone: data.contactPhone })
      .eq("id", claims.claims.sub);
    if (phoneError) return { ok: false, error: "บันทึกเบอร์โทรไม่สำเร็จ ลองใหม่อีกครั้ง" };
  }

  // Optionally save a newly typed shipping address to the customer's address book
  if (data.hasSupply && data.address && data.saveAddress) {
    const { data: existing } = await supabase
      .from("addresses")
      .select("id")
      .eq("user_id", claims.claims.sub);
    const count = existing?.length ?? 0;
    if (count < MAX_ADDRESSES) {
      await supabase.from("addresses").insert({
        user_id: claims.claims.sub,
        ...data.address,
        is_default: count === 0,
      });
    }
    // Fill blank profile fields from the first shipping address so profile isn't empty
    await supabase
      .from("profiles")
      .update({ full_name: data.address.recipient_name })
      .eq("id", claims.claims.sub)
      .is("full_name", null);
    if (!data.contactPhone) {
      await supabase
        .from("profiles")
        .update({ phone: data.address.phone })
        .eq("id", claims.claims.sub)
        .is("phone", null);
    }
  }

  // Give back stock from checkouts nobody paid for (there is no scheduled job)
  await supabase.rpc("release_expired_checkouts");

  // One order per shop, linked by the checkout id; paid with one transfer
  const { data: checkoutId, error: placeError } = await supabase.rpc("place_order", {
    p_items: data.items.map((i) => ({ product_id: i.productId, variant_id: i.variantId ?? null, quantity: i.quantity })),
    p_address: data.address ?? null,
    p_visit_date: data.visitDate ?? null,
    p_payment_method: "promptpay",
    // Only when one was typed, so plain checkouts don't depend on the newer function signature
    ...(data.discountCode ? { p_discount_code: data.discountCode } : {}),
  });
  if (placeError || typeof checkoutId !== "string") {
    return { ok: false, error: explain(placeError?.message ?? "") };
  }

  redirect(`/checkout/pay?checkout=${checkoutId}`);
}

/** Attaches an uploaded slip (already in the customer's storage folder) to the checkout. */
export async function submitSlip(checkoutId: string, path: string): Promise<{ ok: true } | { ok: false; error: string }> {
  if (!isSupabaseConfigured || !/^[0-9a-f-]{36}$/i.test(checkoutId)) return { ok: false, error: "ไม่พบคำสั่งซื้อ" };
  const supabase = await createClient();
  const { error } = await supabase.rpc("submit_payment_slip", { p_checkout_id: checkoutId, p_path: path });
  if (!error) return { ok: true };
  if (error.message.includes("not waiting for payment")) return { ok: false, error: "คำสั่งซื้อนี้ไม่ได้รอชำระเงินแล้ว (อาจถูกยกเลิกเพราะหมดเวลา)" };
  return { ok: false, error: "ส่งสลิปไม่สำเร็จ ลองใหม่อีกครั้ง" };
}

/** Customer cancels an unpaid checkout: every shop in it, and the stock goes back. */
export async function cancelPendingOrder(checkoutId: string) {
  if (!isSupabaseConfigured || !/^[0-9a-f-]{36}$/i.test(checkoutId)) return;
  const supabase = await createClient();
  // release_checkout checks ownership itself, and skips anything already paid
  await supabase.rpc("release_checkout", { p_checkout_id: checkoutId });
}

export type DiscountPreview =
  | { ok: true; code: string; perShop: { shopId: string; discountSatang: number }[] }
  | { ok: false; error: string };

/**
 * What a typed code takes off this cart, per shop. Same rules and prices as
 * placing the order; the order itself checks again.
 */
export async function previewDiscount(code: string, items: unknown): Promise<DiscountPreview> {
  if (!isSupabaseConfigured) return { ok: false, error: "ยังไม่ได้ตั้งค่า Supabase" };
  const parsedCode = typedCode.safeParse(code);
  if (!parsedCode.success) return { ok: false, error: "ไม่พบโค้ดนี้ หรือใช้กับร้านในตะกร้าไม่ได้" };
  const parsedItems = checkoutSchema.shape.items.safeParse(items);
  if (!parsedItems.success) return { ok: false, error: "ตะกร้าไม่ถูกต้อง" };

  const supabase = await createClient();
  const { data, error } = await supabase.rpc("preview_discount", {
    p_code: parsedCode.data,
    p_items: parsedItems.data.map((i) => ({ product_id: i.productId, variant_id: i.variantId ?? null, quantity: i.quantity })),
  });
  if (error) {
    if (error.message.includes("not signed in")) return { ok: false, error: "กรุณาเข้าสู่ระบบก่อนใช้โค้ด" };
    if (error.code === "PGRST202") return { ok: false, error: "ระบบโค้ดส่วนลดยังไม่พร้อม" };
    return { ok: false, error: discountError(error.message) ?? "ตรวจโค้ดไม่สำเร็จ ลองใหม่อีกครั้ง" };
  }
  const rows = (data ?? []) as { shop_id: string; code: string; discount_satang: number }[];
  return {
    ok: true,
    code: rows[0]?.code ?? parsedCode.data,
    perShop: rows.map((r) => ({ shopId: r.shop_id, discountSatang: r.discount_satang })),
  };
}
