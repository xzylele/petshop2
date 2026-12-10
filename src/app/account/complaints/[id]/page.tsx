import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { ComplaintDetail } from "@/components/complaints/complaint-detail";

export const metadata: Metadata = { title: "เรื่องร้องเรียน" };

async function Detail({ params }: { params: PageProps<"/account/complaints/[id]">["params"] }) {
  const { id } = await params;
  return <ComplaintDetail id={id} viewer="customer" orderHref={() => "/account/orders"} />;
}

export default function ComplaintPage(props: PageProps<"/account/complaints/[id]">) {
  return (
    <>
      <p className="text-sm text-muted-foreground">
        <Link href="/account/complaints" className="hover:underline">แจ้งปัญหา</Link> / รายละเอียด
      </p>
      <Suspense fallback={<p className="text-muted-foreground">กำลังโหลด…</p>}>
        <Detail params={props.params} />
      </Suspense>
    </>
  );
}
