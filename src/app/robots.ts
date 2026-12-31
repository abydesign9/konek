import type { MetadataRoute } from "next";

import {siteBase as BASE} from "@/lib/marketing/products";

// Let crawlers index the public marketing site, but keep the authenticated app,
// admin console and API surface out of search results.
export default function robots(): MetadataRoute.Robots {
  return {
    rules: [
      {
        userAgent: "*",
        allow: ["/","/business-solutions"],
        disallow: [
          "/api/",
          "/admin/",
          "/home",
          "/wallet",
          "/cards",
          "/buy/",
          "/marketplace",
          "/profile",
          "/settings",
          "/kyc",
          "/business",
          "/agent",
          "/support",
          "/notifications",
          "/rewards",
          "/squads",
          "/leaderboard",
          "/invite",
          "/esim",
          "/transactions",
          "/setup",
        ],
      },
    ],
    sitemap: `${BASE}/sitemap.xml`,
    host: BASE,
  };
}
