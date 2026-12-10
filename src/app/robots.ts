import type { MetadataRoute } from "next";
import { siteUrl } from "@/lib/site";

export default function robots(): MetadataRoute.Robots {
  return {
    rules: {
      userAgent: "*",
      allow: "/",
      // Personal and staff pages: nothing for search engines there
      disallow: ["/admin", "/seller", "/account", "/checkout", "/cart", "/login", "/auth"],
    },
    sitemap: new URL("/sitemap.xml", siteUrl()).href,
  };
}
