/**
 * The site's public address, for links in metadata, robots.txt and the sitemap.
 * Set NEXT_PUBLIC_SITE_URL once you have a domain; on Vercel the production
 * address is used until then.
 */
export function siteUrl(): URL {
  const fromEnv = process.env.NEXT_PUBLIC_SITE_URL;
  if (fromEnv) return new URL(fromEnv);
  const vercel = process.env.VERCEL_PROJECT_PRODUCTION_URL;
  if (vercel) return new URL(`https://${vercel}`);
  return new URL("http://localhost:3000");
}
