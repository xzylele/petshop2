"use client";

import Image from "next/image";
import { useRouter } from "next/navigation";
import { useRef, useState, useTransition } from "react";
import { ImagePlus, Star, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { addProductImage, deleteProductImage, setCoverImage } from "@/app/admin/products/actions";
import { Button } from "@/components/ui/button";
import { PRODUCT_IMAGES_BUCKET, productImageUrl } from "@/lib/images";
import { createClient } from "@/lib/supabase/client";

export type ProductImage = { id: string; storage_path: string; alt: string | null; sort_order: number };

const MAX_BYTES = 5 * 1024 * 1024;
const TYPES: Record<string, string> = { "image/jpeg": "jpg", "image/png": "png", "image/webp": "webp" };

export function ImageManager({ productId, productName, images }: { productId: string; productName: string; images: ProductImage[] }) {
  const router = useRouter();
  const inputRef = useRef<HTMLInputElement>(null);
  const [uploading, setUploading] = useState(0);
  const [pending, startTransition] = useTransition();

  async function upload(files: FileList) {
    const supabase = createClient();
    const list = Array.from(files);
    setUploading(list.length);

    for (const file of list) {
      const ext = TYPES[file.type];
      if (!ext) {
        toast.error(`${file.name}: รองรับเฉพาะ JPG, PNG, WebP`);
      } else if (file.size > MAX_BYTES) {
        toast.error(`${file.name}: ไฟล์ใหญ่เกิน 5 MB`);
      } else {
        // Uploaded straight from the browser; Storage RLS only lets admins write
        const path = `products/${productId}/${crypto.randomUUID()}.${ext}`;
        const { error } = await supabase.storage
          .from(PRODUCT_IMAGES_BUCKET)
          .upload(path, file, { contentType: file.type, cacheControl: "31536000" });
        if (error) {
          toast.error(`${file.name}: อัปโหลดไม่สำเร็จ (${error.message})`);
        } else {
          const result = await addProductImage(productId, path, productName);
          if (!result.ok) toast.error(result.error);
        }
      }
      setUploading((n) => n - 1);
    }

    if (inputRef.current) inputRef.current.value = "";
    router.refresh();
  }

  function run(action: () => Promise<{ ok: boolean; error?: string }>, success: string) {
    startTransition(async () => {
      const result = await action();
      if (!result.ok) toast.error(result.error ?? "ไม่สำเร็จ");
      else {
        toast.success(success);
        router.refresh();
      }
    });
  }

  const sorted = [...images].sort((a, b) => a.sort_order - b.sort_order);

  return (
    <section className="space-y-4 rounded-xl border bg-card p-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-xl font-bold">รูปสินค้า</h2>
          <p className="text-sm text-muted-foreground">รูปแรกคือรูปหลักที่แสดงในหน้าร้าน · JPG, PNG, WebP ไม่เกิน 5 MB</p>
        </div>
        <input
          ref={inputRef}
          type="file"
          accept="image/jpeg,image/png,image/webp"
          multiple
          className="sr-only"
          id="image-upload"
          onChange={(e) => e.target.files?.length && upload(e.target.files)}
        />
        <Button type="button" variant="outline" disabled={uploading > 0} onClick={() => inputRef.current?.click()}>
          <ImagePlus aria-hidden />
          {uploading > 0 ? `กำลังอัปโหลด (${uploading})…` : "อัปโหลดรูป"}
        </Button>
      </div>

      {sorted.length === 0 ? (
        <button
          type="button"
          onClick={() => inputRef.current?.click()}
          className="flex aspect-[4/1] w-full items-center justify-center rounded-lg border-2 border-dashed border-line text-muted-foreground hover:bg-secondary/50"
        >
          ยังไม่มีรูป กดเพื่ออัปโหลด
        </button>
      ) : (
        <ul className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-4">
          {sorted.map((img, i) => (
            <li key={img.id} className="overflow-hidden rounded-lg border bg-background">
              <div className="relative aspect-square bg-picture">
                <Image
                  src={productImageUrl(img.storage_path)}
                  alt={img.alt ?? ""}
                  fill
                  sizes="(min-width: 1024px) 220px, 45vw"
                  className="object-cover"
                />
                {i === 0 && (
                  <span className="absolute top-2 left-2 rounded-full bg-deep px-2.5 py-0.5 text-xs font-semibold text-deep-foreground">
                    รูปหลัก
                  </span>
                )}
              </div>
              <div className="flex justify-between gap-1 p-2">
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  disabled={pending || i === 0}
                  onClick={() => run(() => setCoverImage(productId, img.id), "ตั้งเป็นรูปหลักแล้ว")}
                >
                  <Star aria-hidden />
                  รูปหลัก
                </Button>
                <Button
                  type="button"
                  variant="ghost"
                  size="icon-sm"
                  aria-label="ลบรูปนี้"
                  disabled={pending}
                  onClick={() => {
                    if (confirm("ลบรูปนี้? กู้คืนไม่ได้")) run(() => deleteProductImage(img.id), "ลบรูปแล้ว");
                  }}
                >
                  <Trash2 aria-hidden />
                </Button>
              </div>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
