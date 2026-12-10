import type { Metadata } from "next";
import { Suspense } from "react";
import { PromptPayForm } from "@/components/admin/promptpay-form";
import { getPaymentSettings } from "@/lib/payments/settings";

export const metadata: Metadata = { title: "ตั้งค่า" };

async function Settings() {
  const { promptpayId, promptpayName } = await getPaymentSettings();
  return <PromptPayForm id={promptpayId ?? ""} name={promptpayName ?? ""} />;
}

export default function AdminSettingsPage() {
  return (
    <>
      <h1 className="text-3xl font-bold">ตั้งค่า</h1>
      <section className="max-w-lg space-y-4 rounded-xl border bg-card p-6">
        <h2 className="text-xl font-bold">บัญชีรับเงินพร้อมเพย์</h2>
        <Suspense fallback={<p className="text-muted-foreground">กำลังโหลด…</p>}>
          <Settings />
        </Suspense>
      </section>
    </>
  );
}
