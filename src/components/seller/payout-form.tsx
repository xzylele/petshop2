"use client";

import { useTransition } from "react";
import { zodResolver } from "@hookform/resolvers/zod";
import { get, useForm } from "react-hook-form";
import { toast } from "sonner";
import { savePayoutAccount } from "@/app/seller/actions";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { THAI_BANKS, payoutSchema, type PayoutInput } from "@/lib/validations/shop";

const selectClass =
  "h-10 w-full rounded-lg border border-input bg-background px-3 text-sm outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50";

export function PayoutForm({ defaultValues }: { defaultValues?: PayoutInput }) {
  const [pending, startTransition] = useTransition();
  const form = useForm<PayoutInput>({ resolver: zodResolver(payoutSchema), defaultValues });
  const { register, formState } = form;
  const err = (name: keyof PayoutInput) => (get(formState.errors, name) as { message?: string } | undefined)?.message;

  const onSubmit = form.handleSubmit((values) =>
    startTransition(async () => {
      const result = await savePayoutAccount(values);
      if (!result.ok) return void toast.error(result.error);
      toast.success("บันทึกบัญชีรับเงินแล้ว");
    }),
  );

  return (
    <form onSubmit={onSubmit} noValidate className="space-y-4">
      <div className="grid gap-4 sm:grid-cols-3">
        <div className="space-y-1.5">
          <Label htmlFor="bank_name">ธนาคาร</Label>
          <select id="bank_name" className={selectClass} aria-invalid={!!err("bank_name")} {...register("bank_name")}>
            <option value="">เลือกธนาคาร</option>
            {THAI_BANKS.map((b) => (
              <option key={b} value={b}>
                {b}
              </option>
            ))}
          </select>
          {err("bank_name") && <p className="text-sm text-destructive">{err("bank_name")}</p>}
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="account_name">ชื่อบัญชี</Label>
          <Input id="account_name" aria-invalid={!!err("account_name")} {...register("account_name")} />
          {err("account_name") && <p className="text-sm text-destructive">{err("account_name")}</p>}
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="account_number">เลขบัญชี</Label>
          <Input id="account_number" inputMode="numeric" autoComplete="off" aria-invalid={!!err("account_number")} {...register("account_number")} />
          {err("account_number") && <p className="text-sm text-destructive">{err("account_number")}</p>}
        </div>
      </div>
      <Button type="submit" variant="outline" disabled={pending}>
        {pending ? "กำลังบันทึก…" : "บันทึกบัญชีรับเงิน"}
      </Button>
    </form>
  );
}
