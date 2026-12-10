import Image from "next/image";
import Link from "next/link";
import { Package, PawPrint, Star } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { hasPriceRange, type Product } from "@/lib/catalog";
import { formatPrice } from "@/lib/format";
import { productImageUrl } from "@/lib/images";

const SEX: Record<string, string> = { male: "เพศผู้", female: "เพศเมีย", unknown: "" };

export function ProductCard({ product }: { product: Product }) {
  const isPet = product.kind === "pet";
  const Icon = isPet ? PawPrint : Package;
  const soldOut = product.stock <= 0;
  const pet = product.pet_details;
  const cover = product.product_images[0];
  const discount =
    product.compare_at_satang && product.compare_at_satang > product.price_satang
      ? Math.round((1 - product.price_satang / product.compare_at_satang) * 100)
      : 0;
  const title = pet && SEX[pet.sex] ? `${product.name} · ${SEX[pet.sex]}` : product.name;

  return (
    <Link
      href={`/products/${product.slug}`}
      className="group flex flex-col overflow-hidden rounded-xl border bg-card transition-colors hover:border-line"
    >
      <div
        className={`relative flex aspect-[4/3] items-center justify-center overflow-hidden ${isPet ? "bg-picture" : "bg-muted"}`}
      >
        {cover ? (
          <Image
            src={productImageUrl(cover.storage_path)}
            alt={cover.alt ?? product.name}
            fill
            sizes="(min-width: 1024px) 270px, (min-width: 768px) 33vw, 50vw"
            className="object-cover transition-transform duration-300 group-hover:scale-[1.03]"
          />
        ) : (
          <Icon className="size-12 text-primary/40" aria-hidden />
        )}
      </div>
      <div className="flex flex-1 flex-col gap-2 p-4">
        <div className="flex flex-wrap gap-1.5">
          {pet?.vaccinated && <Badge variant="secondary">วัคซีนครบตามวัย</Badge>}
          {pet?.has_pedigree && <Badge variant="gold">มีใบเพ็ดดีกรี</Badge>}
          {discount > 0 && <Badge variant="gold">ลด {discount}%</Badge>}
          {soldOut && <Badge variant="outline">{isPet ? "มีเจ้าของแล้ว" : "สินค้าหมด"}</Badge>}
        </div>
        <p className="line-clamp-2 font-semibold">{title}</p>
        <div className="flex items-center justify-between gap-2 text-xs text-muted-foreground">
          <span className="truncate">{product.shops?.name ?? ""}</span>
          {product.review_count > 0 && product.rating_avg !== null && (
            <span className="inline-flex shrink-0 items-center gap-1 font-medium text-foreground tabular-nums">
              <Star className="size-3.5 fill-gold-strong text-gold-strong" aria-hidden />
              {product.rating_avg.toFixed(1)}
              <span className="text-muted-foreground">({product.review_count})</span>
            </span>
          )}
        </div>
        <p className="mt-auto flex items-baseline gap-2">
          <span className="text-lg font-semibold text-deep">
            {hasPriceRange(product) && <span className="text-sm font-normal text-muted-foreground">เริ่ม </span>}
            {formatPrice(product.price_satang)}
          </span>
          {discount > 0 && (
            <span className="text-sm text-muted-foreground line-through">
              {formatPrice(product.compare_at_satang!)}
            </span>
          )}
        </p>
      </div>
    </Link>
  );
}
