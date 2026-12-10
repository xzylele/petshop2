import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { Plus } from "lucide-react";
import { ProductTable } from "@/components/admin/product-table";
import { buttonVariants } from "@/components/ui/button";
import { getCurrentUser } from "@/lib/auth";
import { cn } from "@/lib/utils";

export const metadata: Metadata = { title: "สินค้า" };

async function MyProducts() {
  const user = await getCurrentUser();
  if (!user?.shop) return null;
  return <ProductTable shopId={user.shop.id} basePath="/seller/products" />;
}

export default function SellerProductsPage() {
  return (
    <>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-3xl font-bold">สินค้า</h1>
        <Link href="/seller/products/new" className={cn(buttonVariants())}>
          <Plus aria-hidden />
          เพิ่มสินค้า
        </Link>
      </div>
      <Suspense fallback={<p className="text-muted-foreground">กำลังโหลด…</p>}>
        <MyProducts />
      </Suspense>
    </>
  );
}
