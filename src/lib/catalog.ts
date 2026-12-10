import { cacheLife, cacheTag } from "next/cache";
import { isSupabaseConfigured } from "@/lib/supabase/env";
import { createPublicClient } from "@/lib/supabase/server";

export type ProductKind = "pet" | "supply";

export type Product = {
  id: string;
  kind: ProductKind;
  name: string;
  slug: string;
  description: string | null;
  price_satang: number;
  /** Deposit to reserve a pet; null = pay the full price. */
  deposit_satang: number | null;
  compare_at_satang: number | null;
  stock: number;
  categories: { name: string; slug: string } | null;
  shops: { id: string; name: string; slug: string; shipping_fee_satang: number } | null;
  pet_details: {
    species: string;
    breed: string | null;
    sex: "male" | "female" | "unknown";
    birth_date: string | null;
    vaccinated: boolean;
    has_pedigree: boolean;
  } | null;
  /** Sorted: the first is the cover photo. */
  product_images: { storage_path: string; alt: string | null; sort_order: number }[];
  rating_avg: number | null;
  review_count: number;
};

type RawProduct = Omit<Product, "rating_avg" | "review_count"> & {
  reviews?: { rating: number }[] | null;
};

function normalizeProduct(raw: RawProduct): Product {
  const { reviews, ...rest } = raw;
  const list = reviews ?? [];
  const count = list.length;
  const rating_avg =
    count > 0 ? Math.round((list.reduce((sum, r) => sum + r.rating, 0) / count) * 10) / 10 : null;

  return {
    ...rest,
    product_images: [...(rest.product_images ?? [])].sort((a, b) => a.sort_order - b.sort_order),
    rating_avg,
    review_count: count,
  };
}

/**
 * PostgREST codes when the database is behind the code (migrations not run):
 * a missing table, or a missing relationship such as products -> shops.
 */
const SCHEMA_BEHIND = new Set(["PGRST205", "PGRST200"]);

export type CatalogResult = { products: Product[]; schemaMissing: boolean };

const PRODUCT_FIELDS = `
  id, kind, name, slug, description, price_satang, deposit_satang, compare_at_satang, stock,
  categories ( name, slug ),
  shops ( id, name, slug, shipping_fee_satang ),
  pet_details ( species, breed, sex, birth_date, vaccinated, has_pedigree ),
  product_images ( storage_path, alt, sort_order ),
  reviews ( rating )
`;

/**
 * Public catalog reads are cached. After an admin edits products,
 * call updateTag("products") from the Server Action to refresh them.
 */
export async function getProducts(kind?: ProductKind): Promise<CatalogResult> {
  "use cache";
  cacheTag("products");

  if (!isSupabaseConfigured) {
    cacheLife("seconds");
    return { products: [], schemaMissing: false };
  }

  let query = createPublicClient()
    .from("products")
    .select(PRODUCT_FIELDS)
    .eq("is_active", true)
    .order("created_at", { ascending: false });
  if (kind) query = query.eq("kind", kind);

  const { data, error } = await query.overrideTypes<RawProduct[], { merge: false }>();
  if (error && SCHEMA_BEHIND.has(error.code)) {
    // Don't keep a "no tables yet" answer around once migrations are run
    cacheLife("seconds");
    return { products: [], schemaMissing: true };
  }
  if (error) throw new Error(error.message);
  cacheLife("minutes");
  return { products: data.map(normalizeProduct), schemaMissing: false };
}

export async function getProductBySlug(slug: string): Promise<Product | null> {
  "use cache";
  cacheTag("products", `product:${slug}`);

  if (!isSupabaseConfigured) {
    cacheLife("seconds");
    return null;
  }

  const { data, error } = await createPublicClient()
    .from("products")
    .select(PRODUCT_FIELDS)
    .eq("slug", slug)
    .eq("is_active", true)
    .maybeSingle<RawProduct>();
  if (error && !SCHEMA_BEHIND.has(error.code)) throw new Error(error.message);
  if (!data) {
    // Missing tables or unknown slug: re-check soon instead of caching a 404
    cacheLife("seconds");
    return null;
  }
  cacheLife("minutes");
  return normalizeProduct(data);
}

export type Category = { id: string; name: string; slug: string; kind: ProductKind };

export async function getCategories(): Promise<Category[]> {
  "use cache";
  cacheTag("products");

  if (!isSupabaseConfigured) {
    cacheLife("seconds");
    return [];
  }
  const { data, error } = await createPublicClient()
    .from("categories")
    .select("id, name, slug, kind")
    .order("sort_order")
    .overrideTypes<Category[], { merge: false }>();
  if (error) {
    cacheLife("seconds");
    return [];
  }
  cacheLife("minutes");
  return data;
}

export const SORTS = {
  new: "มาใหม่",
  rating: "คะแนนรีวิว",
  "price-asc": "ราคาต่ำ → สูง",
  "price-desc": "ราคาสูง → ต่ำ",
} as const;
export type SortKey = keyof typeof SORTS;

/**
 * Search, category and sort over the cached catalog, in memory.
 * Postgres full-text search doesn't split Thai words, so a substring match
 * works better here; move this into the database once the catalog has
 * thousands of products.
 */
export function filterProducts(
  products: Product[],
  { q, category, sort }: { q?: string; category?: string; sort?: SortKey },
): Product[] {
  const needle = q?.trim().toLowerCase();
  let list = products;
  if (category) list = list.filter((p) => p.categories?.slug === category);
  if (needle) {
    list = list.filter((p) =>
      [p.name, p.description, p.categories?.name, p.pet_details?.breed, p.pet_details?.species]
        .filter(Boolean)
        .some((text) => text!.toLowerCase().includes(needle)),
    );
  }
  if (sort === "rating") {
    list = [...list].sort(
      (a, b) => (b.rating_avg ?? 0) - (a.rating_avg ?? 0) || b.review_count - a.review_count,
    );
  }
  if (sort === "price-asc") list = [...list].sort((a, b) => a.price_satang - b.price_satang);
  if (sort === "price-desc") list = [...list].sort((a, b) => b.price_satang - a.price_satang);
  return list;
}

export type Shop = {
  id: string;
  name: string;
  slug: string;
  description: string | null;
  province: string | null;
  phone: string | null;
  shipping_fee_satang: number;
  pet_license_status: string;
  created_at: string;
};

/** Approved shop for its public page. RLS hides shops that aren't approved. */
export async function getShopBySlug(slug: string): Promise<Shop | null> {
  "use cache";
  cacheTag("products", `shop:${slug}`);

  if (!isSupabaseConfigured) {
    cacheLife("seconds");
    return null;
  }
  const { data, error } = await createPublicClient()
    .from("shops")
    .select("id, name, slug, description, province, phone, shipping_fee_satang, pet_license_status, created_at")
    .eq("slug", slug)
    .eq("status", "approved")
    .maybeSingle<Shop>();
  if (error && !SCHEMA_BEHIND.has(error.code)) throw new Error(error.message);
  if (!data) {
    cacheLife("seconds");
    return null;
  }
  cacheLife("minutes");
  return data;
}
