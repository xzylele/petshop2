"use server";

import { updateTag } from "next/cache";
import { requireShopStaff, type CurrentUser } from "@/lib/auth";
import { PRODUCT_IMAGES_BUCKET } from "@/lib/images";
import { createClient } from "@/lib/supabase/server";
import { productSchema, toSatang, variantSchema } from "@/lib/validations/product";

export type ActionResult<T = undefined> = { ok: true; data: T } | { ok: false; error: string };

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

// Admins or shop owners. RLS limits each seller to their own shop's products.
async function staffOrError(): Promise<{ user: CurrentUser; error?: undefined } | { user?: undefined; error: string }> {
  try {
    return { user: await requireShopStaff() };
  } catch {
    return { error: "ไม่มีสิทธิ์จัดการสินค้า" };
  }
}

/**
 * Create (id = null) or update a product and its pet details. Returns the product id.
 * New products go to the seller's own shop; admins pass the shop.
 */
export async function saveProduct(
  id: string | null,
  input: unknown,
  shopId?: string,
): Promise<ActionResult<{ id: string }>> {
  const { user, error: denied } = await staffOrError();
  if (!user) return { ok: false, error: denied };

  const targetShop = user.isAdmin && shopId ? shopId : user.shop?.id;
  if (id === null && (!targetShop || !UUID.test(targetShop))) return { ok: false, error: "ไม่พบร้าน" };
  if (id !== null && !UUID.test(id)) return { ok: false, error: "รหัสสินค้าไม่ถูกต้อง" };

  const parsed = productSchema.safeParse(input);
  if (!parsed.success) return { ok: false, error: parsed.error.issues[0].message };
  const p = parsed.data;

  const row = {
    name: p.name,
    slug: p.slug,
    kind: p.kind,
    category_id: p.category_id || null,
    description: p.description || null,
    price_satang: toSatang(p.price),
    compare_at_satang: p.compare_at !== undefined ? toSatang(p.compare_at) : null,
    deposit_satang: p.kind === "pet" && p.deposit !== undefined ? toSatang(p.deposit) : null,
    stock: p.stock,
    is_active: p.is_active,
  };

  const supabase = await createClient();
  const { data: saved, error } = id
    ? await supabase.from("products").update(row).eq("id", id).select("id").single()
    : await supabase.from("products").insert({ ...row, shop_id: targetShop }).select("id").single();

  if (error || !saved) {
    if (error?.code === "23505") return { ok: false, error: "slug นี้มีสินค้าอื่นใช้แล้ว" };
    if (error?.message.includes("only supplies can have options")) {
      return { ok: false, error: "สินค้านี้มีตัวเลือกอยู่ ลบตัวเลือกทั้งหมดก่อนเปลี่ยนเป็นสัตว์เลี้ยง" };
    }
    if (error?.message.includes("not licensed for pets")) {
      return { ok: false, error: "ร้านนี้ยังขายสัตว์เลี้ยงไม่ได้ ต้องได้รับอนุมัติใบอนุญาตก่อน" };
    }
    return { ok: false, error: "บันทึกไม่สำเร็จ: " + (error?.message ?? "ไม่พบสินค้า") };
  }

  if (p.kind === "pet" && p.pet) {
    const { error: petError } = await supabase.from("pet_details").upsert({
      product_id: saved.id,
      species: p.pet.species,
      breed: p.pet.breed || null,
      sex: p.pet.sex,
      birth_date: p.pet.birth_date || null,
      color: p.pet.color || null,
      vaccinated: p.pet.vaccinated,
      vaccine_notes: p.pet.vaccine_notes || null,
      microchip_id: p.pet.microchip_id || null,
      has_pedigree: p.pet.has_pedigree,
      health_notes: p.pet.health_notes || null,
    });
    if (petError) return { ok: false, error: "บันทึกข้อมูลสัตว์ไม่สำเร็จ: " + petError.message };
  } else {
    await supabase.from("pet_details").delete().eq("product_id", saved.id);
  }

  updateTag("products");
  return { ok: true, data: { id: saved.id } };
}

/** Register a file already uploaded to Storage (from the browser) as a product image. */
export async function addProductImage(productId: string, storagePath: string, alt: string): Promise<ActionResult> {
  const { error: denied } = await staffOrError();
  if (denied) return { ok: false, error: denied };
  if (!UUID.test(productId) || !storagePath.startsWith(`products/${productId}/`)) {
    return { ok: false, error: "ที่อยู่ไฟล์ไม่ถูกต้อง" };
  }

  const supabase = await createClient();
  const { data: last } = await supabase
    .from("product_images")
    .select("sort_order")
    .eq("product_id", productId)
    .order("sort_order", { ascending: false })
    .limit(1)
    .maybeSingle();

  const { error } = await supabase.from("product_images").insert({
    product_id: productId,
    storage_path: storagePath,
    alt: alt.trim().slice(0, 200) || null,
    sort_order: (last?.sort_order ?? -1) + 1,
  });
  if (error) {
    await supabase.storage.from(PRODUCT_IMAGES_BUCKET).remove([storagePath]);
    return { ok: false, error: "บันทึกรูปไม่สำเร็จ: " + error.message };
  }

  updateTag("products");
  return { ok: true, data: undefined };
}

