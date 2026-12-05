import type { Metadata } from "next";
import { Suspense } from "react";
import { ListingView, type ViewMode } from "@/components/listing/listing-view";
import { CampaignBar } from "@/components/campaign/campaign-bar";
import { JsonLd } from "@/components/site/json-ld";
import { SiteHeader } from "@/components/site/site-header";
import { absoluteUrl, breadcrumbJsonLd, LISTING_PATH, screenPath } from "@/lib/site";
import { listPublicBillboards, toCard } from "@/services/catalog";

export const metadata: Metadata = {
  title: "LED Billboards in Patna: Locations & Rates | LOKY MEDIA",
  description:
    "See LOKY's digital billboards in Patna. Compare locations, screen sizes, daily reach and rates, then add screens to your campaign and get a quotation.",
  // Filtered views are the same page, so they all count towards this address.
  alternates: { canonical: LISTING_PATH },
};

const one = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v);

export default async function ListingPage(props: PageProps<"/listing">) {
  const sp = await props.searchParams;
  const raw = one(sp.view);
  const view: ViewMode = raw === "grid" || raw === "map" ? raw : "list";
  // Area, display, size and partner are filtered in the browser (they live in the address bar); an old
  // `?locality=` link is read there too, so it is not applied here.
  const filters = { city: one(sp.city), category: one(sp.category), q: one(sp.q) };
  const rows = await listPublicBillboards(filters);
  const items = rows.map(toCard);
  const where = filters.city ?? (rows[0] ? `${rows[0].city}, ${rows[0].state}` : "India");
  const heading = `All DOOH Billboards In ${where.replace(",", " ,")}`;

  return (
    <>
      <JsonLd
        graph={[
          breadcrumbJsonLd([
            { name: "Home", path: "/" },
            { name: "Digital billboards in Patna", path: LISTING_PATH },
          ]),
          {
            "@type": "ItemList",
            itemListElement: rows.map((row, index) => ({ "@type": "ListItem", position: index + 1, url: absoluteUrl(screenPath(row.code)) })),
          },
        ]}
      />
      <SiteHeader variant="listing" />
      <CampaignBar />

      <Suspense>
        <ListingView items={items} initialView={view} heading={heading} crumb={where} />
      </Suspense>
    </>
  );
}
