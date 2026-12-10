import { supabaseUrl } from "@/lib/supabase/env";

export const PRODUCT_IMAGES_BUCKET = "product-images";
/** Private: pet-trading licenses, seen by the shop and admins only */
export const SHOP_DOCUMENTS_BUCKET = "shop-documents";

/** Public URL of a file in the product-images bucket. */
export function productImageUrl(storagePath: string) {
  return `${supabaseUrl}/storage/v1/object/public/${PRODUCT_IMAGES_BUCKET}/${storagePath
    .split("/")
    .map(encodeURIComponent)
    .join("/")}`;
}
export const PAYMENT_SLIPS_BUCKET = "payment-slips";
