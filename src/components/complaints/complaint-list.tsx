import Link from "next/link";
import { ComplaintStatusBadge } from "@/components/complaints/status-badge";
import { shortId, TOPICS, type ComplaintRow } from "@/lib/complaints";

const when = (iso: string) => new Date(iso).toLocaleString("th-TH", { dateStyle: "medium", timeStyle: "short", timeZone: "Asia/Bangkok" });

export function ComplaintList({ rows, basePath, empty, showShop = true }: { rows: ComplaintRow[]; basePath: string; empty: string; showShop?: boolean }) {
  if (rows.length === 0) return <p className="rounded-xl border bg-card p-6 text-muted-foreground">{empty}</p>;
  return (
    <ul className="divide-y rounded-xl border bg-card">
      {rows.map((c) => (
        <li key={c.id}>
          <Link href={`${basePath}/${c.id}`} className="flex flex-wrap items-center gap-x-4 gap-y-1 p-4 hover:bg-secondary/50">
            <div className="min-w-0 flex-1">
              <p className="font-semibold">{c.subject}</p>
              <p className="text-sm text-muted-foreground">
                {TOPICS[c.topic]}
                {showShop && c.shops ? ` · ร้าน ${c.shops.name}` : ""}
                {c.order_id ? ` · คำสั่งซื้อ ${shortId(c.order_id)}` : ""}
                {` · เลขเรื่อง ${shortId(c.id)}`}
              </p>
            </div>
            <span className="text-xs text-muted-foreground">อัปเดต {when(c.updated_at)}</span>
            <ComplaintStatusBadge status={c.status} />
          </Link>
        </li>
      ))}
    </ul>
  );
}
