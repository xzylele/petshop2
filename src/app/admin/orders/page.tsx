import type { Metadata } from "next";
import { Suspense } from "react";
import { OrderTable } from "@/components/admin/order-table";

export const metadata: Metadata = { title: "คำสั่งซื้อ" };

async function Table({ searchParams }: { searchParams: PageProps<"/admin/orders">["searchParams"] }) {
  const { status } = await searchParams;
  return <OrderTable status={typeof status === "string" ? status : undefined} basePath="/admin/orders" />;
}

export default function AdminOrdersPage(props: PageProps<"/admin/orders">) {
  return (
    <>
      <h1 className="text-3xl font-bold">คำสั่งซื้อทุกร้าน</h1>
      <Suspense fallback={<p className="text-muted-foreground">กำลังโหลด…</p>}>
        <Table searchParams={props.searchParams} />
      </Suspense>
    </>
  );
}
