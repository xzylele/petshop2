import type { MetadataRoute } from "next";
import { getProducts } from "@/lib/catalog";
import { POLICY_LINKS } from "@/lib/legal";
import { siteUrl } from "@/lib/site";

/** Home, open shops, listed products and the policy pages. */
export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const base = siteUrl();
  const at = (path: string) => new URL(path, base).href;
  const { products } = await getProducts();

  const shops = new Set(products.map((p) => p.shops?.slug).filter((s): s is string => Boolean(s)));

  return [
    { url: at("/"), changeFrequency: "daily", priority: 1 },
    { url: at("/sell"), changeFrequency: "monthly", priority: 0.5 },
    ...[...shops].map((slug) => ({ url: at(`/shops/${slug}`), changeFrequency: "weekly" as const, priority: 0.7 })),
    ...products.map((p) => ({ url: at(`/products/${p.slug}`), changeFrequency: "weekly" as const, priority: 0.8 })),
    ...POLICY_LINKS.map((l) => ({ url: at(l.href), changeFrequency: "yearly" as const, priority: 0.3 })),
  ];
}
