import type { Product, ProductKind } from "@/lib/catalog";

export const SORTS = {
  new: "มาใหม่",
  rating: "คะแนนรีวิว",
  "price-asc": "ราคาต่ำ → สูง",
  "price-desc": "ราคาสูง → ต่ำ",
} as const;
export type SortKey = keyof typeof SORTS;

export const AGES = {
  "0-3": { label: "ไม่เกิน 3 เดือน", min: 0, max: 3 },
  "3-6": { label: "3–6 เดือน", min: 3, max: 6 },
  "6-12": { label: "6–12 เดือน", min: 6, max: 12 },
  "12+": { label: "1 ปีขึ้นไป", min: 12, max: Infinity },
} as const;
export type AgeKey = keyof typeof AGES;

export const SEXES = { male: "ตัวผู้", female: "ตัวเมีย" } as const;
export type SexKey = keyof typeof SEXES;

const SPECIES_TH: Record<string, string> = {
  dog: "สุนัข",
  cat: "แมว",
  rabbit: "กระต่าย",
  fish: "ปลา",
  bird: "นก",
  hamster: "แฮมสเตอร์",
  turtle: "เต่า",
};
/** Species are typed in by shops ("dog", "cat"…); show Thai where we know it. */
export const speciesLabel = (s: string) => SPECIES_TH[s.toLowerCase()] ?? s;

/** Everything the catalog URL can say. Empty = not filtered. */
export type CatalogState = {
  kind?: ProductKind;
  category?: string;
  q?: string;
  sort?: SortKey;
  /** Baht */
  min?: number;
  max?: number;
  inStock?: boolean;
  species?: string;
  sex?: SexKey;
  age?: AgeKey;
  vaccinated?: boolean;
  pedigree?: boolean;
  province?: string;
};

type Params = Record<string, string | string[] | undefined>;

const one = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v)?.trim() || undefined;
const baht = (v: string | undefined) => {
  const n = v === undefined ? NaN : Number(v);
  return Number.isFinite(n) && n >= 0 && n <= 10_000_000 ? Math.floor(n) : undefined;
};
const pick = <T extends string>(v: string | undefined, allowed: Record<T, unknown>) =>
  v && v in allowed ? (v as T) : undefined;

/** Reads the catalog's search params, ignoring anything malformed. */
export function parseCatalogState(params: Params): CatalogState {
  const kind = one(params.kind);
  const state: CatalogState = {
    kind: kind === "pet" || kind === "supply" ? kind : undefined,
    category: one(params.category)?.slice(0, 100),
    q: one(params.q)?.slice(0, 100),
    sort: pick(one(params.sort), SORTS),
    min: baht(one(params.min)),
    max: baht(one(params.max)),
    inStock: one(params.stock) === "1" || undefined,
    species: one(params.species)?.slice(0, 50),
    sex: pick(one(params.sex), SEXES),
    age: pick(one(params.age), AGES),
    vaccinated: one(params.vaccinated) === "1" || undefined,
    pedigree: one(params.pedigree) === "1" || undefined,
    province: one(params.province)?.slice(0, 100),
  };
  // A swapped range is almost always a typo
  if (state.min !== undefined && state.max !== undefined && state.min > state.max) {
    [state.min, state.max] = [state.max, state.min];
  }
  return state;
}

/** Search params for a state, in a stable order, dropping defaults. */
export function catalogParams(state: CatalogState): URLSearchParams {
  const p = new URLSearchParams();
  const set = (key: string, value: string | number | boolean | undefined) => {
    if (value === undefined || value === false || value === "") return;
    p.set(key, value === true ? "1" : String(value));
  };
  set("kind", state.kind);
  set("category", state.category);
  set("q", state.q);
  if (state.sort !== "new") set("sort", state.sort);
  set("min", state.min);
  set("max", state.max);
  set("stock", state.inStock);
  set("species", state.species);
  set("sex", state.sex);
  set("age", state.age);
  set("vaccinated", state.vaccinated);
  set("pedigree", state.pedigree);
  set("province", state.province);
  return p;
}

export function catalogHref(state: CatalogState) {
  const qs = catalogParams(state).toString();
  return qs ? `/?${qs}` : "/";
}

/** The filters in the panel (not kind, category, search or sort). */
export const FILTER_KEYS = ["min", "max", "inStock", "species", "sex", "age", "vaccinated", "pedigree", "province"] as const;

export function activeFilterCount(state: CatalogState) {
  return FILTER_KEYS.filter((k) => state[k] !== undefined).length;
}

