import type { MetadataRoute } from "next";
import { absoluteUrl } from "@/lib/site";

/** Signed-in areas, the quotation flow and private share links stay out of search results. */
export default function robots(): MetadataRoute.Robots {
  return {
    rules: {
      userAgent: "*",
      allow: "/",
      disallow: ["/admin", "/vendor", "/rep", "/agency", "/orders", "/quote", "/create-campaign", "/api/", "/q/", "/qt/", "/p/"],
    },
    sitemap: absoluteUrl("/sitemap.xml"),
  };
}
