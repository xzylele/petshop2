"use client";

import { useRouter } from "next/navigation";
import { useRef, useState } from "react";
import { FileUp } from "lucide-react";
import { toast } from "sonner";
import { saveLicense } from "@/app/seller/actions";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { SHOP_DOCUMENTS_BUCKET } from "@/lib/images";
import { createClient } from "@/lib/supabase/client";

const MAX_BYTES = 5 * 1024 * 1024;
const TYPES: Record<string, string> = { "application/pdf": "pdf", "image/jpeg": "jpg", "image/png": "png" };

/** Upload the animal-trading license; it goes to a private bucket and waits for an admin. */
export function LicenseForm({ shopId, defaultNumber }: { shopId: string; defaultNumber: string }) {
  const router = useRouter();
  const fileRef = useRef<HTMLInputElement>(null);
  const [number, setNumber] = useState(defaultNumber);
  const [busy, setBusy] = useState(false);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    const file = fileRef.current?.files?.[0];
    if (number.trim().length < 3) return void toast.error("กรอกเลขที่ใบอนุญาต");
    if (!file) return void toast.error("เลือกไฟล์ใบอนุญาต");
    const ext = TYPES[file.type];
    if (!ext) return void toast.error("รองรับ PDF, JPG, PNG");
    if (file.size > MAX_BYTES) return void toast.error("ไฟล์ใหญ่เกิน 5 MB");

    setBusy(true);
    try {
      const path = `${shopId}/license-${crypto.randomUUID()}.${ext}`;
      const { error } = await createClient().storage.from(SHOP_DOCUMENTS_BUCKET).upload(path, file, { contentType: file.type });
      if (error) return void toast.error(`อัปโหลดไม่สำเร็จ (${error.message})`);
      const result = await saveLicense(number, path);
      if (!result.ok) return void toast.error(result.error);
      toast.success("ส่งใบอนุญาตแล้ว รอแอดมินตรวจ");
      if (fileRef.current) fileRef.current.value = "";
      router.refresh();
    } finally {
      setBusy(false);
    }
  }

  return (
    <form onSubmit={submit} className="space-y-4">
      <div className="grid gap-4 sm:grid-cols-2">
        <div className="space-y-1.5">
          <Label htmlFor="license-number">เลขที่ใบอนุญาตค้าสัตว์</Label>
          <Input id="license-number" value={number} maxLength={100} onChange={(e) => setNumber(e.target.value)} />
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="license-file">ไฟล์ใบอนุญาต (PDF, JPG, PNG ไม่เกิน 5 MB)</Label>
          <Input id="license-file" ref={fileRef} type="file" accept="application/pdf,image/jpeg,image/png" />
        </div>
      </div>
      <Button type="submit" variant="outline" disabled={busy}>
        <FileUp aria-hidden />
        {busy ? "กำลังส่ง…" : "ส่งใบอนุญาตให้ตรวจ"}
      </Button>
    </form>
  );
}
