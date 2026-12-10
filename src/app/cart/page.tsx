import type { Metadata } from "next";
import { CartView } from "@/components/shop/cart-view";

export const metadata: Metadata = { title: "ตะกร้าสินค้า" };

export default function CartPage() {
  return (
    <>
      <h1 className="mb-6 text-4xl font-bold">ตะกร้าสินค้า</h1>
      <CartView />
    </>
  );
}
