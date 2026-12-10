import type { Metadata } from "next";
import { Suspense } from "react";
import { io } from "next/cache";
import { ReportView } from "@/components/reports/report-view";
import { getCurrentUser } from "@/lib/auth";
import { loadReport, parseRange } from "@/lib/reports";

export const metadata: Metadata = { title: "ภาพรวมร้าน" };

async function now() {
  await io();
  return Date.now();
}

async function Report({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const days = parseRange((await searchParams).days);
  const user = await getCurrentUser();
  if (!user?.shop) return null;
  const report = await loadReport(days, await now(), user.shop.id);
  if (!report) return <p className="text-destructive">โหลดรายงานไม่สำเร็จ ลองใหม่อีกครั้ง</p>;
  return <ReportView report={report} basePath="/seller/reports" showShops={false} />;
}

export default function ReportsPage(props: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  return (
    <>
      <div>
        <h1 className="text-3xl font-bold">ภาพรวมร้าน</h1>
        <p className="text-muted-foreground">ยอดขายของร้านคุณ</p>
      </div>
      <Suspense fallback={<p className="text-muted-foreground">กำลังโหลด…</p>}>
        <Report searchParams={props.searchParams} />
      </Suspense>
    </>
  );
}
