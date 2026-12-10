"use server";

import { revalidatePath, updateTag } from "next/cache";
import { getCurrentUser } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { MAX_ADDRESSES, profileSchema, savedAddressSchema } from "@/lib/validations/account";

export type AccountActionResult = { ok: true } | { ok: false; error: string };

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export async function updateProfile(input: unknown): Promise<AccountActionResult> {
  const user = await getCurrentUser();
  if (!user) return { ok: false, error: "กรุณาเข้าสู่ระบบ" };

  const parsed = profileSchema.safeParse(input);
  if (!parsed.success) return { ok: false, error: parsed.error.issues[0].message };

  const supabase = await createClient();
  const { data, error } = await supabase
    .from("profiles")
    .update({
      full_name: parsed.data.full_name,
      phone: parsed.data.phone || null,
    })
    .eq("id", user.id)
    .select("id");

  if (error || !data?.length) {
    return { ok: false, error: "บันทึกข้อมูลส่วนตัวไม่สำเร็จ กรุณาลองใหม่" };
  }

  // Reviewer display names come from profiles.full_name
  updateTag("products");
  revalidatePath("/account");
  revalidatePath("/checkout");
  return { ok: true };
}

export async function saveAddress(id: string | null, input: unknown): Promise<AccountActionResult> {
  const user = await getCurrentUser();
  if (!user) return { ok: false, error: "กรุณาเข้าสู่ระบบ" };
  if (id !== null && !UUID.test(id)) return { ok: false, error: "รหัสที่อยู่ไม่ถูกต้อง" };

  const parsed = savedAddressSchema.safeParse(input);
  if (!parsed.success) return { ok: false, error: parsed.error.issues[0].message };

  const supabase = await createClient();

  const { data: existing, error: countError } = await supabase
    .from("addresses")
    .select("id, is_default")
    .eq("user_id", user.id);

  if (countError) return { ok: false, error: "โหลดข้อมูลที่อยู่ไม่สำเร็จ" };
  const list = existing ?? [];

  if (id === null && list.length >= MAX_ADDRESSES) {
    return { ok: false, error: `บันทึกที่อยู่ได้สูงสุด ${MAX_ADDRESSES} รายการ` };
  }

  // First address is always default; also keep default if editing the only default address without another
  const othersHaveDefault = list.some((a) => a.id !== id && a.is_default);
  const shouldBeDefault = parsed.data.is_default || list.length === 0 || !othersHaveDefault;

  if (shouldBeDefault && othersHaveDefault) {
    await supabase
      .from("addresses")
      .update({ is_default: false })
      .eq("user_id", user.id)
      .eq("is_default", true);
  }

  const row = {
    recipient_name: parsed.data.recipient_name,
    phone: parsed.data.phone,
    line1: parsed.data.line1,
    subdistrict: parsed.data.subdistrict,
    district: parsed.data.district,
    province: parsed.data.province,
    postal_code: parsed.data.postal_code,
    is_default: shouldBeDefault,
  };

  const { data, error } = id
    ? await supabase.from("addresses").update(row).eq("id", id).eq("user_id", user.id).select("id")
    : await supabase.from("addresses").insert({ ...row, user_id: user.id }).select("id");

  if (error || !data?.length) {
    return { ok: false, error: "บันทึกที่อยู่ไม่สำเร็จ กรุณาลองใหม่" };
  }

  revalidatePath("/account");
  revalidatePath("/checkout");
  return { ok: true };
}

export async function setDefaultAddress(id: string): Promise<AccountActionResult> {
  const user = await getCurrentUser();
  if (!user) return { ok: false, error: "กรุณาเข้าสู่ระบบ" };
  if (!UUID.test(id)) return { ok: false, error: "รหัสที่อยู่ไม่ถูกต้อง" };

  const supabase = await createClient();
  await supabase.from("addresses").update({ is_default: false }).eq("user_id", user.id).eq("is_default", true);

  const { data, error } = await supabase
    .from("addresses")
    .update({ is_default: true })
    .eq("id", id)
    .eq("user_id", user.id)
    .select("id");

  if (error || !data?.length) {
    return { ok: false, error: "ตั้งค่าเริ่มต้นไม่สำเร็จ" };
  }

  revalidatePath("/account");
  revalidatePath("/checkout");
  return { ok: true };
}

export async function deleteAddress(id: string): Promise<AccountActionResult> {
  const user = await getCurrentUser();
  if (!user) return { ok: false, error: "กรุณาเข้าสู่ระบบ" };
  if (!UUID.test(id)) return { ok: false, error: "รหัสที่อยู่ไม่ถูกต้อง" };

  const supabase = await createClient();
  const { data: deleted, error } = await supabase
    .from("addresses")
    .delete()
    .eq("id", id)
    .eq("user_id", user.id)
    .select("id, is_default")
    .maybeSingle<{ id: string; is_default: boolean }>();

  if (error || !deleted) {
    return { ok: false, error: "ลบที่อยู่ไม่สำเร็จ" };
  }

  // Promote the newest remaining address so the user still has a default
  if (deleted.is_default) {
    const { data: next } = await supabase
      .from("addresses")
      .select("id")
      .eq("user_id", user.id)
      .order("created_at", { ascending: false })
      .limit(1)
      .maybeSingle<{ id: string }>();

    if (next) {
      await supabase.from("addresses").update({ is_default: true }).eq("id", next.id).eq("user_id", user.id);
    }
  }

  revalidatePath("/account");
  revalidatePath("/checkout");
  return { ok: true };
}
