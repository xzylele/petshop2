"use client";

import { useState } from "react";
import type { DayPoint } from "@/lib/reports";
import { formatPrice } from "@/lib/format";

const H = 180;

/** Daily sales, one bar per day. Hover or focus a bar for its value; the table below the chart has every number. */
export function SalesChart({ series }: { series: DayPoint[] }) {
  const [active, setActive] = useState<number | null>(null);
  const max = Math.max(...series.map((p) => p.sales), 0);
  // Three round steps that reach the tallest bar
  const step = niceStep(max / 3);
  const ticks = [0, step, step * 2, step * 3];
  const top = step * 3;
  const point = active != null ? series[active] : null;
  const labelEvery = Math.ceil(series.length / 7);

  if (max === 0) {
    return (
      <p className="flex h-[120px] items-center justify-center rounded-lg border border-dashed text-sm text-muted-foreground">
        ยังไม่มียอดขายในช่วงนี้
      </p>
    );
  }

  return (
    <figure className="space-y-2">
      <figcaption className="sr-only">ยอดขายรายวัน</figcaption>
      <div className="relative h-[220px] pl-14">
        {/* gridlines + axis labels */}
        {ticks.map((t) => (
          <div key={t} className="absolute right-0 left-14 border-t border-border" style={{ bottom: 24 + (t / top) * H }}>
            <span className="absolute -top-2 -left-14 w-12 text-right text-[11px] text-muted-foreground tabular-nums">
              {shortBaht(t)}
            </span>
          </div>
        ))}
        <div className="absolute right-0 bottom-6 left-14 flex h-[180px] items-end gap-[2px]" onPointerLeave={() => setActive(null)}>
          {series.map((p, i) => (
            <button
              key={p.date}
              type="button"
              className="group flex h-full min-w-0 flex-1 items-end focus-visible:outline-none"
              aria-label={`${p.label}: ${formatPrice(p.sales)}, ${p.orders} คำสั่งซื้อ`}
              onPointerEnter={() => setActive(i)}
              onFocus={() => setActive(i)}
              onBlur={() => setActive(null)}
            >
              <span
                className={`block w-full rounded-t-[4px] transition-colors ${
                  active === i ? "bg-deep" : "bg-primary group-focus-visible:bg-deep"
                }`}
                style={{ height: p.sales > 0 ? Math.max(2, (p.sales / top) * H) : 0 }}
              />
            </button>
          ))}
        </div>
        <div className="absolute right-0 bottom-0 left-14 flex gap-[2px]" aria-hidden>
          {series.map((p, i) => (
            <span key={p.date} className="min-w-0 flex-1 overflow-visible text-center text-[11px] whitespace-nowrap text-muted-foreground">
              {i % labelEvery === 0 ? p.label : ""}
            </span>
          ))}
        </div>
        {point && active != null && (
          <div
            role="status"
            className="pointer-events-none absolute top-0 z-10 -translate-x-1/2 rounded-lg border bg-card px-3 py-2 text-sm shadow-md"
            style={{ left: `calc(3.5rem + (100% - 3.5rem) * ${(active + 0.5) / series.length})` }}
          >
            <p className="font-semibold tabular-nums">{formatPrice(point.sales)}</p>
            <p className="text-xs text-muted-foreground">
              {point.label} · {point.orders} คำสั่งซื้อ
            </p>
          </div>
        )}
      </div>
    </figure>
  );
}

function niceStep(raw: number) {
  if (raw <= 0) return 10000;
  const pow = 10 ** Math.floor(Math.log10(raw));
  const n = raw / pow;
  return (n <= 1 ? 1 : n <= 2 ? 2 : n <= 5 ? 5 : 10) * pow;
}

/** Satang to a short baht label: ฿1.2k, ฿35k */
function shortBaht(satang: number) {
  const baht = satang / 100;
  if (baht >= 1000) return `฿${(baht / 1000).toLocaleString("th-TH", { maximumFractionDigits: 1 })}k`;
  return `฿${baht.toLocaleString("th-TH", { maximumFractionDigits: 0 })}`;
}
