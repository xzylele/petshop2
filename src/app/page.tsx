import Link from "next/link";
import { Suspense } from "react";
import { SearchX } from "lucide-react";
import { io } from "next/cache";
import { CatalogToolbar } from "@/components/shop/catalog-toolbar";
import { HomeHero, HowToReserve } from "@/components/shop/home-hero";
import { ProductCard } from "@/components/shop/product-card";
import { SetupNotice } from "@/components/shop/setup-notice";
import { getCategories, getProducts, type ProductKind } from "@/lib/catalog";
import { activeFilterCount, catalogHref, filterOptions, filterProducts, parseCatalogState } from "@/lib/catalog-filters";
import { isSupabaseConfigured } from "@/lib/supabase/env";

const TITLES: Record<ProductKind, string> = {
  pet: "สัตว์เลี้ยง",
  supply: "อาหารและอุปกรณ์",
};

/** Today, for pet ages. After io(): the time is read per request, not baked into a prerender. */
async function now() {
  await io();
  return Date.now();
}

async function Catalog({ searchParams }: { searchParams: PageProps<"/">["searchParams"] }) {
  const state = parseCatalogState(await searchParams);

  const [{ products, schemaMissing }, categories, today] = await Promise.all([getProducts(state.kind), getCategories(), now()]);
  const list = filterProducts(products, state, today);
  const category = categories.find((c) => c.slug === state.category);
  const filtered = activeFilterCount(state) > 0;
  const browsing = Boolean(state.kind || state.category || state.q || state.sort || filtered);

  const grid = !isSupabaseConfigured ? (
    <SetupNotice reason="env" />
  ) : schemaMissing ? (
    <SetupNotice reason="migrations" />
  ) : list.length === 0 ? (
    <div className="space-y-3 rounded-xl border bg-card p-10 text-center">
      <SearchX className="mx-auto size-10 text-primary/40" aria-hidden />
      <p className="font-semibold">
        {state.q ? `ไม่พบสินค้าที่ตรงกับ “${state.q}”` : filtered ? "ไม่มีสินค้าที่ตรงกับตัวกรอง" : "ยังไม่มีสินค้าในหมวดนี้"}
      </p>
      {browsing && (
        <Link
          href={
            state.q
              ? catalogHref({ ...state, q: undefined })
              : filtered
                ? catalogHref({ kind: state.kind, category: state.category, sort: state.sort })
                : "/"
          }
          className="text-sm font-medium text-secondary-foreground underline"
        >
          {state.q ? "ล้างคำค้นหา" : filtered ? "ล้างตัวกรอง" : "ดูสินค้าทั้งหมด"}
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

  const toolbar = <CatalogToolbar state={state} categories={categories} options={filterOptions(products)} />;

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
