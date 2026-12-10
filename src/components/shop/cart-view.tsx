"use client";

import Link from "next/link";
import { useSyncExternalStore } from "react";
import { Minus, Plus, Store, Trash2 } from "lucide-react";
import { Button, buttonVariants } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { formatPrice } from "@/lib/format";
import { amountDueNow, cartKey, cartShipping, cartSubtotal, groupByShop, useCart } from "@/stores/cart";

const subscribe = () => () => {};

export function CartView() {
  const { items, setQuantity, remove } = useCart();
  const hydrated = useSyncExternalStore(subscribe, () => true, () => false);

  if (!hydrated) return <p className="text-muted-foreground">กำลังโหลด…</p>;

  if (items.length === 0) {
    return (
      <p className="text-muted-foreground">
        ตะกร้าว่าง <Link href="/" className="underline">เลือกซื้อสินค้า</Link>
      </p>
    );
  }

  const groups = groupByShop(items);
  const shipping = cartShipping(items);

  return (
    <div className="grid gap-8 md:grid-cols-[1fr_300px]">
      <div className="space-y-4">
        {groups.map((group) => {
          const shipsSupplies = group.items.some((i) => i.kind === "supply");
          return (
            <section key={group.shopId} className="rounded-xl border bg-card">
              <h2 className="flex items-center gap-2 border-b px-4 py-3 text-base font-semibold">
                <Store className="size-4 text-primary" aria-hidden />
                {group.shopName}
                {shipsSupplies && (
                  <span className="ml-auto text-sm font-normal text-muted-foreground">
                    ค่าส่ง {group.shippingSatang > 0 ? formatPrice(group.shippingSatang) : "ฟรี"}
                  </span>
                )}
              </h2>
              <ul className="divide-y">
                {group.items.map((item) => (
                  <li key={cartKey(item)} className="flex items-center gap-4 p-4">
                    <div className="flex-1">
                      <Link href={`/products/${item.slug}`} className="font-medium hover:underline">
                        {item.name}
                      </Link>
                      {item.variantName && <p className="text-sm text-secondary-foreground">ตัวเลือก: {item.variantName}</p>}
                      <p className="text-sm text-muted-foreground">{formatPrice(item.priceSatang)}</p>
                    </div>
                    <div className="flex items-center gap-1">
                      <Button
                        variant="outline"
                        size="icon-sm"
                        aria-label="ลดจำนวน"
                        onClick={() => setQuantity(cartKey(item), item.quantity - 1)}
                      >
                        <Minus />
                      </Button>
                      <span className="w-8 text-center tabular-nums">{item.quantity}</span>
                      <Button
                        variant="outline"
                        size="icon-sm"
                        aria-label="เพิ่มจำนวน"
                        disabled={item.quantity >= item.maxQuantity}
                        onClick={() => setQuantity(cartKey(item), item.quantity + 1)}
                      >
                        <Plus />
                      </Button>
                    </div>
                    <Button
                      variant="ghost"
                      size="icon-sm"
                      aria-label={`ลบ ${item.name}`}
                      onClick={() => remove(cartKey(item))}
                    >
                      <Trash2 />
                    </Button>
                  </li>
                ))}
              </ul>
            </section>
          );
        })}
      </div>

      <aside className="h-fit space-y-4 rounded-xl border bg-card p-5">
        <div className="flex justify-between">
          <span>ยอดสินค้า</span>
          <span className="font-semibold">{formatPrice(cartSubtotal(items))}</span>
        </div>
        {shipping > 0 && (
          <div className="flex justify-between">
            <span>ค่าจัดส่ง{groups.length > 1 ? ` (${groups.length} ร้าน)` : ""}</span>
            <span className="font-semibold">{formatPrice(shipping)}</span>
          </div>
        )}
        {amountDueNow(items) !== cartSubtotal(items) && (
          <div className="flex justify-between">
            <span>ชำระวันนี้ (มัดจำสัตว์เลี้ยง)</span>
            <span className="font-semibold text-deep">{formatPrice(amountDueNow(items) + shipping)}</span>
          </div>
        )}
        {groups.length > 1 && (
          <p className="text-xs text-muted-foreground">จ่ายครั้งเดียว แต่ละร้านจัดส่งแยกกัน</p>
        )}
        <Link href="/checkout" className={cn(buttonVariants({ size: "lg" }), "w-full")}>
          ไปชำระเงิน
        </Link>
      </aside>
    </div>
  );
}
