import Form from "next/form";
import Link from "next/link";
import { Search } from "lucide-react";
import { SORTS, type Category, type ProductKind, type SortKey } from "@/lib/catalog";
import { cn } from "@/lib/utils";

type State = { kind?: ProductKind; category?: string; q?: string; sort?: SortKey };

/** Builds a catalog URL, dropping empty values (and the default sort). */
export function catalogHref(state: State) {
  const params = new URLSearchParams();
  if (state.kind) params.set("kind", state.kind);
  if (state.category) params.set("category", state.category);
  if (state.q) params.set("q", state.q);
  if (state.sort && state.sort !== "new") params.set("sort", state.sort);
  const qs = params.toString();
  return qs ? `/?${qs}` : "/";
}

const chip = (active: boolean) =>
  cn(
    "rounded-full border px-4 py-1.5 text-sm font-medium whitespace-nowrap transition-colors",
    active ? "border-deep bg-deep text-deep-foreground" : "border-line bg-card hover:bg-secondary",
  );

export function CatalogToolbar({ state, categories }: { state: State; categories: Category[] }) {
  const shown = state.kind ? categories.filter((c) => c.kind === state.kind) : categories;

  return (
    <div className="mb-6 space-y-4">
      <div className="flex flex-wrap items-center gap-3">
        {/* key: reset the box when the URL's q changes (e.g. "clear search") */}
        <Form action="/" key={state.q ?? ""} className="relative min-w-60 flex-1" role="search">
          {state.kind && <input type="hidden" name="kind" value={state.kind} />}
          {state.category && <input type="hidden" name="category" value={state.category} />}
          {state.sort && state.sort !== "new" && <input type="hidden" name="sort" value={state.sort} />}
          <Search className="pointer-events-none absolute top-1/2 left-4 size-4 -translate-y-1/2 text-muted-foreground" aria-hidden />
          <input
            type="search"
            name="q"
            defaultValue={state.q}
            maxLength={100}
            placeholder="ค้นหา เช่น ชิบะ, อาหารแมว, ที่นอน"
            aria-label="ค้นหาสินค้า"
            className="h-11 w-full rounded-full border border-input bg-card pr-4 pl-10 text-[15px] outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50"
          />
        </Form>
        <nav aria-label="เรียงลำดับ" className="flex gap-1 rounded-full border border-line bg-card p-1 text-sm">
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
    </div>
  );
}