/** One removable chip per active filter */
export function activeFilterChips(state: CatalogState): { label: string; href: string }[] {
  const without = (...keys: (keyof CatalogState)[]) => {
    const next = { ...state };
    for (const k of keys) delete next[k];
    return catalogHref(next);
  };
  const chips: { label: string; href: string }[] = [];
  const fmt = (n: number) => `฿${n.toLocaleString("th-TH")}`;
  if (state.min !== undefined || state.max !== undefined) {
    const label =
      state.min !== undefined && state.max !== undefined
        ? `${fmt(state.min)} – ${fmt(state.max)}`
        : state.min !== undefined
          ? `ตั้งแต่ ${fmt(state.min)}`
          : `ไม่เกิน ${fmt(state.max!)}`;
    chips.push({ label, href: without("min", "max") });
  }
  if (state.inStock) chips.push({ label: "มีของพร้อมส่ง", href: without("inStock") });
  if (state.species) chips.push({ label: speciesLabel(state.species), href: without("species") });
  if (state.sex) chips.push({ label: SEXES[state.sex], href: without("sex") });
  if (state.age) chips.push({ label: AGES[state.age].label, href: without("age") });
  if (state.vaccinated) chips.push({ label: "ฉีดวัคซีนแล้ว", href: without("vaccinated") });
  if (state.pedigree) chips.push({ label: "มีใบเพ็ดดีกรี", href: without("pedigree") });
  if (state.province) chips.push({ label: `ร้านใน${state.province}`, href: without("province") });
  return chips;
}

/** Choices that exist in the current catalog, so no filter leads to nothing. */
export function filterOptions(products: Product[]) {
  const species = new Set<string>();
  const provinces = new Set<string>();
  for (const p of products) {
    if (p.pet_details?.species) species.add(p.pet_details.species.toLowerCase());
    if (p.shops?.province) provinces.add(p.shops.province);
  }
  const th = (a: string, b: string) => a.localeCompare(b, "th");
  return {
    species: [...species].sort((a, b) => th(speciesLabel(a), speciesLabel(b))),
    provinces: [...provinces].sort(th),
    hasPets: products.some((p) => p.kind === "pet"),
  };
}

const MONTH_MS = 30.44 * 24 * 60 * 60 * 1000;

/**
 * Search, filters and sort over the cached catalog, in memory.
 * Postgres full-text search doesn't split Thai words, so a substring match
 * works better here; move this into the database once the catalog has
 * thousands of products. `now` is passed in so rendering stays pure.
 */
export function filterProducts(products: Product[], s: CatalogState, now: number): Product[] {
  const needle = s.q?.toLowerCase();
  const petOnly = Boolean(s.species || s.sex || s.age || s.vaccinated || s.pedigree);

  const list = products.filter((p) => {
    if (s.category && p.categories?.slug !== s.category) return false;
    if (needle) {
      const haystack = [
        p.name,
        p.description,
        p.categories?.name,
        p.shops?.name,
        p.pet_details?.breed,
        p.pet_details?.species,
        p.pet_details ? speciesLabel(p.pet_details.species) : null,
      ];
      if (!haystack.some((t) => t?.toLowerCase().includes(needle))) return false;
    }
    if (s.min !== undefined && p.price_satang < s.min * 100) return false;
    if (s.max !== undefined && p.price_satang > s.max * 100) return false;
    if (s.inStock && p.stock < 1) return false;
    if (s.province && p.shops?.province !== s.province) return false;

    if (petOnly) {
      const pet = p.pet_details;
      if (p.kind !== "pet" || !pet) return false;
      if (s.species && pet.species.toLowerCase() !== s.species.toLowerCase()) return false;
      if (s.sex && pet.sex !== s.sex) return false;
      if (s.vaccinated && !pet.vaccinated) return false;
      if (s.pedigree && !pet.has_pedigree) return false;
      if (s.age) {
        if (!pet.birth_date) return false;
        const months = (now - new Date(pet.birth_date).getTime()) / MONTH_MS;
        const { min, max } = AGES[s.age];
        if (months < min || months >= max) return false;
      }
    }
    return true;
  });

  if (s.sort === "rating") {
    return list.sort((a, b) => (b.rating_avg ?? 0) - (a.rating_avg ?? 0) || b.review_count - a.review_count);
  }
  if (s.sort === "price-asc") return list.sort((a, b) => a.price_satang - b.price_satang);
  if (s.sort === "price-desc") return list.sort((a, b) => b.price_satang - a.price_satang);
  return list;
}
