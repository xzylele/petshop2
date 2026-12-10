import Form from "next/form";
import Link from "next/link";
import { Search, SlidersHorizontal, X } from "lucide-react";
import { FilterForm } from "@/components/shop/filter-form";
import type { Category } from "@/lib/catalog";
import {
  AGES,
  SEXES,
  SORTS,
  activeFilterChips,
  activeFilterCount,
  catalogHref,
  speciesLabel,
  type CatalogState,
  type SortKey,
  type filterOptions,
} from "@/lib/catalog-filters";
import { cn } from "@/lib/utils";

const chip = (active: boolean) =>
  cn(
    "rounded-full border px-4 py-1.5 text-sm font-medium whitespace-nowrap transition-colors",
    active ? "border-deep bg-deep text-deep-foreground" : "border-line bg-card hover:bg-secondary",
  );

const field = "h-10 w-full rounded-lg border border-input bg-background px-3 text-sm outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50";
const check = "flex items-center gap-2 text-sm";

/** Hidden inputs that keep the parts of the state a form doesn't edit */
function Keep({ state, keys }: { state: CatalogState; keys: (keyof CatalogState)[] }) {
  return keys.map((k) => {
    const v = state[k];
    if (v === undefined || v === false || (k === "sort" && v === "new")) return null;
    const name = k === "inStock" ? "stock" : k;
    return <input key={k} type="hidden" name={name} value={v === true ? "1" : String(v)} />;
  });
}

