"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { Plus, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { deleteVariant, saveVariant } from "@/app/admin/products/actions";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

export type Variant = { id: string; name: string; price_satang: number; stock: number; sort_order: number };

type Draft = { name: string; price: string; stock: string };

const toDraft = (v: Variant): Draft => ({ name: v.name, price: String(v.price_satang / 100), stock: String(v.stock) });
const EMPTY: Draft = { name: "", price: "", stock: "0" };
const toInput = (d: Draft) => ({
  name: d.name,
  price: d.price.trim() === "" ? undefined : Number(d.price),
  stock: d.stock.trim() === "" ? undefined : Number(d.stock),
});

/** Options of a supply (size, flavour…), each with its own price and stock. */
export function VariantManager({ productId, variants }: { productId: string; variants: Variant[] }) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [drafts, setDrafts] = useState<Record<string, Draft>>(() =>
    Object.fromEntries(variants.map((v) => [v.id, toDraft(v)])),
  );
  const [added, setAdded] = useState<Draft>(EMPTY);

  // New rows after a refresh get their draft; edited rows keep what was typed
  const draftOf = (v: Variant) => drafts[v.id] ?? toDraft(v);
  const setDraft = (id: string, patch: Partial<Draft>, v: Variant) =>
    setDrafts((d) => ({ ...d, [id]: { ...(d[id] ?? toDraft(v)), ...patch } }));

  function run(action: () => Promise<{ ok: boolean; error?: string }>, success: string, after?: () => void) {
    startTransition(async () => {
      const result = await action();
      if (!result.ok) toast.error(result.error ?? "ไม่สำเร็จ");
      else {
        toast.success(success);
        after?.();
        router.refresh();
      }
    });
  }

  const sorted = [...variants].sort((a, b) => a.sort_order - b.sort_order || a.name.localeCompare(b.name));
  const changed = (v: Variant) => JSON.stringify(draftOf(v)) !== JSON.stringify(toDraft(v));

  return (
    <section aria-labelledby="variants-title" className="space-y-4 rounded-xl border bg-card p-6">
      <div>
        <h2 id="variants-title" className="text-xl font-bold">ตัวเลือกสินค้า</h2>
        <p className="text-sm text-muted-foreground">
          เช่น ขนาด 1 kg / 3 kg หรือรสชาติ แต่ละตัวเลือกมีราคาและสต็อกของตัวเอง เมื่อมีตัวเลือก
          ราคาในหน้าร้านจะแสดงราคาต่ำสุด และสต็อกรวมคิดจากทุกตัวเลือก (ไม่เกิน 30 ตัวเลือก)
        </p>
      </div>

      <div className="overflow-x-auto">
        <table className="w-full min-w-[560px] text-sm">
          <thead className="text-left text-muted-foreground">
            <tr>
              <th className="pb-2 font-medium">ชื่อตัวเลือก</th>
              <th className="w-36 pb-2 font-medium">ราคา (บาท)</th>
              <th className="w-28 pb-2 font-medium">สต็อก</th>
              <th className="w-44 pb-2"><span className="sr-only">จัดการ</span></th>
            </tr>
          </thead>
          <tbody className="divide-y">
            {sorted.map((v) => {
              const d = draftOf(v);
              return (
                <tr key={v.id}>
                  <td className="py-2 pr-2">
                    <Input aria-label={`ชื่อตัวเลือก ${v.name}`} value={d.name} maxLength={60} onChange={(e) => setDraft(v.id, { name: e.target.value }, v)} />
                  </td>
                  <td className="py-2 pr-2">
                    <Input aria-label={`ราคา ${v.name}`} type="number" min={0} step="0.01" inputMode="decimal" value={d.price} onChange={(e) => setDraft(v.id, { price: e.target.value }, v)} />
                  </td>
                  <td className="py-2 pr-2">
                    <Input aria-label={`สต็อก ${v.name}`} type="number" min={0} step={1} inputMode="numeric" value={d.stock} onChange={(e) => setDraft(v.id, { stock: e.target.value }, v)} />
                  </td>
                  <td className="py-2">
                    <div className="flex justify-end gap-2">
                      <Button
                        type="button"
                        size="sm"
                        disabled={pending || !changed(v)}
                        onClick={() => run(() => saveVariant(productId, v.id, toInput(d)), "บันทึกตัวเลือกแล้ว")}
                      >
                        บันทึก
                      </Button>
                      <Button
                        type="button"
                        size="sm"
                        variant="outline"
                        aria-label={`ลบตัวเลือก ${v.name}`}
                        disabled={pending}
                        onClick={() => {
                          if (confirm(`ลบตัวเลือก "${v.name}"? คำสั่งซื้อเดิมยังเก็บชื่อตัวเลือกไว้`)) {
                            run(() => deleteVariant(productId, v.id), "ลบตัวเลือกแล้ว", () =>
                              setDrafts((d) => {
                                const rest = { ...d };
                                delete rest[v.id];
                                return rest;
                              }),
                            );
                          }
                        }}
                      >
                        <Trash2 aria-hidden />
                      </Button>
                    </div>
                  </td>
                </tr>
              );
            })}
            <tr>
              <td className="py-2 pr-2">
                <Input aria-label="ชื่อตัวเลือกใหม่" placeholder="เช่น 1 kg" value={added.name} maxLength={60} onChange={(e) => setAdded({ ...added, name: e.target.value })} />
              </td>
              <td className="py-2 pr-2">
                <Input aria-label="ราคาตัวเลือกใหม่" type="number" min={0} step="0.01" inputMode="decimal" placeholder="0.00" value={added.price} onChange={(e) => setAdded({ ...added, price: e.target.value })} />
              </td>
              <td className="py-2 pr-2">
                <Input aria-label="สต็อกตัวเลือกใหม่" type="number" min={0} step={1} inputMode="numeric" value={added.stock} onChange={(e) => setAdded({ ...added, stock: e.target.value })} />
              </td>
              <td className="py-2">
                <div className="flex justify-end">
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    disabled={pending || !added.name.trim() || !added.price.trim()}
                    onClick={() => run(() => saveVariant(productId, null, toInput(added)), "เพิ่มตัวเลือกแล้ว", () => setAdded(EMPTY))}
                  >
                    <Plus aria-hidden />
                    เพิ่มตัวเลือก
                  </Button>
                </div>
              </td>
            </tr>
          </tbody>
        </table>
      </div>
    </section>
  );
}
