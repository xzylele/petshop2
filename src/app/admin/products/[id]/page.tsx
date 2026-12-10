import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { ProductEditor } from "@/components/admin/product-editor";

export const metadata: Metadata = { title: "แก้ไขสินค้า" };

async function Editor({ params }: { params: PageProps<"/admin/products/[id]">["params"] }) {
  const { id } = await params;
  return <ProductEditor id={id} basePath="/admin/products" />;
}

export default function EditProductPage(props: PageProps<"/admin/products/[id]">) {
  return (
    <>
      <p className="text-sm text-muted-foreground">
        <Link href="/admin/products" className="hover:underline">สินค้า</Link> / แก้ไข
      </p>
      <Suspense fallback={<p className="text-muted-foreground">กำลังโหลด…</p>}>
        <Editor params={props.params} />
      </Suspense>
    </>
  );
}
