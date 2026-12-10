"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { zodResolver } from "@hookform/resolvers/zod";
import { get, useForm, useWatch, type FieldPath } from "react-hook-form";
import { toast } from "sonner";
import { saveProduct } from "@/app/admin/products/actions";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { slugify } from "@/lib/slug";
import { productSchema, type ProductInput } from "@/lib/validations/product";

export type CategoryOption = { id: string; name: string; kind: "pet" | "supply" };

const numberOrUndefined = (v: unknown) => (v === "" || v === null || v === undefined ? undefined : Number(v));

const selectClass =
  "h-10 w-full rounded-lg border border-input bg-background px-3 text-sm outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50";
const textareaClass =
  "min-h-24 w-full rounded-lg border border-input bg-background px-3 py-2 text-sm outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50";

export type ShopOption = { id: string; name: string; canSellPets: boolean };

export function ProductForm({
  productId,
  defaultValues,
  categories,
  basePath,
  canSellPets,
  shops,
  hasVariants = false,
}: {
  productId: string | null;
  defaultValues: Partial<ProductInput>;
  categories: CategoryOption[];
  /** Where the product pages live: /admin/products or /seller/products */
  basePath: string;
  /** Seller's shop may list pets (license approved). Ignored when `shops` is given. */
  canSellPets: boolean;
  /** Admin creating a product: pick which shop it belongs to */
  shops?: ShopOption[];
  /** Price and stock come from the product's options (the database works them out) */
  hasVariants?: boolean;
}) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const form = useForm<ProductInput>({
    resolver: zodResolver(productSchema),
    defaultValues: { kind: "supply", category_id: "", is_active: true, stock: 0, ...defaultValues },
    // Hidden pet fields are dropped when kind = supply
    shouldUnregister: true,
  });
  const { register, formState, setValue, getValues, control } = form;
  const errors = formState.errors;
  const kind = useWatch({ control, name: "kind" });
  const [shopId, setShopId] = useState(shops?.[0]?.id ?? "");
  const petsAllowed = shops ? (shops.find((s) => s.id === shopId)?.canSellPets ?? false) : canSellPets;

  const err = (name: FieldPath<ProductInput>) =>
    (get(errors, name) as { message?: string } | undefined)?.message;

  const field = (name: FieldPath<ProductInput>, label: string, input: React.ReactNode, hint?: string) => (
    <div className="space-y-1.5">
      <Label htmlFor={name}>{label}</Label>
      {input}
      {err(name) ? (
        <p className="text-sm text-destructive">{err(name)}</p>
      ) : (
        hint && <p className="text-xs text-muted-foreground">{hint}</p>
      )}
    </div>
  );

  const onSubmit = form.handleSubmit((values) => {
    startTransition(async () => {
      const result = await saveProduct(productId, values, shops ? shopId : undefined);
      if (!result.ok) {
        toast.error(result.error);
        return;
      }
      toast.success("บันทึกแล้ว");
      if (!productId) router.push(`${basePath}/${result.data.id}`);
      else router.refresh();
    });
  });

  return (
    <form onSubmit={onSubmit} noValidate className="space-y-6">
      <section className="grid gap-4 rounded-xl border bg-card p-6 sm:grid-cols-2">
        <h2 className="text-xl font-bold sm:col-span-2">ข้อมูลสินค้า</h2>

        <fieldset className="sm:col-span-2">
          <legend className="mb-2 text-sm font-medium">ประเภท</legend>
          <div className="flex flex-wrap gap-4">
            {(["supply", "pet"] as const).map((k) => (
              <label key={k} className="flex min-h-10 cursor-pointer items-center gap-2">
                <input
                  type="radio"
                  value={k}
                  disabled={k === "pet" && ((!petsAllowed && kind !== "pet") || hasVariants)}
                  {...register("kind")}
                  className="size-4 accent-primary"
                />
                {k === "pet" ? "สัตว์เลี้ยง (1 รายการ = 1 ตัว)" : "อาหาร / อุปกรณ์"}
              </label>
            ))}
          </div>
          {!petsAllowed && (
            <p className="mt-2 text-xs text-muted-foreground">
              {shops ? "ร้านนี้ยังไม่ได้รับอนุมัติใบอนุญาตค้าสัตว์" : "ขายสัตว์เลี้ยงได้หลังส่งใบอนุญาตค้าสัตว์และแอดมินอนุมัติ (ที่หน้าตั้งค่าร้าน)"}
            </p>
          )}
        </fieldset>

        {shops && !productId && (
          <div className="space-y-1.5 sm:col-span-2">
            <Label htmlFor="shop">ร้าน</Label>
            <select id="shop" className={selectClass} value={shopId} onChange={(e) => setShopId(e.target.value)}>
              {shops.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.name}
                </option>
              ))}
            </select>
          </div>
        )}

        {field(
          "name",
          "ชื่อสินค้า",
          <Input
            id="name"
            aria-invalid={!!err("name")}
            {...register("name", {
              onBlur: () => {
                if (!getValues("slug")) setValue("slug", slugify(getValues("name") ?? ""), { shouldValidate: true });
              },
            })}
          />,
        )}
        {field(
          "slug",
          "Slug (ใช้ในลิงก์)",
          <Input id="slug" aria-invalid={!!err("slug")} {...register("slug")} />,
          "เช่น shiba-inu-puppy ลิงก์จะเป็น /products/shiba-inu-puppy",
        )}
        {field(
          "category_id",
          "หมวดหมู่",
          <select id="category_id" className={selectClass} {...register("category_id")}>
            <option value="">ไม่ระบุ</option>
            {categories
              .filter((c) => c.kind === kind)
              .map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
          </select>,
        )}
        {field(
          "stock",
          kind === "pet" ? "สถานะ (1 = พร้อมขาย, 0 = มีเจ้าของแล้ว)" : "จำนวนในสต็อก",
          <Input
            id="stock"
            type="number"
            min={0}
            max={kind === "pet" ? 1 : undefined}
            step={1}
            inputMode="numeric"
            readOnly={hasVariants}
            aria-invalid={!!err("stock")}
            {...register("stock", { setValueAs: numberOrUndefined })}
          />,
          hasVariants ? "รวมจากทุกตัวเลือก แก้ที่ส่วน \"ตัวเลือกสินค้า\" ด้านล่าง" : undefined,
        )}
        <div className="sm:col-span-2">
          {field(
            "description",
            "รายละเอียด",
            <textarea id="description" className={textareaClass} rows={4} {...register("description")} />,
          )}
        </div>
      </section>

      <section className="grid gap-4 rounded-xl border bg-card p-6 sm:grid-cols-3">
        <h2 className="text-xl font-bold sm:col-span-3">ราคา (บาท)</h2>
        {field(
          "price",
          "ราคาขาย",
          <Input id="price" type="number" min={0} step="0.01" inputMode="decimal" readOnly={hasVariants} aria-invalid={!!err("price")} {...register("price", { setValueAs: numberOrUndefined })} />,
          hasVariants ? "ราคาต่ำสุดของตัวเลือก แก้ที่ส่วน \"ตัวเลือกสินค้า\"" : undefined,
        )}
        {field(
          "compare_at",
          "ราคาก่อนลด",
          <Input id="compare_at" type="number" min={0} step="0.01" inputMode="decimal" aria-invalid={!!err("compare_at")} {...register("compare_at", { setValueAs: numberOrUndefined })} />,
          "เว้นว่างถ้าไม่ได้ลดราคา",
        )}
        {kind === "pet" &&
          field(
            "deposit",
            "มัดจำเพื่อจอง",
            <Input id="deposit" type="number" min={0} step="0.01" inputMode="decimal" aria-invalid={!!err("deposit")} {...register("deposit", { setValueAs: numberOrUndefined })} />,
            "เว้นว่าง = ลูกค้าจ่ายเต็มจำนวนตอนจอง",
          )}
      </section>

      {kind === "pet" && (
        <section className="grid gap-4 rounded-xl border bg-card p-6 sm:grid-cols-2">
          <h2 className="text-xl font-bold sm:col-span-2">ข้อมูลสัตว์เลี้ยง</h2>
          {field("pet.species", "ชนิดสัตว์", <Input id="pet.species" placeholder="dog, cat, rabbit" aria-invalid={!!err("pet.species")} {...register("pet.species")} />)}
          {field("pet.breed", "สายพันธุ์", <Input id="pet.breed" {...register("pet.breed")} />)}
          {field(
            "pet.sex",
            "เพศ",
            <select id="pet.sex" className={selectClass} {...register("pet.sex")}>
              <option value="male">เพศผู้</option>
              <option value="female">เพศเมีย</option>
              <option value="unknown">ไม่ระบุ</option>
            </select>,
          )}
          {field("pet.birth_date", "วันเกิด", <Input id="pet.birth_date" type="date" {...register("pet.birth_date")} />)}
          {field("pet.color", "สี", <Input id="pet.color" {...register("pet.color")} />)}
          {field("pet.microchip_id", "เลขไมโครชิป", <Input id="pet.microchip_id" {...register("pet.microchip_id")} />)}
          <div className="flex flex-wrap gap-6 sm:col-span-2">
            <label className="flex min-h-10 cursor-pointer items-center gap-2">
              <input type="checkbox" className="size-4 accent-primary" {...register("pet.vaccinated")} />
              ฉีดวัคซีนครบตามวัย
            </label>
            <label className="flex min-h-10 cursor-pointer items-center gap-2">
              <input type="checkbox" className="size-4 accent-primary" {...register("pet.has_pedigree")} />
              มีใบเพ็ดดีกรี
            </label>
          </div>
          {field("pet.vaccine_notes", "รายละเอียดวัคซีน", <textarea id="pet.vaccine_notes" className={textareaClass} rows={2} {...register("pet.vaccine_notes")} />)}
          {field("pet.health_notes", "นิสัยและสุขภาพ", <textarea id="pet.health_notes" className={textareaClass} rows={2} {...register("pet.health_notes")} />)}
        </section>
      )}

      <div className="flex flex-wrap items-center justify-between gap-4 rounded-xl border bg-card p-6">
        <label className="flex min-h-10 cursor-pointer items-center gap-2">
          <input type="checkbox" className="size-4 accent-primary" {...register("is_active")} />
          แสดงสินค้านี้ในร้าน
        </label>
        <Button type="submit" size="lg" disabled={pending}>
          {pending ? "กำลังบันทึก…" : productId ? "บันทึกการแก้ไข" : "สร้างสินค้า แล้วไปเพิ่มรูป"}
        </Button>
      </div>
    </form>
  );
}
