import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { ComplaintList } from "@/components/complaints/complaint-list";
import { listComplaints, STATUS_LABEL, type ComplaintStatus } from "@/lib/complaints";
import { cn } from "@/lib/utils";

export const metadata: Metadata = { title: "เรื่องร้องเรียน" };

const TABS: { status?: ComplaintStatus; label: string }[] = [
  { status: "open", label: STATUS_LABEL.open },
  { status: "in_progress", label: STATUS_LABEL.in_progress },
  { status: "resolved", label: STATUS_LABEL.resolved },
  { status: "closed", label: STATUS_LABEL.closed },
  { label: "ทั้งหมด" },
];

async function List({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const raw = (await searchParams).status;
  const status = raw === "all" ? undefined : (TABS.find((t) => t.status === raw)?.status ?? "open");
  const rows = await listComplaints({ status });
  if (!rows) return <p className="text-destructive">ระบบเรื่องร้องเรียนยังไม่พร้อม (ยังไม่ได้รัน SQL ล่าสุด)</p>;
  return (
    <>
      <nav aria-label="สถานะ" className="flex flex-wrap gap-2">
        {TABS.map((t) => {
          const active = t.status === status;
          return (
            <Link
              key={t.label}
              href={`/admin/complaints?status=${t.status ?? "all"}`}
              aria-current={active ? "page" : undefined}
              className={cn(
                "rounded-full border px-4 py-1.5 text-sm font-medium",
                active ? "border-deep bg-deep text-deep-foreground" : "bg-card hover:bg-secondary",
              )}
            >
              {t.label}
            </Link>
          );
        })}
      </nav>
      <ComplaintList rows={rows} basePath="/admin/complaints" empty="ไม่มีเรื่องในสถานะนี้" />
    </>
  );
}

export default function AdminComplaintsPage(props: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  return (
    <>
      <h1 className="text-3xl font-bold">เรื่องร้องเรียน</h1>
      <Suspense fallback={<p className="text-muted-foreground">กำลังโหลด…</p>}>
        <List searchParams={props.searchParams} />
      </Suspense>
    </>
  );
}
