import { Suspense } from "react";
import { ListingView, type ViewMode } from "@/components/listing/listing-view";
import { CampaignBar } from "@/components/campaign/campaign-bar";
import { SiteHeader } from "@/components/site/site-header";
import { listPublicBillboards, toCard } from "@/services/catalog";

export const metadata = { title: "All DOOH Billboards — Loky Media" };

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
      <SiteHeader variant="listing" />
      <CampaignBar />

      <Suspense>
        <ListingView items={items} initialView={view} heading={heading} crumb={where} />
      </Suspense>
    </>
  );
}
