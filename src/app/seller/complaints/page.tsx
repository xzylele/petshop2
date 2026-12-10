import type { Metadata } from "next";
import { Suspense } from "react";
import { ComplaintList } from "@/components/complaints/complaint-list";
import { getCurrentUser } from "@/lib/auth";
import { listComplaints } from "@/lib/complaints";

export const metadata: Metadata = { title: "เรื่องร้องเรียน" };

async function List() {
  const user = await getCurrentUser();
  if (!user?.shop) return null;
  // Only complaints about this shop (not the owner's own complaints as a customer)
  const rows = await listComplaints({ shopId: user.shop.id });
  if (!rows) return <p className="text-destructive">ระบบเรื่องร้องเรียนยังไม่พร้อม (ยังไม่ได้รัน SQL ล่าสุด)</p>;
  return <ComplaintList rows={rows} basePath="/seller/complaints" empty="ยังไม่มีลูกค้าแจ้งปัญหาเกี่ยวกับร้าน" showShop={false} />;
}

export default function SellerComplaintsPage() {
  return (
    <>
      <div>
        <h1 className="text-3xl font-bold">เรื่องร้องเรียน</h1>
        <p className="text-muted-foreground">ปัญหาที่ลูกค้าแจ้งเกี่ยวกับคำสั่งซื้อของร้าน ตอบกลับเพื่อช่วยแก้ไข ทีมงาน PetShop จะเป็นผู้ปิดเรื่อง</p>
      </div>
      <Suspense fallback={<p className="text-muted-foreground">กำลังโหลด…</p>}>
        <List />
      </Suspense>
    </>
  );
}
