import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { Plus } from "lucide-react";
import { ComplaintList } from "@/components/complaints/complaint-list";
import { buttonVariants } from "@/components/ui/button";
import { getCurrentUser } from "@/lib/auth";
import { listComplaints } from "@/lib/complaints";

export const metadata: Metadata = { title: "แจ้งปัญหา" };

async function Mine() {
  const user = await getCurrentUser();
  if (!user) return null;
  const rows = await listComplaints({ userId: user.id });
  if (!rows) return <p className="text-destructive">ระบบแจ้งปัญหายังไม่พร้อม (ยังไม่ได้รัน SQL ล่าสุด)</p>;
  return <ComplaintList rows={rows} basePath="/account/complaints" empty="ยังไม่เคยแจ้งปัญหา" />;
}

export default function MyComplaintsPage() {
  return (
    <>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-3xl font-bold">แจ้งปัญหา</h1>
          <p className="text-muted-foreground">เรื่องที่คุณแจ้งทีมงาน PetShop และร้านค้า</p>
        </div>
        <Link href="/account/complaints/new" className={buttonVariants()}>
          <Plus aria-hidden />
          แจ้งปัญหาใหม่
        </Link>
      </div>
      <Suspense fallback={<p className="text-muted-foreground">กำลังโหลด…</p>}>
        <Mine />
      </Suspense>
    </>
  );
}
