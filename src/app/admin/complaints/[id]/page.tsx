import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { ComplaintDetail } from "@/components/complaints/complaint-detail";

export const metadata: Metadata = { title: "เรื่องร้องเรียน" };

async function Detail({ params }: { params: PageProps<"/admin/complaints/[id]">["params"] }) {
  const { id } = await params;
  return <ComplaintDetail id={id} viewer="admin" orderHref={(o) => `/admin/orders/${o}`} />;
}

export default function ComplaintPage(props: PageProps<"/admin/complaints/[id]">) {
  return (
    <>
      <p className="text-sm text-muted-foreground">
        <Link href="/admin/complaints" className="hover:underline">เรื่องร้องเรียน</Link> / รายละเอียด
      </p>
      <Suspense fallback={<p className="text-muted-foreground">กำลังโหลด…</p>}>
        <Detail params={props.params} />
      </Suspense>
    </>
  );
}
