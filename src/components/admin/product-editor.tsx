import Link from "next/link";
import { notFound } from "next/navigation";
import { ImageManager, type ProductImage } from "@/components/admin/image-manager";
import { getCategoryOptions } from "@/components/admin/product-data";
import { ProductForm } from "@/components/admin/product-form";
import { VariantManager, type Variant } from "@/components/admin/variant-manager";
import { createClient } from "@/lib/supabase/server";
import type { ProductInput } from "@/lib/validations/product";

type Row = {
  id: string;
  name: string;
  slug: string;
  kind: "pet" | "supply";
  category_id: string | null;
  description: string | null;
  price_satang: number;
  compare_at_satang: number | null;
  deposit_satang: number | null;
  stock: number;
  is_active: boolean;
  shops: { name: string; pet_license_status: string } | null;
  pet_details: {
    species: string;
    breed: string | null;
    sex: "male" | "female" | "unknown";
    birth_date: string | null;
    color: string | null;
    vaccinated: boolean;
    vaccine_notes: string | null;
    microchip_id: string | null;
    has_pedigree: boolean;
    health_notes: string | null;
  } | null;
  product_images: ProductImage[];
  product_variants: Variant[];
};

const toBaht = (satang: number | null) => (satang == null ? undefined : satang / 100);

/** Images + details form for one product. RLS returns nothing for another shop's product. */
export async function ProductEditor({ id, basePath }: { id: string; basePath: string }) {
  if (!/^[0-9a-f-]{36}$/i.test(id)) notFound();

  const supabase = await createClient();
  const [{ data: product }, categories] = await Promise.all([
    supabase
      .from("products")
      .select("*, shops(name, pet_license_status), pet_details(*), product_images(id, storage_path, alt, sort_order), product_variants(id, name, price_satang, stock, sort_order)")
      .eq("id", id)
      .maybeSingle<Row>(),
    getCategoryOptions(),
  ]);
  if (!product) notFound();

  const pet = product.pet_details;
  const defaults: Partial<ProductInput> = {
    name: product.name,
    slug: product.slug,
    kind: product.kind,
    category_id: product.category_id ?? "",
    description: product.description ?? "",
    price: toBaht(product.price_satang),
    compare_at: toBaht(product.compare_at_satang),
    deposit: toBaht(product.deposit_satang),
    stock: product.stock,
    is_active: product.is_active,
    pet: pet
      ? {
          species: pet.species,
          breed: pet.breed ?? "",
          sex: pet.sex,
          birth_date: pet.birth_date ?? "",
          color: pet.color ?? "",
          vaccinated: pet.vaccinated,
          vaccine_notes: pet.vaccine_notes ?? "",
          microchip_id: pet.microchip_id ?? "",
          has_pedigree: pet.has_pedigree,
          health_notes: pet.health_notes ?? "",
        }
      : { species: "", sex: "unknown", vaccinated: false, has_pedigree: false },
  };

  return (
    <>
      <div className="flex flex-wrap items-baseline justify-between gap-3">
        <div>
          <h1 className="text-3xl font-bold">{product.name}</h1>
          {product.shops && <p className="text-sm text-muted-foreground">ร้าน {product.shops.name}</p>}
        </div>
        {product.is_active && (
          <Link href={`/products/${product.slug}`} className="text-sm font-medium text-secondary-foreground hover:underline">
            ดูในหน้าร้าน →
          </Link>
        )}
      </div>
      <ImageManager productId={product.id} productName={product.name} images={product.product_images} />
      <ProductForm
        // Options change the price/stock in the database: reload the form when they do
        key={`${product.price_satang}:${product.stock}:${product.product_variants.length > 0}`}
        productId={product.id}
        defaultValues={defaults}
        categories={categories}
        basePath={basePath}
        canSellPets={product.shops?.pet_license_status === "approved"}
        hasVariants={product.product_variants.length > 0}
      />
      {product.kind === "supply" && <VariantManager productId={product.id} variants={product.product_variants} />}
    </>
  );
}
