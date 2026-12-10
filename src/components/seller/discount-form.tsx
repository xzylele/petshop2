"use client";

import { useState, useTransition } from "react";
import { Plus } from "lucide-react";
import { toast } from "sonner";
import { createDiscount } from "@/app/seller/discounts/actions";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { discountSchema } from "@/lib/validations/discount";

const EMPTY = { code: "", kind: "percent" as "percent" | "fixed", value: "", min: "", max: "", limit: "", once: true, starts: "", ends: "" };
const num = (s: string) => (s.trim() === "" ? undefined : Number(s));

export function DiscountForm() {
  const [f, setF] = useState(EMPTY);
  const [error, setError] = useState<string>();
  const [pending, startTransition] = useTransition();
  const set = (patch: Partial<typeof EMPTY>) => setF((x) => ({ ...x, ...patch }));

  function submit(e: React.FormEvent) {
    e.preventDefault();
    const input = {
      code: f.code,
      kind: f.kind,
      value: num(f.value),
      min: num(f.min),
      max: f.kind === "percent" ? num(f.max) : undefined,
      limit: num(f.limit),
      once: f.once,
      starts: f.starts,
      ends: f.ends,
    };
    const checked = discountSchema.safeParse(input);
    if (!checked.success) {
      setError(checked.error.issues[0].message);
      return;
    }
    setError(undefined);
    startTransition(async () => {
      const result = await createDiscount(input);
      if (!result.ok) setError(result.error);
      else {
        toast.success(`สร้างโค้ด ${checked.data.code} แล้ว`);
        setF(EMPTY);
      }
    });
  }

  return (
    <form onSubmit={submit} noValidate className="grid gap-4 rounded-xl border bg-card p-6 sm:grid-cols-2 lg:grid-cols-4">
      <h2 className="text-xl font-bold sm:col-span-2 lg:col-span-4">สร้างโค้ดใหม่</h2>

      <div className="space-y-1.5">
        <Label htmlFor="d-code">โค้ด</Label>
        <Input
          id="d-code"
          value={f.code}
          maxLength={20}
          placeholder="SAVE10"
          autoCapitalize="characters"
          className="uppercase"
          onChange={(e) => set({ code: e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, "") })}
        />
        <p className="text-xs text-muted-foreground">A-Z และ 0-9, 3-20 ตัว</p>
      </div>

      <fieldset className="space-y-1.5">
        <legend className="text-sm font-medium">ประเภท</legend>
        <div className="flex gap-4 pt-1.5">
          {(["percent", "fixed"] as const).map((k) => (
            <label key={k} className="flex min-h-10 cursor-pointer items-center gap-2">
              <input type="radio" name="d-kind" checked={f.kind === k} onChange={() => set({ kind: k })} className="size-4 accent-primary" />
              {k === "percent" ? "ลดเป็น %" : "ลดเป็นบาท"}
            </label>
          ))}
        </div>
      </fieldset>

      <div className="space-y-1.5">
        <Label htmlFor="d-value">{f.kind === "percent" ? "ลดกี่ %" : "ลดกี่บาท"}</Label>
        <Input
          id="d-value"
          type="number"
          inputMode="decimal"
          min={0}
          max={f.kind === "percent" ? 90 : undefined}
          step={f.kind === "percent" ? 1 : "0.01"}
          value={f.value}
          onChange={(e) => set({ value: e.target.value })}
        />
      </div>

      {f.kind === "percent" && (
        <div className="space-y-1.5">
          <Label htmlFor="d-max">ลดสูงสุด (บาท)</Label>
          <Input id="d-max" type="number" inputMode="decimal" min={0} step="0.01" value={f.max} placeholder="ไม่จำกัด" onChange={(e) => set({ max: e.target.value })} />
        </div>
      )}

      <div className="space-y-1.5">
        <Label htmlFor="d-min">ยอดขั้นต่ำ (บาท)</Label>
        <Input id="d-min" type="number" inputMode="decimal" min={0} step="0.01" value={f.min} placeholder="ไม่มี" onChange={(e) => set({ min: e.target.value })} />
        <p className="text-xs text-muted-foreground">นับเฉพาะอาหารและอุปกรณ์ของร้านคุณ</p>
      </div>

      <div className="space-y-1.5">
        <Label htmlFor="d-limit">ใช้ได้ทั้งหมดกี่ครั้ง</Label>
        <Input id="d-limit" type="number" inputMode="numeric" min={1} step={1} value={f.limit} placeholder="ไม่จำกัด" onChange={(e) => set({ limit: e.target.value })} />
      </div>

      <div className="space-y-1.5">
        <Label htmlFor="d-starts">เริ่มใช้ได้</Label>
        <Input id="d-starts" type="date" value={f.starts} onChange={(e) => set({ starts: e.target.value })} />
        <p className="text-xs text-muted-foreground">เว้นว่าง = ใช้ได้ทันที</p>
      </div>

      <div className="space-y-1.5">
        <Label htmlFor="d-ends">ใช้ได้ถึง</Label>
        <Input id="d-ends" type="date" value={f.ends} onChange={(e) => set({ ends: e.target.value })} />
        <p className="text-xs text-muted-foreground">เว้นว่าง = ไม่หมดอายุ</p>
      </div>

      <label className="flex min-h-10 cursor-pointer items-center gap-2 sm:col-span-2">
        <input type="checkbox" checked={f.once} onChange={(e) => set({ once: e.target.checked })} className="size-4 accent-primary" />
        ลูกค้าแต่ละคนใช้ได้ครั้งเดียว
      </label>

      <div className="flex flex-wrap items-center gap-3 sm:col-span-2 lg:col-span-4">
        <Button type="submit" disabled={pending}>
          <Plus aria-hidden />
          {pending ? "กำลังสร้าง…" : "สร้างโค้ด"}
        </Button>
        {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
        <p className="text-xs text-muted-foreground sm:ml-auto">
          ส่วนลดหักจากยอดที่ร้านได้รับ ใช้ลดได้เฉพาะอาหารและอุปกรณ์ ไม่รวมสัตว์เลี้ยงและค่าส่ง
        </p>
      </div>
    </form>
  );
}
