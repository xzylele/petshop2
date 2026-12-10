import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { BadgeCheck, MapPin, Phone, Star, Truck } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { ProductCard } from "@/components/shop/product-card";
import { getProducts, getShopBySlug } from "@/lib/catalog";
import { formatPrice } from "@/lib/format";

export async function generateMetadata(props: PageProps<"/shops/[slug]">): Promise<Metadata> {
  const { slug } = await props.params;
  const shop = await getShopBySlug(slug);
  return { title: shop?.name ?? "ไม่พบร้าน", description: shop?.description ?? undefined };
}

async function ShopPage({ params }: { params: PageProps<"/shops/[slug]">["params"] }) {
  const { slug } = await params;
  const shop = await getShopBySlug(slug);
  if (!shop) notFound();

  // The catalog is cached as a whole; one shop is a filter over it
  const { products } = await getProducts();
  const list = products.filter((p) => p.shops?.id === shop.id);
  const licensed = shop.pet_license_status === "approved";
  const totalReviews = list.reduce((sum, p) => sum + p.review_count, 0);
  const shopRating =
    totalReviews > 0
      ? Math.round(
          (list.reduce((sum, p) => sum + (p.rating_avg ?? 0) * p.review_count, 0) / totalReviews) * 10,
        ) / 10
      : null;

  return (
    <>
      <header className="mb-8 space-y-4 rounded-[1.5rem] bg-card p-6 ring-1 ring-border sm:p-8">
        <div className="flex flex-wrap items-center gap-3">
          <h1 className="text-4xl font-bold">{shop.name}</h1>
          {licensed && (
            <Badge variant="secondary">
              <BadgeCheck aria-hidden />
              ได้รับอนุญาตค้าสัตว์
            </Badge>
          )}
        </div>
        {shop.description && <p className="max-w-2xl text-muted-foreground">{shop.description}</p>}
        <ul className="flex flex-wrap gap-x-6 gap-y-2 text-sm text-secondary-foreground">
          {shopRating !== null && (
            <li className="flex items-center gap-1.5 font-medium">
              <Star className="size-4 fill-gold-strong text-gold-strong" aria-hidden />
              <span>{shopRating.toFixed(1)}</span>
              <span className="font-normal text-muted-foreground">({totalReviews} รีวิว)</span>
            </li>
          )}
          {shop.province && (
            <li className="flex items-center gap-1.5">
              <MapPin className="size-4" aria-hidden />
              {shop.province}
            </li>
          )}
          {shop.phone && (
            <li className="flex items-center gap-1.5">
              <Phone className="size-4" aria-hidden />
              <a href={`tel:${shop.phone}`} className="hover:underline">{shop.phone}</a>
            </li>
          )}
          <li className="flex items-center gap-1.5">
            <Truck className="size-4" aria-hidden />
            ค่าส่ง {shop.shipping_fee_satang > 0 ? `${formatPrice(shop.shipping_fee_satang)} ต่อคำสั่งซื้อ` : "ฟรี"}
          </li>
        </ul>
      </header>

      <h2 className="mb-6 text-2xl font-bold">สินค้าในร้าน ({list.length})</h2>
      {list.length === 0 ? (
        <p className="rounded-xl border bg-card p-8 text-center text-muted-foreground">ร้านนี้ยังไม่มีสินค้า</p>
      ) : (
        <div className="grid grid-cols-2 gap-4 md:grid-cols-3 lg:grid-cols-4">
          {list.map((p) => (
            <ProductCard key={p.id} product={p} />
          ))}
        </div>
      )}
    </>
  );
}

export default function Page(props: PageProps<"/shops/[slug]">) {
  return (
    <Suspense fallback={<p className="text-muted-foreground">กำลังโหลดร้าน…</p>}>
      <ShopPage params={props.params} />
    </Suspense>
  );
}
