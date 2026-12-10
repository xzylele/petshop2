"use client";

import { useRouter } from "next/navigation";
import { useRef, useState, useTransition } from "react";
import { ImageUp } from "lucide-react";
import { toast } from "sonner";
import { submitSlip } from "@/app/checkout/actions";
import { Button } from "@/components/ui/button";
import { PAYMENT_SLIPS_BUCKET } from "@/lib/images";
import { createClient } from "@/lib/supabase/client";

const TYPES = { "image/jpeg": "jpg", "image/png": "png", "image/webp": "webp" } as const;
const MAX_BYTES = 5 * 1024 * 1024;

/** Uploads the slip straight to storage (own folder only), then attaches it to the checkout. */
export function SlipUpload({ userId, checkoutId }: { userId: string; checkoutId: string }) {
  const router = useRouter();
  const input = useRef<HTMLInputElement>(null);
  const [file, setFile] = useState<File | null>(null);
  const [preview, setPreview] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  function pick(f: File | undefined) {
    if (!f) return;
    if (!(f.type in TYPES)) return void toast.error("ใช้ไฟล์รูป JPG, PNG หรือ WEBP");
    if (f.size > MAX_BYTES) return void toast.error("ไฟล์ใหญ่เกิน 5 MB");
    if (preview) URL.revokeObjectURL(preview);
    setFile(f);
    setPreview(URL.createObjectURL(f));
  }

  function send() {
    if (!file) return;
    startTransition(async () => {
      const ext = TYPES[file.type as keyof typeof TYPES];
      const path = `${userId}/${checkoutId}/${crypto.randomUUID()}.${ext}`;
      const { error } = await createClient().storage.from(PAYMENT_SLIPS_BUCKET).upload(path, file, { contentType: file.type });
      if (error) return void toast.error("อัปโหลดสลิปไม่สำเร็จ ลองใหม่อีกครั้ง");
      const result = await submitSlip(checkoutId, path);
      if (!result.ok) return void toast.error(result.error);
      toast.success("ส่งสลิปแล้ว รอร้านตรวจสอบ");
      router.refresh();
    });
  }

  return (
    <div className="space-y-3">
      <input
        ref={input}
        type="file"
        accept="image/jpeg,image/png,image/webp"
        className="sr-only"
        aria-label="เลือกรูปสลิป"
        onChange={(e) => pick(e.target.files?.[0])}
      />
      {preview ? (
        // eslint-disable-next-line @next/next/no-img-element -- local preview of the chosen file
        <img src={preview} alt="สลิปที่เลือก" className="mx-auto max-h-72 rounded-lg border object-contain" />
      ) : null}
      <div className="flex flex-wrap gap-2">
        <Button type="button" variant={file ? "outline" : "default"} onClick={() => input.current?.click()} disabled={pending}>
          <ImageUp aria-hidden />
          {file ? "เปลี่ยนรูป" : "เลือกรูปสลิป"}
        </Button>
        {file && (
          <Button type="button" onClick={send} disabled={pending}>
            {pending ? "กำลังส่ง…" : "ส่งสลิป"}
          </Button>
        )}
      </div>
    </div>
  );
}
