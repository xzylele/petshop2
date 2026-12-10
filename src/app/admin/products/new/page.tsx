import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { getCategoryOptions, getShopOptions } from "@/components/admin/product-data";
import { ProductForm } from "@/components/admin/product-form";

export const metadata: Metadata = { title: "เพิ่มสินค้า" };

async function NewProduct() {
  const [categories, shops] = await Promise.all([getCategoryOptions(), getShopOptions()]);
  if (!shops.length) return <p className="text-muted-foreground">ยังไม่มีร้าน</p>;
  return <ProductForm productId={null} defaultValues={{}} categories={categories} basePath="/admin/products" canSellPets={false} shops={shops} />;
}

export default function NewProductPage() {
  return (
    <>
      <p className="text-sm text-muted-foreground">
        <Link href="/admin/products" className="hover:underline">สินค้า</Link> / เพิ่มสินค้า
      </p>
      <h1 className="text-3xl font-bold">เพิ่มสินค้า</h1>
      <Suspense fallback={<p className="text-muted-foreground">กำลังโหลด…</p>}>
        <NewProduct />
      </Suspense>
    </>
  );
}
