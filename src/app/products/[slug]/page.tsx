import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { Store } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { StockAlert } from "@/components/notifications/stock-alert";
import { ProductPurchase } from "@/components/shop/product-purchase";
import { ProductGallery } from "@/components/shop/product-gallery";
import { ProductReviews } from "@/components/shop/product-reviews";
import { StarRating } from "@/components/shop/star-rating";
import { getProductBySlug, hasPriceRange } from "@/lib/catalog";
import { formatPrice } from "@/lib/format";

const SEX: Record<string, string> = { male: "เพศผู้", female: "เพศเมีย", unknown: "ไม่ระบุ" };

export async function generateMetadata(
  props: PageProps<"/products/[slug]">,
): Promise<Metadata> {
  const { slug } = await props.params;
  const product = await getProductBySlug(slug);
  return { title: product?.name ?? "ไม่พบสินค้า" };
}

async function ProductDetail({ params }: { params: PageProps<"/products/[slug]">["params"] }) {
  const { slug } = await params;
  const product = await getProductBySlug(slug);
  if (!product) notFound();

  const pet = product.pet_details;

  return (
    <>
      <div className="grid gap-8 md:grid-cols-2">
        <ProductGallery images={product.product_images} name={product.name} />
        <div className="space-y-5">
          <div className="flex flex-wrap gap-2">
            {product.categories && <Badge variant="outline">{product.categories.name}</Badge>}
            {pet?.vaccinated && <Badge variant="secondary">วัคซีนครบตามวัย</Badge>}
            {pet?.has_pedigree && <Badge variant="gold">มีใบเพ็ดดีกรี</Badge>}
          </div>
          <div className="space-y-2">
            <h1 className="text-4xl font-bold">{product.name}</h1>
            <a
              href="#reviews"
              className="inline-flex items-center gap-2 text-sm text-secondary-foreground hover:underline"
            >
              <StarRating rating={product.rating_avg ?? 0} />
              {product.review_count > 0 && product.rating_avg !== null ? (
                <span>
                  <strong className="font-semibold tabular-nums">{product.rating_avg.toFixed(1)}</strong>{" "}
                  <span className="text-muted-foreground">({product.review_count} รีวิว)</span>
                </span>
              ) : (
                <span className="text-muted-foreground">ยังไม่มีรีวิว</span>
              )}
            </a>
          </div>
          <div className="flex flex-wrap items-baseline gap-3">
            <p className="font-heading text-3xl font-bold text-deep">
              {hasPriceRange(product) && <span className="text-xl font-semibold">เริ่ม </span>}
              {formatPrice(product.price_satang)}
            </p>
            {product.compare_at_satang != null && product.compare_at_satang > product.price_satang && (
              <p className="text-lg text-muted-foreground line-through">
                {formatPrice(product.compare_at_satang)}
              </p>
            )}
            {product.kind === "pet" && product.deposit_satang != null && (
              <p className="text-muted-foreground">มัดจำเพื่อจอง {formatPrice(product.deposit_satang)}</p>
            )}
          </div>
          {product.shops && (
            <p className="flex flex-wrap items-center gap-x-2 text-[15px]">
              <Store className="size-4 text-primary" aria-hidden />
              ขายโดย
              <Link href={`/shops/${product.shops.slug}`} className="font-semibold text-secondary-foreground hover:underline">
                {product.shops.name}
              </Link>
              {product.kind === "supply" && (
                <span className="text-muted-foreground">
                  · ค่าส่ง {product.shops.shipping_fee_satang > 0 ? formatPrice(product.shops.shipping_fee_satang) : "ฟรี"}
                </span>
              )}
            </p>
          )}
          {product.description && <p className="text-muted-foreground">{product.description}</p>}

          {pet && (
            <dl className="grid grid-cols-2 gap-x-4 gap-y-3 rounded-xl border bg-card p-5 text-[15px]">
              <dt className="text-muted-foreground">สายพันธุ์</dt>
              <dd>{pet.breed ?? "-"}</dd>
              <dt className="text-muted-foreground">เพศ</dt>
              <dd>{SEX[pet.sex]}</dd>
              <dt className="text-muted-foreground">วันเกิด</dt>
              <dd>{pet.birth_date ? new Date(pet.birth_date).toLocaleDateString("th-TH") : "-"}</dd>
              <dt className="text-muted-foreground">วัคซีน</dt>
              <dd>{pet.vaccinated ? "ฉีดแล้ว" : "ยังไม่ฉีด"}</dd>
              <dt className="text-muted-foreground">ใบเพ็ดดีกรี</dt>
              <dd>{pet.has_pedigree ? "มี" : "ไม่มี"}</dd>
            </dl>
          )}

          <ProductPurchase
            variants={product.product_variants}
            item={{
              productId: product.id,
              slug: product.slug,
              name: product.name,
              kind: product.kind,
              priceSatang: product.price_satang,
              depositSatang: product.deposit_satang,
              maxQuantity: product.kind === "pet" ? Math.min(product.stock, 1) : product.stock,
              shopId: product.shops?.id ?? "",
              shopName: product.shops?.name ?? "ร้านค้า",
              shopShippingSatang: product.shops?.shipping_fee_satang ?? 0,
            }}
            label={product.kind === "pet" ? "จองพร้อมจ่ายมัดจำ" : "ใส่ตะกร้า"}
          />
          {product.stock <= 0 && (
            <Suspense fallback={null}>
              <StockAlert productId={product.id} slug={product.slug} />
            </Suspense>
          )}
        </div>
      </div>

      <ProductReviews productId={product.id} slug={product.slug} />
    </>
  );
}

export default function ProductPage(props: PageProps<"/products/[slug]">) {
  return (
    <Suspense fallback={<p className="text-muted-foreground">กำลังโหลด…</p>}>
      <ProductDetail params={props.params} />
    </Suspense>
  );
}
