import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { ComplaintDetail } from "@/components/complaints/complaint-detail";

export const metadata: Metadata = { title: "เรื่องร้องเรียน" };

async function Detail({ params }: { params: PageProps<"/seller/complaints/[id]">["params"] }) {
  const { id } = await params;
  return <ComplaintDetail id={id} viewer="shop" orderHref={(o) => `/seller/orders/${o}`} />;
}

export default function ComplaintPage(props: PageProps<"/seller/complaints/[id]">) {
  return (
    <>
      <p className="text-sm text-muted-foreground">
        <Link href="/seller/complaints" className="hover:underline">เรื่องร้องเรียน</Link> / รายละเอียด
      </p>
      <Suspense fallback={<p className="text-muted-foreground">กำลังโหลด…</p>}>
        <Detail params={props.params} />
      </Suspense>
    </>
  );
}
