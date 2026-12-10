"use client";

import { useState, useTransition } from "react";
import { openComplaint } from "@/app/complaints/actions";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { TOPICS } from "@/lib/complaint-labels";

export type OrderOption = { id: string; label: string };

const selectClass =
  "h-10 w-full rounded-lg border border-input bg-background px-3 text-[15px] outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50";

export function NewComplaintForm({ orders, defaultOrderId }: { orders: OrderOption[]; defaultOrderId?: string }) {
  const [f, setF] = useState({
    topic: "",
    orderId: orders.some((o) => o.id === defaultOrderId) ? defaultOrderId! : "",
    subject: "",
    body: "",
  });
  const [error, setError] = useState<string>();
  const [pending, startTransition] = useTransition();
  const set = (patch: Partial<typeof f>) => setF((x) => ({ ...x, ...patch }));

  return (
    <form
      noValidate
      className="space-y-5 rounded-xl border bg-card p-6"
      onSubmit={(e) => {
        e.preventDefault();
        startTransition(async () => {
          // Success redirects to the new complaint's page
          const result = await openComplaint(f);
          if (result && !result.ok) setError(result.error);
        });
      }}
    >
      <div className="grid gap-5 sm:grid-cols-2">
        <div className="space-y-1.5">
          <Label htmlFor="c-topic">หัวข้อ</Label>
          <select id="c-topic" className={selectClass} value={f.topic} onChange={(e) => set({ topic: e.target.value })}>
            <option value="" disabled>เลือกหัวข้อ</option>
            {Object.entries(TOPICS).map(([k, label]) => (
              <option key={k} value={k}>{label}</option>
            ))}
          </select>
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="c-order">เกี่ยวกับคำสั่งซื้อ</Label>
          <select id="c-order" className={selectClass} value={f.orderId} onChange={(e) => set({ orderId: e.target.value })}>
            <option value="">ไม่เกี่ยวกับคำสั่งซื้อ</option>
            {orders.map((o) => (
              <option key={o.id} value={o.id}>{o.label}</option>
            ))}
          </select>
          <p className="text-xs text-muted-foreground">เลือกคำสั่งซื้อ ร้านที่เกี่ยวข้องจะเห็นเรื่องนี้และตอบได้ด้วย</p>
        </div>
      </div>
      <div className="space-y-1.5">
        <Label htmlFor="c-subject">หัวเรื่อง</Label>
        <Input id="c-subject" maxLength={150} value={f.subject} placeholder="เช่น ยังไม่ได้รับอาหารแมวที่สั่ง" onChange={(e) => set({ subject: e.target.value })} />
      </div>
      <div className="space-y-1.5">
        <Label htmlFor="c-body">รายละเอียด</Label>
        <textarea
          id="c-body"
          rows={6}
          maxLength={3000}
          value={f.body}
          placeholder="เล่าว่าเกิดอะไรขึ้น เมื่อไร และอยากให้ช่วยอย่างไร"
          onChange={(e) => set({ body: e.target.value })}
          className="w-full rounded-lg border border-input bg-background px-3 py-2 text-[15px] outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50"
        />
        <p className="text-xs text-muted-foreground">ห้ามใส่เลขบัญชี รหัสผ่าน หรือข้อมูลบัตร</p>
      </div>
      <div className="flex flex-wrap items-center gap-3">
        <Button type="submit" disabled={pending}>{pending ? "กำลังส่ง…" : "ส่งเรื่อง"}</Button>
        {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
      </div>
    </form>
  );
}
