"use client";

import { get, type UseFormReturn } from "react-hook-form";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { slugify } from "@/lib/slug";
import type { ShopInput } from "@/lib/validations/shop";

const textareaClass =
  "min-h-24 w-full rounded-lg border border-input bg-background px-3 py-2 text-sm outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50";

/** Shop details used by both the application form and shop settings. */
export function ShopFields({ form, slugLocked }: { form: UseFormReturn<ShopInput>; slugLocked?: boolean }) {
  const { register, formState, getValues, setValue } = form;
  const err = (name: keyof ShopInput) => (get(formState.errors, name) as { message?: string } | undefined)?.message;

  const field = (name: keyof ShopInput, label: string, input: React.ReactNode, hint?: string) => (
    <div className="space-y-1.5">
      <Label htmlFor={`shop-${name}`}>{label}</Label>
      {input}
      {err(name) ? (
        <p className="text-sm text-destructive">{err(name)}</p>
      ) : (
        hint && <p className="text-xs text-muted-foreground">{hint}</p>
      )}
    </div>
  );

  return (
    <div className="grid gap-4 sm:grid-cols-2">
      {field(
        "name",
        "ชื่อร้าน",
        <Input
          id="shop-name"
          aria-invalid={!!err("name")}
          {...register("name", {
            onBlur: () => {
              if (!slugLocked && !getValues("slug")) setValue("slug", slugify(getValues("name") ?? ""), { shouldValidate: true });
            },
          })}
        />,
      )}
      {field(
        "slug",
        "ลิงก์ร้าน",
        <Input id="shop-slug" aria-invalid={!!err("slug")} readOnly={slugLocked} {...register("slug")} />,
        slugLocked ? "เปลี่ยนไม่ได้หลังเปิดร้าน" : "ภาษาอังกฤษตัวเล็ก เช่น happy-paws → /shops/happy-paws",
      )}
      {field(
        "phone",
        "เบอร์โทรร้าน",
        <Input id="shop-phone" type="tel" inputMode="tel" autoComplete="tel" placeholder="0812345678" aria-invalid={!!err("phone")} {...register("phone")} />,
        "ลูกค้าและแอดมินใช้ติดต่อร้าน",
      )}
      {field("province", "จังหวัด", <Input id="shop-province" aria-invalid={!!err("province")} {...register("province")} />)}
      {field(
        "shipping_fee",
        "ค่าจัดส่งต่อคำสั่งซื้อ (บาท)",
        <Input
          id="shop-shipping_fee"
          type="number"
          min={0}
          step="1"
          inputMode="decimal"
          aria-invalid={!!err("shipping_fee")}
          {...register("shipping_fee", { setValueAs: (v) => (v === "" ? undefined : Number(v)) })}
        />,
        "คิดครั้งเดียวต่อคำสั่งซื้อที่มีอาหาร/อุปกรณ์ · 0 = ส่งฟรี",
      )}
      <div className="sm:col-span-2">
        {field("description", "แนะนำร้าน", <textarea id="shop-description" rows={3} className={textareaClass} {...register("description")} />)}
      </div>
    </div>
  );
}
