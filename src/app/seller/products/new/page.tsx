import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { getCategoryOptions } from "@/components/admin/product-data";
import { ProductForm } from "@/components/admin/product-form";
import { getCurrentUser } from "@/lib/auth";

export const metadata: Metadata = { title: "เพิ่มสินค้า" };

async function NewProduct() {
  const [user, categories] = await Promise.all([getCurrentUser(), getCategoryOptions()]);
  if (!user?.shop) return null;
  return (
    <ProductForm
      productId={null}
      defaultValues={{}}
      categories={categories}
      basePath="/seller/products"
      canSellPets={user.shop.pet_license_status === "approved"}
    />
  );
}

export default function SellerNewProductPage() {
  return (
    <>
      <p className="text-sm text-muted-foreground">
        <Link href="/seller/products" className="hover:underline">สินค้า</Link> / เพิ่มสินค้า
      </p>
      <h1 className="text-3xl font-bold">เพิ่มสินค้า</h1>
      <Suspense fallback={<p className="text-muted-foreground">กำลังโหลด…</p>}>
        <NewProduct />
      </Suspense>
    </>
  );
}
