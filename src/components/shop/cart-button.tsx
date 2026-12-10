"use client";

import Link from "next/link";
import { useSyncExternalStore } from "react";
import { ShoppingBag } from "lucide-react";
import { cartCount, useCart } from "@/stores/cart";

const subscribe = () => () => {};

export function CartButton() {
  const items = useCart((s) => s.items);
  // localStorage is only available after hydration; avoid a mismatch on first render
  const hydrated = useSyncExternalStore(subscribe, () => true, () => false);
  const count = hydrated ? cartCount(items) : 0;

  return (
    <Link
      href="/cart"
      aria-label={`ตะกร้าสินค้า ${count} ชิ้น`}
      className="relative flex size-11 items-center justify-center rounded-full bg-secondary text-secondary-foreground transition-colors hover:bg-secondary/70"
    >
      <ShoppingBag className="size-5" aria-hidden />
      {count > 0 && (
        <span className="absolute -top-0.5 -right-0.5 flex h-5 min-w-5 items-center justify-center rounded-full bg-deep px-1 text-xs font-semibold text-deep-foreground tabular-nums">
          {count}
        </span>
      )}
    </Link>
  );
}
