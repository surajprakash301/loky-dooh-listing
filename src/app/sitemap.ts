import type { MetadataRoute } from "next";
import { absoluteUrl, LISTING_PATH, screenPath } from "@/lib/site";
import { listPublicBillboards } from "@/services/catalog";

/** Read from the catalogue on each request, so a build without a database can't freeze an empty list. */
export const dynamic = "force-dynamic";

/** No change dates: made-up dates teach search engines to ignore them. */
export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const pages = ["/", LISTING_PATH];
  let screens: string[] = [];
  try {
    screens = (await listPublicBillboards()).map((billboard) => screenPath(billboard.code));
  } catch (error) {
    console.error("sitemap: catalogue unavailable, listing the static pages only", error);
  }
  return [...pages, ...screens].map((path) => ({ url: absoluteUrl(path) }));
}
