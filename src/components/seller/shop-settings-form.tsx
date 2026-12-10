"use client";

import { useRouter } from "next/navigation";
import { useTransition } from "react";
import { zodResolver } from "@hookform/resolvers/zod";
import { useForm } from "react-hook-form";
import { toast } from "sonner";
import { resubmitShop, updateShop } from "@/app/seller/actions";
import { Button } from "@/components/ui/button";
import { shopSchema, type ShopInput } from "@/lib/validations/shop";
import { ShopFields } from "./shop-fields";

export function ShopSettingsForm({ defaultValues, rejected }: { defaultValues: ShopInput; rejected: boolean }) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const form = useForm<ShopInput>({ resolver: zodResolver(shopSchema), defaultValues });

  const onSubmit = form.handleSubmit((values) =>
    startTransition(async () => {
      const result = await updateShop(values);
      if (!result.ok) return void toast.error(result.error);
      toast.success("บันทึกข้อมูลร้านแล้ว");
      router.refresh();
    }),
  );

  return (
    <form onSubmit={onSubmit} noValidate className="space-y-5">
      <ShopFields form={form} slugLocked />
      <div className="flex flex-wrap gap-3">
        <Button type="submit" disabled={pending}>
          {pending ? "กำลังบันทึก…" : "บันทึกข้อมูลร้าน"}
        </Button>
        {rejected && (
          <Button
            type="button"
            variant="outline"
            disabled={pending}
            onClick={() =>
              startTransition(async () => {
                const result = await resubmitShop();
                if (!result.ok) return void toast.error(result.error);
                toast.success("ส่งให้แอดมินตรวจอีกครั้งแล้ว");
                router.refresh();
              })
            }
          >
            ส่งตรวจอีกครั้ง
          </Button>
        )}
      </div>
    </form>
  );
}
