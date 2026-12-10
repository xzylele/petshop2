"use client";

import { useEffect } from "react";
import { useCart } from "@/stores/cart";

/** Empties the cart once the order exists on the server. */
export function ClearCart() {
  const clear = useCart((s) => s.clear);
  useEffect(() => clear(), [clear]);
  return null;
}
