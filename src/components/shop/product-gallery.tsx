"use client";

import Image from "next/image";
import { useState } from "react";
import { PawPrint } from "lucide-react";
import { productImageUrl } from "@/lib/images";

type GalleryImage = { storage_path: string; alt: string | null };

export function ProductGallery({ images, name }: { images: GalleryImage[]; name: string }) {
  const [active, setActive] = useState(0);
  const current = images[active];

  if (!current) {
    return (
      <div className="flex aspect-square items-center justify-center rounded-[1.5rem] bg-picture">
        <PawPrint className="size-20 text-primary/30" aria-hidden />
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-3">
      <div className="relative aspect-square overflow-hidden rounded-[1.5rem] bg-picture">
        <Image
          src={productImageUrl(current.storage_path)}
          alt={current.alt ?? name}
          fill
          priority
          sizes="(min-width: 768px) 560px, 100vw"
          className="object-cover"
        />
      </div>
      {images.length > 1 && (
        <div className="grid grid-cols-4 gap-3">
          {images.map((img, i) => (
            <button
              key={img.storage_path}
              type="button"
              onClick={() => setActive(i)}
              aria-label={`ดูรูปที่ ${i + 1}`}
              aria-current={i === active}
              className={`relative aspect-square overflow-hidden rounded-xl bg-picture ring-offset-2 ring-offset-background transition ${
                i === active ? "ring-2 ring-primary" : "opacity-80 hover:opacity-100"
              }`}
            >
              <Image src={productImageUrl(img.storage_path)} alt="" fill sizes="130px" className="object-cover" />
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
