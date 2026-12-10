"use client";

import { create } from "zustand";
import { persist } from "zustand/middleware";

export type CartItem = {
  productId: string;
  /** Chosen option (size, flavour…); null for products without options. */
  variantId: string | null;
  variantName: string | null;
  slug: string;
  name: string;
  kind: "pet" | "supply";
  priceSatang: number;
  /** Pets: amount charged now to reserve. null = full price. */
  depositSatang: number | null;
  quantity: number;
  maxQuantity: number;
  shopId: string;
  shopName: string;
  /** Shop's fee per order with supplies. For display only; the server recomputes. */
  shopShippingSatang: number;
};

type CartState = {
  items: CartItem[];
  add: (item: Omit<CartItem, "quantity">, quantity?: number) => void;
  setQuantity: (key: string, quantity: number) => void;
  remove: (key: string) => void;
  clear: () => void;
};

/** One cart line per product + option. */
export const cartKey = (i: Pick<CartItem, "productId" | "variantId">) => `${i.productId}:${i.variantId ?? ""}`;

/**
 * Guest cart kept in localStorage. When checkout is built, sync it to the
 * cart_items table after login and re-check prices/stock on the server.
 */
export const useCart = create<CartState>()(
  persist(
    (set) => ({
      items: [],
      add: (item, quantity = 1) =>
        set((state) => {
          const key = cartKey(item);
          const existing = state.items.find((i) => cartKey(i) === key);
          if (existing) {
            return {
              items: state.items.map((i) =>
                cartKey(i) === key
                  ? { ...i, quantity: Math.min(i.quantity + quantity, i.maxQuantity) }
                  : i,
              ),
            };
          }
          return {
            items: [...state.items, { ...item, quantity: Math.min(quantity, item.maxQuantity) }],
          };
        }),
      setQuantity: (key, quantity) =>
        set((state) => ({
          items: state.items
            .map((i) =>
              cartKey(i) === key
                ? { ...i, quantity: Math.min(Math.max(quantity, 0), i.maxQuantity) }
                : i,
            )
            .filter((i) => i.quantity > 0),
        })),
      remove: (key) =>
        set((state) => ({ items: state.items.filter((i) => cartKey(i) !== key) })),
      clear: () => set({ items: [] }),
    }),
    {
      name: "petshop-cart",
      version: 3,
      // v2 carts had no options: their lines are products without one.
      // Older items had no kind/deposit (v0) or shop (v1): drop them rather than guess.
      migrate: (persisted, version) =>
        version === 2
          ? {
              items: ((persisted as { items?: CartItem[] })?.items ?? []).map((i) => ({
                ...i,
                variantId: null,
                variantName: null,
              })),
            }
          : { items: [] },
    },
  ),
);

export const cartCount = (items: CartItem[]) => items.reduce((n, i) => n + i.quantity, 0);
export const cartSubtotal = (items: CartItem[]) =>
  items.reduce((sum, i) => sum + i.priceSatang * i.quantity, 0);

/** What is charged now: deposits for reserved pets, full price for the rest. For display only; the server recomputes. */
export const amountDueNow = (items: CartItem[]) =>
  items.reduce(
    (sum, i) =>
      sum + (i.kind === "pet" && i.depositSatang != null ? i.depositSatang : i.priceSatang * i.quantity),
    0,
  );

/** Items grouped by shop, in the order shops were added. Each shop ships separately. */
export function groupByShop(items: CartItem[]) {
  const groups = new Map<string, { shopId: string; shopName: string; shippingSatang: number; items: CartItem[] }>();
  for (const item of items) {
    const g = groups.get(item.shopId) ?? { shopId: item.shopId, shopName: item.shopName, shippingSatang: item.shopShippingSatang, items: [] };
    g.items.push(item);
    groups.set(item.shopId, g);
  }
  return [...groups.values()];
}

/** Shipping for the cart: each shop with supplies charges its fee once. */
export const cartShipping = (items: CartItem[]) =>
  groupByShop(items).reduce((sum, g) => sum + (g.items.some((i) => i.kind === "supply") ? g.shippingSatang : 0), 0);
