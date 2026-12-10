"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { toast } from "sonner";
import { savePromptPay } from "@/app/admin/settings/actions";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

export function PromptPayForm({ id, name }: { id: string; name: string }) {
  const router = useRouter();
  const [ppId, setPpId] = useState(id);
  const [ppName, setPpName] = useState(name);
  const [pending, startTransition] = useTransition();

  return (
    <form
      className="space-y-4"
      onSubmit={(e) => {
        e.preventDefault();
        startTransition(async () => {
          const result = await savePromptPay(ppId, ppName);
          if (!result.ok) return void toast.error(result.error);
          toast.success("บันทึกแล้ว ลองสแกน QR ทดสอบด้วยแอปธนาคารก่อนเปิดขาย");
          router.refresh();
        });
      }}
    >
      <div className="space-y-2">
        <Label htmlFor="pp-id">เลขพร้อมเพย์</Label>
        <Input id="pp-id" inputMode="numeric" value={ppId} onChange={(e) => setPpId(e.target.value)} placeholder="เบอร์มือถือ หรือเลขบัตร/เลขผู้เสียภาษี 13 หลัก" required />
        <p className="text-xs text-muted-foreground">ลูกค้าทุกร้านโอนเข้าบัญชีนี้ แล้วคุณโอนต่อให้ร้านในหน้า “โอนเงินให้ร้าน”</p>
      </div>
      <div className="space-y-2">
        <Label htmlFor="pp-name">ชื่อบัญชี</Label>
        <Input id="pp-name" value={ppName} onChange={(e) => setPpName(e.target.value)} maxLength={100} placeholder="ตามที่แอปธนาคารแสดงตอนโอน" required />
        <p className="text-xs text-muted-foreground">แสดงใต้ QR ให้ลูกค้าเช็กว่าโอนถูกบัญชี</p>
      </div>
      <Button type="submit" disabled={pending}>{pending ? "กำลังบันทึก…" : "บันทึก"}</Button>
    </form>
  );
}