export async function deleteProductImage(imageId: string): Promise<ActionResult> {
  const { error: denied } = await staffOrError();
  if (denied) return { ok: false, error: denied };
  if (!UUID.test(imageId)) return { ok: false, error: "รหัสรูปไม่ถูกต้อง" };

  const supabase = await createClient();
  const { data: image, error } = await supabase
    .from("product_images")
    .delete()
    .eq("id", imageId)
    .select("storage_path")
    .single();
  if (error || !image) return { ok: false, error: "ลบรูปไม่สำเร็จ" };

  await supabase.storage.from(PRODUCT_IMAGES_BUCKET).remove([image.storage_path]);
  updateTag("products");
  return { ok: true, data: undefined };
}

/** Make one image the cover (sort_order 0); the others keep their order after it. */
export async function setCoverImage(productId: string, imageId: string): Promise<ActionResult> {
  const { error: denied } = await staffOrError();
  if (denied) return { ok: false, error: denied };
  if (!UUID.test(productId) || !UUID.test(imageId)) return { ok: false, error: "รหัสไม่ถูกต้อง" };

  const supabase = await createClient();
  const { data: images } = await supabase
    .from("product_images")
    .select("id, sort_order")
    .eq("product_id", productId)
    .order("sort_order");
  if (!images?.some((i) => i.id === imageId)) return { ok: false, error: "ไม่พบรูปนี้" };

  const ordered = [imageId, ...images.map((i) => i.id).filter((i) => i !== imageId)];
  for (const [index, id] of ordered.entries()) {
    // RLS skips rows of other shops silently, so check something was updated
    const { data: updated, error } = await supabase
      .from("product_images")
      .update({ sort_order: index })
      .eq("id", id)
      .select("id");
    if (error || !updated?.length) return { ok: false, error: "จัดลำดับรูปไม่สำเร็จ" };
  }

  updateTag("products");
  return { ok: true, data: undefined };
}

/** Database errors from product options, in Thai. */
function variantError(message: string): string {
  if (message.includes("duplicate key")) return "มีตัวเลือกชื่อนี้แล้ว";
  if (message.includes("only supplies")) return "ตัวเลือกใช้ได้กับอาหารและอุปกรณ์เท่านั้น";
  if (message.includes("too many options")) return "เพิ่มได้สูงสุด 30 ตัวเลือก";
  return "บันทึกตัวเลือกไม่สำเร็จ";
}

/**
 * Add (variantId = null) or update an option. The database keeps the product's
 * price (cheapest option) and stock (sum) in step.
 */
export async function saveVariant(productId: string, variantId: string | null, input: unknown): Promise<ActionResult> {
  const { error: denied } = await staffOrError();
  if (denied) return { ok: false, error: denied };
  if (!UUID.test(productId) || (variantId !== null && !UUID.test(variantId))) return { ok: false, error: "รหัสไม่ถูกต้อง" };

  const parsed = variantSchema.safeParse(input);
  if (!parsed.success) return { ok: false, error: parsed.error.issues[0].message };
  const row = { name: parsed.data.name, price_satang: toSatang(parsed.data.price), stock: parsed.data.stock };

  const supabase = await createClient();
  if (variantId) {
    // RLS skips other shops' rows silently, so check one was updated
    const { error, count } = await supabase
      .from("product_variants")
      .update(row, { count: "exact" })
      .eq("id", variantId)
      .eq("product_id", productId);
    if (error) return { ok: false, error: variantError(error.message) };
    if (!count) return { ok: false, error: "ไม่พบตัวเลือกนี้" };
  } else {
    const { count: existing } = await supabase
      .from("product_variants")
      .select("id", { count: "exact", head: true })
      .eq("product_id", productId);
    const { error } = await supabase
      .from("product_variants")
      .insert({ ...row, product_id: productId, sort_order: existing ?? 0 });
    if (error) return { ok: false, error: variantError(error.message) };
  }

  updateTag("products");
  return { ok: true, data: undefined };
}

export async function deleteVariant(productId: string, variantId: string): Promise<ActionResult> {
  const { error: denied } = await staffOrError();
  if (denied) return { ok: false, error: denied };
  if (!UUID.test(productId) || !UUID.test(variantId)) return { ok: false, error: "รหัสไม่ถูกต้อง" };

  const supabase = await createClient();
  const { error, count } = await supabase
    .from("product_variants")
    .delete({ count: "exact" })
    .eq("id", variantId)
    .eq("product_id", productId);
  if (error || !count) return { ok: false, error: "ลบตัวเลือกไม่สำเร็จ" };

  updateTag("products");
  return { ok: true, data: undefined };
}
