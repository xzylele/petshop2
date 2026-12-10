"use client";

import { useState } from "react";
import { AddToCart } from "@/components/shop/add-to-cart";
import type { ProductVariant } from "@/lib/catalog";
import { formatPrice } from "@/lib/format";
import { cn } from "@/lib/utils";
import type { CartItem } from "@/stores/cart";

type Base = Omit<CartItem, "quantity" | "variantId" | "variantName">;

/** Option picker (when the product has options) + add to cart for the chosen one. */
export function ProductPurchase({ item, variants, label }: { item: Base; variants: ProductVariant[]; label: string }) {
  const [chosenId, setChosenId] = useState(() => variants.find((v) => v.stock > 0)?.id ?? variants[0]?.id ?? null);
  const chosen = variants.find((v) => v.id === chosenId) ?? null;

  if (variants.length === 0) {
    return <AddToCart item={{ ...item, variantId: null, variantName: null }} label={label} />;
  }

  return (
    <div className="space-y-4">
      <fieldset>
        <legend className="mb-2 font-semibold">ตัวเลือก</legend>
        <div className="flex flex-wrap gap-2">
          {variants.map((v) => {
            const soldOut = v.stock <= 0;
            const selected = v.id === chosenId;
            return (
              <label
                key={v.id}
                className={cn(
                  "flex min-h-11 cursor-pointer flex-col justify-center rounded-lg border-[1.5px] px-4 py-1.5 text-sm transition-colors has-focus-visible:ring-3 has-focus-visible:ring-ring/50",
                  selected ? "border-deep bg-deep text-deep-foreground" : "border-input bg-background hover:border-line",
                  soldOut && !selected && "text-muted-foreground",
                )}
              >
                <input
                  type="radio"
                  name="variant"
                  value={v.id}
                  aria-label={`${v.name} ${soldOut ? "หมด" : formatPrice(v.price_satang)}`}
                  checked={selected}
                  onChange={() => setChosenId(v.id)}
                  className="sr-only"
                />
                <span className="font-semibold">{v.name}</span>
                <span className={cn("text-xs", selected ? "text-deep-foreground/80" : "text-muted-foreground")}>
                  {soldOut ? "หมด" : formatPrice(v.price_satang)}
                </span>
              </label>
            );
          })}
        </div>
      </fieldset>

      {chosen && (
        <p className="text-[15px]" aria-live="polite">
          <span className="font-heading text-2xl font-bold text-deep">{formatPrice(chosen.price_satang)}</span>{" "}
          <span className="text-muted-foreground">
            {chosen.stock > 0 ? `· เหลือ ${chosen.stock.toLocaleString("th-TH")} ชิ้น` : "· ตัวเลือกนี้หมด"}
          </span>
        </p>
      )}

      {chosen && (
        <AddToCart
          item={{
            ...item,
            priceSatang: chosen.price_satang,
            maxQuantity: chosen.stock,
            variantId: chosen.id,
            variantName: chosen.name,
          }}
          label={label}
        />
      )}
    </div>
  );
}
