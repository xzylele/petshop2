import type { Metadata } from "next";
import { Suspense } from "react";
import { LicenseForm } from "@/components/seller/license-form";
import { PayoutForm } from "@/components/seller/payout-form";
import { ShopSettingsForm } from "@/components/seller/shop-settings-form";
import { Badge } from "@/components/ui/badge";
import { getCurrentUser } from "@/lib/auth";
import { SHOP_DOCUMENTS_BUCKET } from "@/lib/images";
import { createClient } from "@/lib/supabase/server";
import { LICENSE_STATUS, SHOP_STATUS, type PayoutInput } from "@/lib/validations/shop";

export const metadata: Metadata = { title: "ตั้งค่าร้าน" };

async function Settings({ searchParams }: { searchParams: PageProps<"/seller/settings">["searchParams"] }) {
  const [{ welcome }, user] = await Promise.all([searchParams, getCurrentUser()]);
  if (!user?.shop) return null;

  const supabase = await createClient();
  const [{ data: shop }, { data: payout }] = await Promise.all([
    supabase.from("shops").select("*").eq("id", user.shop.id).single(),
    supabase.from("shop_payout_accounts").select("bank_name, account_name, account_number").eq("shop_id", user.shop.id).maybeSingle<PayoutInput>(),
  ]);
  if (!shop) return null;

  const { data: licenseFile } = shop.pet_license_path
    ? await supabase.storage.from(SHOP_DOCUMENTS_BUCKET).createSignedUrl(shop.pet_license_path, 600)
    : { data: null };
  const license = LICENSE_STATUS[shop.pet_license_status as keyof typeof LICENSE_STATUS];
  const status = SHOP_STATUS[shop.status as keyof typeof SHOP_STATUS];

  return (
    <>
      {welcome && (
        <div role="status" className="rounded-xl border border-primary/30 bg-secondary p-4 text-sm text-secondary-foreground">
          <p className="font-semibold">ส่งใบสมัครแล้ว</p>
          <p>ระหว่างรอแอดมินตรวจ ใส่บัญชีรับเงินไว้ได้เลย ถ้าจะขายสัตว์เลี้ยง ส่งใบอนุญาตค้าสัตว์ด้านล่างด้วย</p>
        </div>
      )}

      <section className="space-y-4 rounded-xl border bg-card p-6">
        <div className="flex flex-wrap items-center gap-3">
          <h2 className="text-xl font-bold">ข้อมูลร้าน</h2>
          <Badge variant={status.variant}>{status.label}</Badge>
        </div>
        <ShopSettingsForm
          rejected={shop.status === "rejected"}
          defaultValues={{
            name: shop.name,
            slug: shop.slug,
            phone: shop.phone ?? "",
            province: shop.province ?? "",
            description: shop.description ?? "",
            shipping_fee: shop.shipping_fee_satang / 100,
          }}
        />
      </section>

      <section className="space-y-4 rounded-xl border bg-card p-6">
        <div>
          <h2 className="text-xl font-bold">บัญชีรับเงิน</h2>
          <p className="text-sm text-muted-foreground">
            แพลตฟอร์มโอนยอดขายเข้าบัญชีนี้หลังลูกค้าได้รับสินค้า เห็นได้เฉพาะคุณและแอดมิน
          </p>
        </div>
        <PayoutForm defaultValues={payout ?? undefined} />
      </section>

      <section className="space-y-4 rounded-xl border bg-card p-6">
        <div className="space-y-1">
          <div className="flex flex-wrap items-center gap-3">
            <h2 className="text-xl font-bold">ใบอนุญาตค้าสัตว์</h2>
            <Badge variant={license.variant}>{license.label}</Badge>
          </div>
          <p className="text-sm text-muted-foreground">
            ต้องมีถ้าจะขายสัตว์เลี้ยง อาหารและอุปกรณ์ขายได้โดยไม่ต้องใช้ ส่งใหม่เมื่อไหร่ต้องรอตรวจอีกครั้ง
          </p>
          {shop.pet_license_note && shop.pet_license_status === "rejected" && (
            <p className="text-sm text-destructive">เหตุผล: {shop.pet_license_note}</p>
          )}
          {licenseFile?.signedUrl && (
            <a href={licenseFile.signedUrl} target="_blank" rel="noreferrer" className="text-sm font-medium text-secondary-foreground underline">
              ดูไฟล์ที่ส่งไว้ (เลขที่ {shop.pet_license_number})
            </a>
          )}
        </div>
        <LicenseForm shopId={shop.id} defaultNumber={shop.pet_license_number ?? ""} />
      </section>
    </>
  );
}

export default function SellerSettingsPage(props: PageProps<"/seller/settings">) {
  return (
    <>
      <h1 className="text-3xl font-bold">ตั้งค่าร้าน</h1>
      <Suspense fallback={<p className="text-muted-foreground">กำลังโหลด…</p>}>
        <Settings searchParams={props.searchParams} />
      </Suspense>
    </>
  );
}
