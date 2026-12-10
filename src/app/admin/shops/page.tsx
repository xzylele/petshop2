import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { Badge } from "@/components/ui/badge";
import { formatThaiDate } from "@/lib/orders";
import { createClient } from "@/lib/supabase/server";
import { cn } from "@/lib/utils";
import { LICENSE_STATUS, SHOP_STATUS } from "@/lib/validations/shop";

export const metadata: Metadata = { title: "ร้านค้า" };

const FILTERS = [
  { key: "review", label: "รอตรวจ" },
  { key: "approved", label: "เปิดขาย" },
  { key: "closed", label: "ไม่ผ่าน/ระงับ" },
  { key: "all", label: "ทั้งหมด" },
] as const;

type Shop = {
  id: string;
  name: string;
  slug: string;
  province: string | null;
  phone: string | null;
  status: keyof typeof SHOP_STATUS;
  pet_license_status: keyof typeof LICENSE_STATUS;
  created_at: string;
};

async function ShopTable({ searchParams }: { searchParams: PageProps<"/admin/shops">["searchParams"] }) {
  const { status } = await searchParams;
  const filter = FILTERS.find((f) => f.key === status) ?? FILTERS[0];

  const supabase = await createClient();
  let query = supabase
    .from("shops")
    .select("id, name, slug, province, phone, status, pet_license_status, created_at")
    .order("created_at", { ascending: filter.key === "review" })
    .limit(200);
  // "review": new applications, and approved shops waiting for a license check
  if (filter.key === "review") query = query.or("status.eq.pending,pet_license_status.eq.pending");
  if (filter.key === "approved") query = query.eq("status", "approved");
  if (filter.key === "closed") query = query.in("status", ["rejected", "suspended"]);
  const { data: shops, error } = await query.overrideTypes<Shop[], { merge: false }>();

  return (
    <>
      <nav className="flex flex-wrap gap-2" aria-label="กรองร้าน">
        {FILTERS.map((f) => (
          <Link
            key={f.key}
            href={f.key === "review" ? "/admin/shops" : `/admin/shops?status=${f.key}`}
            aria-current={f.key === filter.key ? "page" : undefined}
            className={cn(
              "rounded-full border px-4 py-1.5 text-sm font-medium transition-colors",
              f.key === filter.key ? "border-deep bg-deep text-deep-foreground" : "border-line hover:bg-secondary",
            )}
          >
            {f.label}
          </Link>
        ))}
      </nav>

      {error ? (
        <p className="text-destructive">
          โหลดร้านไม่สำเร็จ{error.code === "PGRST205" ? " (ยังไม่ได้รัน SQL marketplace)" : `: ${error.message}`}
        </p>
      ) : !shops.length ? (
        <p className="rounded-xl border bg-card p-8 text-center text-muted-foreground">ไม่มีร้านในหมวดนี้</p>
      ) : (
        <div className="overflow-x-auto rounded-xl border bg-card">
          <table className="w-full min-w-[680px] text-sm">
            <thead className="border-b text-left text-muted-foreground">
              <tr>
                <th className="p-3 font-medium">ร้าน</th>
                <th className="p-3 font-medium">ติดต่อ</th>
                <th className="p-3 font-medium">สถานะร้าน</th>
                <th className="p-3 font-medium">ใบอนุญาตค้าสัตว์</th>
                <th className="p-3" />
              </tr>
            </thead>
            <tbody className="divide-y">
              {shops.map((s) => (
                <tr key={s.id}>
                  <td className="p-3">
                    <p className="font-semibold">{s.name}</p>
                    <p className="text-xs text-muted-foreground">สมัครเมื่อ {formatThaiDate(s.created_at)}</p>
                  </td>
                  <td className="p-3">
                    <p>{s.phone ?? "—"}</p>
                    <p className="text-xs text-muted-foreground">{s.province ?? ""}</p>
                  </td>
                  <td className="p-3">
                    <Badge variant={SHOP_STATUS[s.status].variant}>{SHOP_STATUS[s.status].label}</Badge>
                  </td>
                  <td className="p-3">
                    <Badge variant={LICENSE_STATUS[s.pet_license_status].variant}>{LICENSE_STATUS[s.pet_license_status].label}</Badge>
                  </td>
                  <td className="p-3 text-right">
                    <Link href={`/admin/shops/${s.id}`} className="font-medium text-secondary-foreground hover:underline">
                      ตรวจ/จัดการ →
                    </Link>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </>
  );
}

export default function AdminShopsPage(props: PageProps<"/admin/shops">) {
  return (
    <>
      <h1 className="text-3xl font-bold">ร้านค้า</h1>
      <Suspense fallback={<p className="text-muted-foreground">กำลังโหลด…</p>}>
        <ShopTable searchParams={props.searchParams} />
      </Suspense>
    </>
  );
}
