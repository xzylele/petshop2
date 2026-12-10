import Link from "next/link";
import { SalesChart } from "@/components/reports/sales-chart";
import { formatPrice } from "@/lib/format";
import { RANGES, type Ranked, type Report } from "@/lib/reports";
import { cn } from "@/lib/utils";

function Tile({ label, value, note }: { label: string; value: string; note?: React.ReactNode }) {
  return (
    <div className="rounded-xl border bg-card p-5">
      <p className="text-sm text-muted-foreground">{label}</p>
      <p className="mt-1 font-heading text-2xl font-bold text-deep tabular-nums">{value}</p>
      {note && <p className="mt-1 text-xs text-muted-foreground">{note}</p>}
    </div>
  );
}

function change(now: number, before: number) {
  if (before === 0) return now > 0 ? "ช่วงก่อนหน้าไม่มียอดขาย" : null;
  const pct = Math.round(((now - before) / before) * 100);
  return `${pct >= 0 ? "▲" : "▼"} ${Math.abs(pct)}% จากช่วงก่อนหน้า`;
}

function RankTable({ title, rows, countLabel }: { title: string; rows: Ranked[]; countLabel: string }) {
  return (
    <section className="rounded-xl border bg-card p-5">
      <h2 className="mb-3 text-lg font-bold">{title}</h2>
      {rows.length === 0 ? (
        <p className="text-sm text-muted-foreground">ยังไม่มียอดขายในช่วงนี้</p>
      ) : (
        <table className="w-full text-sm">
          <thead className="text-left text-muted-foreground">
            <tr>
              <th className="pb-2 font-medium">ชื่อ</th>
              <th className="pb-2 text-right font-medium">{countLabel}</th>
              <th className="pb-2 text-right font-medium">ยอดขาย</th>
            </tr>
          </thead>
          <tbody className="divide-y">
            {rows.map((r) => (
              <tr key={r.key}>
                <td className="py-2 pr-2">{r.name}</td>
                <td className="py-2 text-right tabular-nums">{r.count.toLocaleString("th-TH")}</td>
                <td className="py-2 text-right tabular-nums">{formatPrice(r.sales)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </section>
  );
}

/** Dashboard body shared by the platform and each shop. */
export function ReportView({ report, basePath, showShops }: { report: Report; basePath: string; showShops: boolean }) {
  const r = report;
  return (
    <div className="space-y-6">
      <nav aria-label="ช่วงเวลา" className="flex gap-2">
        {RANGES.map((d) => (
          <Link
            key={d}
            href={`${basePath}?days=${d}`}
            aria-current={r.days === d ? "page" : undefined}
            className={cn(
              "rounded-full border px-4 py-1.5 text-sm font-medium",
              r.days === d ? "border-deep bg-deep text-deep-foreground" : "bg-card hover:bg-secondary",
            )}
          >
            {d} วัน
          </Link>
        ))}
      </nav>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Tile label="ยอดขาย" value={formatPrice(r.sales)} note={change(r.sales, r.previousSales)} />
        <Tile label="คำสั่งซื้อที่ชำระแล้ว" value={r.orders.toLocaleString("th-TH")} note={`ลูกค้า ${r.customers.toLocaleString("th-TH")} คน`} />
        <Tile label="ยอดเฉลี่ยต่อคำสั่งซื้อ" value={formatPrice(r.averageOrder)} />
        <Tile label="ส่วนลดที่ให้ไป" value={formatPrice(r.discounts)} note="จากโค้ดส่วนลดของร้าน" />
      </div>

      <section className="rounded-xl border bg-card p-5">
        <h2 className="text-lg font-bold">ยอดขายรายวัน ({r.days} วันล่าสุด)</h2>
        <p className="mb-4 text-xs text-muted-foreground">
          นับคำสั่งซื้อที่ชำระแล้วขึ้นไป (ไม่รวมรอชำระ ยกเลิก และคืนเงิน) ตามวันที่สั่ง รวมค่าส่ง หักส่วนลด · สัตว์เลี้ยงนับราคาเต็ม
        </p>
        <SalesChart series={r.series} />
        <details className="mt-3 text-sm">
          <summary className="cursor-pointer text-secondary-foreground">ดูเป็นตาราง</summary>
          <table className="mt-2 w-full max-w-md">
            <thead className="text-left text-muted-foreground">
              <tr>
                <th className="py-1 font-medium">วันที่</th>
                <th className="py-1 text-right font-medium">คำสั่งซื้อ</th>
                <th className="py-1 text-right font-medium">ยอดขาย</th>
              </tr>
            </thead>
            <tbody>
              {r.series.filter((p) => p.orders > 0).map((p) => (
                <tr key={p.date} className="border-t">
                  <td className="py-1">{p.label}</td>
                  <td className="py-1 text-right tabular-nums">{p.orders}</td>
                  <td className="py-1 text-right tabular-nums">{formatPrice(p.sales)}</td>
                </tr>
              ))}
            </tbody>
          </table>
          {r.orders === 0 && <p className="mt-2 text-muted-foreground">ไม่มียอดขายในช่วงนี้</p>}
        </details>
      </section>

      <div className="grid gap-4 sm:grid-cols-3">
        <Tile label="รอชำระเงิน" value={r.awaitingPayment.toLocaleString("th-TH")} note="คำสั่งซื้อ" />
        <Tile label="ยกเลิก" value={r.cancelled.toLocaleString("th-TH")} note="คำสั่งซื้อ (รวมหมดเวลาชำระ)" />
        <Tile label="คืนเงิน" value={formatPrice(r.refunds.amount)} note={`${r.refunds.count} คำสั่งซื้อ`} />
      </div>

      <div className={cn("grid gap-4", showShops && "lg:grid-cols-2")}>
        <RankTable title="สินค้าขายดี" rows={r.topProducts} countLabel="ชิ้น" />
        {showShops && <RankTable title="ร้านที่ขายได้มากที่สุด" rows={r.topShops} countLabel="คำสั่งซื้อ" />}
      </div>

      {r.truncated && (
        <p className="text-xs text-muted-foreground">ช่วงนี้มีคำสั่งซื้อเกิน 5,000 รายการ ตัวเลขอาจไม่ครบ</p>
      )}
    </div>
  );
}
