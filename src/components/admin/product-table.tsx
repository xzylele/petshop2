import Image from "next/image";
import Link from "next/link";
import { ImageOff } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { buttonVariants } from "@/components/ui/button";
import { formatPrice } from "@/lib/format";
import { productImageUrl } from "@/lib/images";
import { createClient } from "@/lib/supabase/server";
import { cn } from "@/lib/utils";

type Row = {
  id: string;
  name: string;
  kind: "pet" | "supply";
  price_satang: number;
  stock: number;
  is_active: boolean;
  categories: { name: string } | null;
  shops: { name: string } | null;
  product_images: { storage_path: string; sort_order: number }[];
};

/** Products of one shop (seller), or of every shop with a shop column (admin). */
export async function ProductTable({ shopId, basePath }: { shopId?: string; basePath: string }) {
  const supabase = await createClient();
  // Staff see hidden products too (RLS)
  let query = supabase
    .from("products")
    .select("id, name, kind, price_satang, stock, is_active, categories(name), shops(name), product_images(storage_path, sort_order)")
    .order("created_at", { ascending: false });
  if (shopId) query = query.eq("shop_id", shopId);
  const { data, error } = await query.overrideTypes<Row[], { merge: false }>();

  if (error) return <p className="text-destructive">โหลดสินค้าไม่สำเร็จ: {error.message}</p>;
  if (!data.length) return <p className="rounded-xl border bg-card p-8 text-center text-muted-foreground">ยังไม่มีสินค้า</p>;

  return (
    <div className="overflow-x-auto rounded-xl border bg-card">
      <table className="w-full min-w-[720px] text-sm">
        <thead className="border-b text-left text-muted-foreground">
          <tr>
            <th className="p-3 font-medium">สินค้า</th>
            {!shopId && <th className="p-3 font-medium">ร้าน</th>}
            <th className="p-3 font-medium">ประเภท</th>
            <th className="p-3 text-right font-medium">ราคา</th>
            <th className="p-3 text-right font-medium">สต็อก</th>
            <th className="p-3 font-medium">สถานะ</th>
            <th className="p-3" />
          </tr>
        </thead>
        <tbody className="divide-y">
          {data.map((p) => {
            const cover = [...p.product_images].sort((a, b) => a.sort_order - b.sort_order)[0];
            return (
              <tr key={p.id}>
                <td className="p-3">
                  <div className="flex items-center gap-3">
                    <div className="relative size-12 shrink-0 overflow-hidden rounded-lg bg-picture">
                      {cover ? (
                        <Image src={productImageUrl(cover.storage_path)} alt="" fill sizes="48px" className="object-cover" />
                      ) : (
                        <ImageOff className="absolute inset-0 m-auto size-5 text-primary/40" aria-label="ไม่มีรูป" />
                      )}
                    </div>
                    <div>
                      <p className="font-semibold">{p.name}</p>
                      <p className="text-xs text-muted-foreground">{p.categories?.name ?? "ไม่มีหมวด"}</p>
                    </div>
                  </div>
                </td>
                {!shopId && <td className="p-3">{p.shops?.name ?? "—"}</td>}
                <td className="p-3">{p.kind === "pet" ? "สัตว์เลี้ยง" : "อุปกรณ์"}</td>
                <td className="p-3 text-right tabular-nums">{formatPrice(p.price_satang)}</td>
                <td className="p-3 text-right tabular-nums">{p.stock}</td>
                <td className="p-3">
                  {p.is_active ? <Badge variant="secondary">แสดงในร้าน</Badge> : <Badge variant="outline">ซ่อน</Badge>}
                </td>
                <td className="p-3 text-right">
                  <Link href={`${basePath}/${p.id}`} className={cn(buttonVariants({ variant: "outline", size: "sm" }))}>
                    แก้ไข
                  </Link>
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}
