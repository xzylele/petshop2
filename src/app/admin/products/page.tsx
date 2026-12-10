import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { Plus } from "lucide-react";
import { ProductTable } from "@/components/admin/product-table";
import { buttonVariants } from "@/components/ui/button";
import { cn } from "@/lib/utils";

export const metadata: Metadata = { title: "สินค้า" };

export default function AdminProductsPage() {
  return (
    <>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-3xl font-bold">สินค้าทุกร้าน</h1>
          <p className="text-sm text-muted-foreground">แก้ไขหรือซ่อนสินค้าที่ไม่เหมาะสมได้</p>
        </div>
        <Link href="/admin/products/new" className={cn(buttonVariants())}>
          <Plus aria-hidden />
          เพิ่มสินค้า
        </Link>
      </div>
      <Suspense fallback={<p className="text-muted-foreground">กำลังโหลด…</p>}>
        <ProductTable basePath="/admin/products" />
      </Suspense>
    </>
  );
}
