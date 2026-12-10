import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { ShopReview } from "@/components/admin/shop-review";
import { Badge } from "@/components/ui/badge";
import { formatPrice } from "@/lib/format";
import { SHOP_DOCUMENTS_BUCKET } from "@/lib/images";
import { formatThaiDate } from "@/lib/orders";
import { createClient } from "@/lib/supabase/server";
import { LICENSE_STATUS, SHOP_STATUS, type ShopRecord } from "@/lib/validations/shop";

export const metadata: Metadata = { title: "ตรวจร้าน" };

function Row({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="flex justify-between gap-4 py-2">
      <dt className="text-muted-foreground">{label}</dt>
      <dd className="text-right">{children}</dd>
    </div>
  );
}

async function ShopDetail({ params }: { params: PageProps<"/admin/shops/[id]">["params"] }) {
  const { id } = await params;
  if (!/^[0-9a-f-]{36}$/i.test(id)) notFound();

  const supabase = await createClient();
  const [{ data: shop }, { data: payout }, { count: products }, { data: shopOrders }] = await Promise.all([
    supabase.rpc("managed_shops").eq("id", id).maybeSingle<ShopRecord>(),
    supabase.from("shop_payout_accounts").select("bank_name, account_name, account_number").eq("shop_id", id).maybeSingle(),
    supabase.from("products").select("id", { count: "exact", head: true }).eq("shop_id", id),
    supabase.from("orders").select("status").eq("shop_id", id),
  ]);
  if (!shop) notFound();

  const { data: licenseFile } = shop.pet_license_path
    ? await supabase.storage.from(SHOP_DOCUMENTS_BUCKET).createSignedUrl(shop.pet_license_path, 600)
    : { data: null };
  const status = SHOP_STATUS[shop.status as keyof typeof SHOP_STATUS];
  const license = LICENSE_STATUS[shop.pet_license_status as keyof typeof LICENSE_STATUS];
  const openOrders = (shopOrders ?? []).filter((o) => ["paid", "reserved", "shipped"].includes(o.status)).length;

  const shopChoices =
    shop.status === "pending"
      ? [
          { action: "approve" as const, label: "อนุมัติเปิดร้าน" },
          { action: "reject" as const, label: "ไม่อนุมัติ", variant: "outline" as const },
        ]
      : shop.status === "approved"
        ? [{ action: "suspend" as const, label: "ระงับร้าน", variant: "destructive" as const }]
        : [{ action: "approve" as const, label: shop.status === "suspended" ? "เปิดร้านอีกครั้ง" : "อนุมัติเปิดร้าน" }];

  const licenseChoices =
    shop.pet_license_status === "pending"
      ? [
          { action: "license-approve" as const, label: "อนุมัติใบอนุญาต" },
          { action: "license-reject" as const, label: "ไม่อนุมัติ", variant: "outline" as const },
        ]
      : shop.pet_license_status === "approved"
        ? [{ action: "license-reject" as const, label: "เพิกถอน (ซ่อนสัตว์ทั้งหมดของร้าน)", variant: "destructive" as const }]
        : [];

  return (
    <>
      <div className="flex flex-wrap items-center gap-3">
        <h1 className="text-3xl font-bold">{shop.name}</h1>
        <Badge variant={status.variant}>{status.label}</Badge>
        {shop.status === "approved" && (
          <Link href={`/shops/${shop.slug}`} className="text-sm font-medium text-secondary-foreground hover:underline">
            ดูหน้าร้าน →
          </Link>
        )}
      </div>

      <div className="grid gap-6 lg:grid-cols-[1fr_340px]">
        <div className="space-y-6">
          <section className="space-y-4 rounded-xl border bg-card p-6">
            <h2 className="text-xl font-bold">สถานะร้าน</h2>
            {shop.review_note && <p className="text-sm text-muted-foreground">เหตุผลครั้งก่อน: {shop.review_note}</p>}
            {shop.status === "approved" && openOrders > 0 && (
              <p className="text-sm text-muted-foreground">มีคำสั่งซื้อที่ยังไม่เสร็จ {openOrders} รายการ ระงับแล้วร้านยังจัดการคำสั่งซื้อเดิมได้</p>
            )}
            <ShopReview shopId={shop.id} choices={shopChoices} noteLabel="เหตุผล (จำเป็นถ้าไม่อนุมัติหรือระงับ ร้านจะเห็นข้อความนี้)" />
          </section>

          <section className="space-y-4 rounded-xl border bg-card p-6">
            <div className="flex flex-wrap items-center gap-3">
              <h2 className="text-xl font-bold">ใบอนุญาตค้าสัตว์</h2>
              <Badge variant={license.variant}>{license.label}</Badge>
            </div>
            {shop.pet_license_path ? (
              <dl className="divide-y text-sm">
                <Row label="เลขที่">{shop.pet_license_number ?? "—"}</Row>
                <Row label="ไฟล์">
                  {licenseFile?.signedUrl ? (
                    <a href={licenseFile.signedUrl} target="_blank" rel="noreferrer" className="font-medium underline">
                      เปิดดูไฟล์
                    </a>
                  ) : (
                    "เปิดไม่ได้"
                  )}
                </Row>
              </dl>
            ) : shop.pet_license_status === "approved" ? (
              <p className="text-sm text-muted-foreground">อนุมัติไว้แล้วโดยไม่มีไฟล์แนบ ควรให้ร้านส่งไฟล์ใบอนุญาตไว้เป็นหลักฐาน</p>
            ) : (
              <p className="text-sm text-muted-foreground">ร้านยังไม่ได้ส่งใบอนุญาต ขายได้เฉพาะอาหารและอุปกรณ์</p>
            )}
            {licenseChoices.length > 0 && (
              <>
                {shop.pet_license_status === "pending" && (
                  <p className="text-sm text-muted-foreground">ตรวจว่าเลขที่และชื่อในไฟล์ตรงกับร้าน และใบอนุญาตยังไม่หมดอายุ</p>
                )}
                <ShopReview shopId={shop.id} choices={licenseChoices} noteLabel="เหตุผล (จำเป็นถ้าไม่อนุมัติ)" />
              </>
            )}
          </section>
        </div>

        <aside className="space-y-6">
          <section className="rounded-xl border bg-card p-6 text-sm">
            <h2 className="mb-2 text-lg font-bold">ข้อมูลร้าน</h2>
            <dl className="divide-y">
              <Row label="โทร">
                {shop.phone ? (
                  <a href={`tel:${shop.phone}`} className="font-medium hover:underline">{shop.phone}</a>
                ) : (
                  "—"
                )}
              </Row>
              <Row label="จังหวัด">{shop.province ?? "—"}</Row>
              <Row label="ลิงก์">/shops/{shop.slug}</Row>
              <Row label="ค่าจัดส่ง">{formatPrice(shop.shipping_fee_satang)}</Row>
              <Row label="สินค้า">{products ?? 0} รายการ</Row>
              <Row label="สมัครเมื่อ">{formatThaiDate(shop.created_at)}</Row>
            </dl>
            {shop.description && <p className="mt-3 text-muted-foreground">{shop.description}</p>}
          </section>

          <section className="rounded-xl border bg-card p-6 text-sm">
            <h2 className="mb-2 text-lg font-bold">บัญชีรับเงิน</h2>
            {payout ? (
              <dl className="divide-y">
                <Row label="ธนาคาร">{payout.bank_name}</Row>
                <Row label="ชื่อบัญชี">{payout.account_name}</Row>
                <Row label="เลขบัญชี"><span className="font-mono">{payout.account_number}</span></Row>
              </dl>
            ) : (
              <p className="text-muted-foreground">ยังไม่ได้ใส่บัญชี</p>
            )}
          </section>
        </aside>
      </div>
    </>
  );
}

export default function AdminShopPage(props: PageProps<"/admin/shops/[id]">) {
  return (
    <>
      <p className="text-sm text-muted-foreground">
        <Link href="/admin/shops" className="hover:underline">ร้านค้า</Link> / ตรวจร้าน
      </p>
      <Suspense fallback={<p className="text-muted-foreground">กำลังโหลด…</p>}>
        <ShopDetail params={props.params} />
      </Suspense>
    </>
  );
}
