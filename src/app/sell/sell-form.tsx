"use client";

import Link from "next/link";
import { useState, useTransition } from "react";
import { zodResolver } from "@hookform/resolvers/zod";
import { useForm } from "react-hook-form";
import { toast } from "sonner";
import { ShopFields } from "@/components/seller/shop-fields";
import { Button } from "@/components/ui/button";
import { shopSchema, type ShopInput } from "@/lib/validations/shop";
import { createShop } from "./actions";

export function SellForm() {
  const [pending, startTransition] = useTransition();
  const form = useForm<ShopInput>({ resolver: zodResolver(shopSchema), defaultValues: { shipping_fee: 50 } });
  // Kept outside the shop fields, which the settings page reuses; the server checks it again
  const [agree, setAgree] = useState(false);
  const [agreeError, setAgreeError] = useState<string | null>(null);

  const onSubmit = form.handleSubmit((values) => {
    if (!agree) {
      setAgreeError("กรุณาอ่านและยอมรับข้อตกลงร้านค้า");
      return;
    }
    startTransition(async () => {
      // Redirects on success
      const result = await createShop({ ...values, agree });
      if (result && !result.ok) toast.error(result.error);
    });
  });

  return (
    <form onSubmit={onSubmit} noValidate className="space-y-6 rounded-xl border bg-card p-6">
      <ShopFields form={form} />
      <div className="space-y-1">
        <label className="flex items-start gap-3 rounded-lg border bg-background p-4 text-sm leading-relaxed">
          <input
            type="checkbox"
            checked={agree}
            onChange={(e) => {
              setAgree(e.target.checked);
              if (e.target.checked) setAgreeError(null);
            }}
            aria-invalid={agreeError ? true : undefined}
            aria-describedby={agreeError ? "agree-error" : undefined}
            className="mt-0.5 size-4 shrink-0 accent-primary"
          />
          <span>
            ฉันอ่านและยอมรับ{" "}
            <Link href="/seller-agreement" target="_blank" className="font-medium underline">
              ข้อตกลงร้านค้า
            </Link>{" "}
            รวมถึงการดูแลสัตว์ ข้อมูลลูกค้า และการรับเงินผ่านแพลตฟอร์ม
          </span>
        </label>
        {agreeError && (
          <p id="agree-error" role="alert" className="text-sm text-destructive">
            {agreeError}
          </p>
        )}
      </div>
      <Button type="submit" size="lg" disabled={pending} className="w-full sm:w-auto">
        {pending ? "กำลังส่งใบสมัคร…" : "ส่งใบสมัครเปิดร้าน"}
      </Button>
    </form>
  );
}