export function CatalogToolbar({
  state,
  categories,
  options,
}: {
  state: CatalogState;
  categories: Category[];
  options: ReturnType<typeof filterOptions>;
}) {
  const shown = state.kind ? categories.filter((c) => c.kind === state.kind) : categories;
  const count = activeFilterCount(state);
  const chips = activeFilterChips(state);
  const petFilters = options.hasPets && state.kind !== "supply";

  return (
    <div className="mb-6 space-y-4">
      <div className="flex flex-wrap items-center gap-3">
        {/* key: reset the box when the URL's q changes (e.g. "clear search") */}
        <Form action="/" key={state.q ?? ""} className="relative min-w-60 flex-1" role="search">
          <Keep state={state} keys={["kind", "category", "sort", "min", "max", "inStock", "species", "sex", "age", "vaccinated", "pedigree", "province"]} />
          <Search className="pointer-events-none absolute top-1/2 left-4 size-4 -translate-y-1/2 text-muted-foreground" aria-hidden />
          <input
            type="search"
            name="q"
            defaultValue={state.q}
            maxLength={100}
            placeholder="ค้นหา เช่น ชิบะ, อาหารแมว, ชื่อร้าน"
            aria-label="ค้นหาสินค้า"
            className="h-11 w-full rounded-full border border-input bg-card pr-4 pl-10 text-[15px] outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50"
          />
        </Form>
        <nav aria-label="เรียงลำดับ" className="flex gap-1 overflow-x-auto rounded-full border border-line bg-card p-1 text-sm">
          {(Object.keys(SORTS) as SortKey[]).map((key) => (
            <Link
              key={key}
              href={catalogHref({ ...state, sort: key })}
              aria-current={(state.sort ?? "new") === key ? "true" : undefined}
              className={cn(
                "rounded-full px-3 py-1.5 whitespace-nowrap",
                (state.sort ?? "new") === key ? "bg-secondary font-semibold text-secondary-foreground" : "text-muted-foreground hover:text-foreground",
              )}
            >
              {SORTS[key]}
            </Link>
          ))}
        </nav>
      </div>

      {shown.length > 0 && (
        <nav aria-label="หมวดหมู่" className="-mx-4 flex gap-2 overflow-x-auto px-4 pb-1">
          <Link href={catalogHref({ ...state, category: undefined })} className={chip(!state.category)}>
            ทั้งหมด
          </Link>
          {shown.map((c) => (
            <Link
              key={c.id}
              href={catalogHref({ ...state, category: c.slug })}
              aria-current={state.category === c.slug ? "true" : undefined}
              className={chip(state.category === c.slug)}
            >
              {c.name}
            </Link>
          ))}
        </nav>
      )}

      <details className="group rounded-xl border bg-card">
        <summary className="flex cursor-pointer list-none items-center gap-2 px-4 py-3 text-sm font-semibold [&::-webkit-details-marker]:hidden">
          <SlidersHorizontal className="size-4" aria-hidden />
          ตัวกรอง
          {count > 0 && (
            <span className="rounded-full bg-deep px-2 py-0.5 text-xs text-deep-foreground">{count}</span>
          )}
          <span className="ml-auto text-xs font-normal text-muted-foreground group-open:hidden">กดเพื่อเปิด</span>
        </summary>

        {/* key: show the URL's values again after "clear" or removing a chip */}
        <FilterForm key={JSON.stringify(state)} className="space-y-5 border-t px-4 py-4">
          <Keep state={state} keys={["kind", "category", "q", "sort"]} />

          <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
            <fieldset className="space-y-2">
              <legend className="mb-2 text-sm font-medium">ช่วงราคา (บาท)</legend>
              <div className="flex items-center gap-2">
                <input type="number" name="min" min={0} step={1} inputMode="numeric" defaultValue={state.min} placeholder="ต่ำสุด" aria-label="ราคาต่ำสุด" className={field} />
                <span aria-hidden>–</span>
                <input type="number" name="max" min={0} step={1} inputMode="numeric" defaultValue={state.max} placeholder="สูงสุด" aria-label="ราคาสูงสุด" className={field} />
              </div>
              <label className={check}>
                <input type="checkbox" name="stock" value="1" defaultChecked={state.inStock} className="size-4 accent-primary" />
                มีของพร้อมส่ง
              </label>
            </fieldset>

            {options.provinces.length > 0 && (
              <div className="space-y-2 text-sm">
                <label htmlFor="f-province" className="block font-medium">จังหวัดของร้าน</label>
                <select id="f-province" name="province" defaultValue={state.province ?? ""} className={field}>
                  <option value="">ทุกจังหวัด</option>
                  {options.provinces.map((p) => (
                    <option key={p} value={p}>{p}</option>
                  ))}
                </select>
              </div>
            )}

            {petFilters && (
              <>
                <div className="space-y-2">
                  <div className="space-y-2 text-sm">
                    <label htmlFor="f-species" className="block font-medium">ชนิดสัตว์</label>
                    <select id="f-species" name="species" defaultValue={state.species ?? ""} className={field}>
                      <option value="">ทุกชนิด</option>
                      {options.species.map((s) => (
                        <option key={s} value={s}>{speciesLabel(s)}</option>
                      ))}
                    </select>
                  </div>
                  <div className="space-y-2 text-sm">
                    <label htmlFor="f-sex" className="block font-medium">เพศ</label>
                    <select id="f-sex" name="sex" defaultValue={state.sex ?? ""} className={field}>
                      <option value="">ไม่ระบุ</option>
                      {Object.entries(SEXES).map(([k, v]) => (
                        <option key={k} value={k}>{v}</option>
                      ))}
                    </select>
                  </div>
                </div>

                <div className="space-y-2">
                  <div className="space-y-2 text-sm">
                    <label htmlFor="f-age" className="block font-medium">อายุ</label>
                    <select id="f-age" name="age" defaultValue={state.age ?? ""} className={field}>
                      <option value="">ทุกช่วงอายุ</option>
                      {Object.entries(AGES).map(([k, v]) => (
                        <option key={k} value={k}>{v.label}</option>
                      ))}
                    </select>
                  </div>
                  <label className={check}>
                    <input type="checkbox" name="vaccinated" value="1" defaultChecked={state.vaccinated} className="size-4 accent-primary" />
                    ฉีดวัคซีนแล้ว
                  </label>
                  <label className={check}>
                    <input type="checkbox" name="pedigree" value="1" defaultChecked={state.pedigree} className="size-4 accent-primary" />
                    มีใบเพ็ดดีกรี
                  </label>
                </div>
              </>
            )}
          </div>

          {petFilters && (
            <p className="text-xs text-muted-foreground">ตัวกรองชนิด เพศ อายุ วัคซีน และเพ็ดดีกรี จะแสดงเฉพาะสัตว์เลี้ยง</p>
          )}

          <div className="flex flex-wrap items-center gap-3">
            <button
              type="submit"
              className="h-10 rounded-full bg-primary px-5 text-sm font-semibold text-primary-foreground hover:bg-primary/90 focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:outline-none"
            >
              ใช้ตัวกรอง
            </button>
            {count > 0 && (
              <Link
                href={catalogHref({ kind: state.kind, category: state.category, q: state.q, sort: state.sort })}
                className="text-sm font-medium text-secondary-foreground underline"
              >
                ล้างตัวกรองทั้งหมด
              </Link>
            )}
          </div>
        </FilterForm>
      </details>

      {chips.length > 0 && (
        <ul className="flex flex-wrap gap-2" aria-label="ตัวกรองที่ใช้อยู่">
          {chips.map((c) => (
            <li key={c.label}>
              <Link
                href={c.href}
                className="inline-flex items-center gap-1.5 rounded-full border border-line bg-secondary px-3 py-1 text-sm text-secondary-foreground hover:bg-secondary/70"
              >
                {c.label}
                <X className="size-3.5" aria-label="เอาตัวกรองนี้ออก" />
              </Link>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
