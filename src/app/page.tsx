import Link from "next/link";
import { Suspense } from "react";
import { SearchX } from "lucide-react";
import { CatalogToolbar, catalogHref } from "@/components/shop/catalog-toolbar";
import { HomeHero, HowToReserve } from "@/components/shop/home-hero";
import { ProductCard } from "@/components/shop/product-card";
import { SetupNotice } from "@/components/shop/setup-notice";
import { SORTS, filterProducts, getCategories, getProducts, type ProductKind, type SortKey } from "@/lib/catalog";
import { isSupabaseConfigured } from "@/lib/supabase/env";

const TITLES: Record<ProductKind, string> = {
  pet: "สัตว์เลี้ยง",
  supply: "อาหารและอุปกรณ์",
};

const one = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v)?.trim() || undefined;

async function Catalog({ searchParams }: { searchParams: PageProps<"/">["searchParams"] }) {
  const params = await searchParams;
  const kindParam = one(params.kind);
  const sortParam = one(params.sort);
  const state = {
    kind: kindParam === "pet" || kindParam === "supply" ? (kindParam as ProductKind) : undefined,
    category: one(params.category),
    q: one(params.q)?.slice(0, 100),
    sort: sortParam && sortParam in SORTS ? (sortParam as SortKey) : undefined,
  };

  const [{ products, schemaMissing }, categories] = await Promise.all([getProducts(state.kind), getCategories()]);
  const list = filterProducts(products, state);
  const category = categories.find((c) => c.slug === state.category);
  const browsing = Boolean(state.kind || state.category || state.q || state.sort);

  const grid = !isSupabaseConfigured ? (
    <SetupNotice reason="env" />
  ) : schemaMissing ? (
    <SetupNotice reason="migrations" />
  ) : list.length === 0 ? (
    <div className="space-y-3 rounded-xl border bg-card p-10 text-center">
      <SearchX className="mx-auto size-10 text-primary/40" aria-hidden />
      <p className="font-semibold">
        {state.q ? `ไม่พบสินค้าที่ตรงกับ “${state.q}”` : "ยังไม่มีสินค้าในหมวดนี้"}
      </p>
      {browsing && (
        <Link href={state.q ? catalogHref({ ...state, q: undefined }) : "/"} className="text-sm font-medium text-secondary-foreground underline">
          {state.q ? "ล้างคำค้นหา" : "ดูสินค้าทั้งหมด"}
        </Link>
      )}
    </div>
  ) : (
    <div className="grid grid-cols-2 gap-4 md:grid-cols-3 lg:grid-cols-4">
      {list.map((p) => (
        <ProductCard key={p.id} product={p} />
      ))}
    </div>
  );

  const toolbar = <CatalogToolbar state={state} categories={categories} />;

  // Browsing (filter, search or sort): just the list. Landing view: hero, list, how-to.
  if (browsing) {
    const title = category?.name ?? (state.kind ? TITLES[state.kind] : state.q ? "ผลการค้นหา" : "สินค้าทั้งหมด");
    return (
      <>
        <div className="mb-6 flex flex-wrap items-baseline justify-between gap-3">
          <h1 className="text-4xl font-bold">{title}</h1>
          {isSupabaseConfigured && !schemaMissing && (
            <p className="text-sm text-muted-foreground">
              {state.q && `ค้นหา “${state.q}” · `}
              {list.length} รายการ
            </p>
          )}
        </div>
        {toolbar}
        {grid}
      </>
    );
  }

  return (
    <>
      <HomeHero />
      <h2 className="mb-6 text-3xl font-bold">สินค้าทั้งหมด</h2>
      {toolbar}
      {grid}
      <HowToReserve />
    </>
  );
}

export default function HomePage(props: PageProps<"/">) {
  return (
    <Suspense fallback={<p className="text-muted-foreground">กำลังโหลดสินค้า…</p>}>
      <Catalog searchParams={props.searchParams} />
    </Suspense>
  );
}
