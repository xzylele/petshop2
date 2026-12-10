import "server-only";
import type { CategoryOption, ShopOption } from "@/components/admin/product-form";
import { createClient } from "@/lib/supabase/server";

export async function getCategoryOptions(): Promise<CategoryOption[]> {
  const supabase = await createClient();
  const { data } = await supabase.from("categories").select("id, name, kind").order("sort_order");
  return (data ?? []) as CategoryOption[];
}

/** Every shop, for admins adding a product on a shop's behalf. */
export async function getShopOptions(): Promise<ShopOption[]> {
  const supabase = await createClient();
  const { data } = await supabase.from("shops").select("id, name, pet_license_status").order("name");
  return (data ?? []).map((s) => ({ id: s.id, name: s.name, canSellPets: s.pet_license_status === "approved" }));
}
