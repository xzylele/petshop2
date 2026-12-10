import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { ProductEditor } from "@/components/admin/product-editor";

export const metadata: Metadata = { title: "แก้ไขสินค้า" };

// RLS only returns this shop's own products, so another shop's id is a 404
async function Editor({ params }: { params: PageProps<"/seller/products/[id]">["params"] }) {
  const { id } = await params;
  return <ProductEditor id={id} basePath="/seller/products" />;
}

export default function SellerEditProductPage(props: PageProps<"/seller/products/[id]">) {
  return (
    <>
      <p className="text-sm text-muted-foreground">
        <Link href="/seller/products" className="hover:underline">สินค้า</Link> / แก้ไข
      </p>
      <Suspense fallback={<p className="text-muted-foreground">กำลังโหลด…</p>}>
        <Editor params={props.params} />
      </Suspense>
    </>
  );
}
