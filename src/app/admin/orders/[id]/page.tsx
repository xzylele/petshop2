import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { OrderDetail } from "@/components/admin/order-detail";

export const metadata: Metadata = { title: "จัดการคำสั่งซื้อ" };

async function Detail({ params }: { params: PageProps<"/admin/orders/[id]">["params"] }) {
  const { id } = await params;
  return <OrderDetail id={id} isAdmin productBasePath="/admin/products" />;
}

export default function AdminOrderPage(props: PageProps<"/admin/orders/[id]">) {
  return (
    <>
      <p className="text-sm text-muted-foreground">
        <Link href="/admin/orders" className="hover:underline">คำสั่งซื้อ</Link> / รายละเอียด
      </p>
      <Suspense fallback={<p className="text-muted-foreground">กำลังโหลด…</p>}>
        <Detail params={props.params} />
      </Suspense>
    </>
  );
}
