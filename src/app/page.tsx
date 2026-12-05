import type { Metadata } from "next";
import { CampaignBar } from "@/components/campaign/campaign-bar";
import { HomePage, type HomeScreen } from "@/components/home/home-page";
import { JsonLd } from "@/components/site/json-ld";
import { organizationJsonLd, websiteJsonLd } from "@/lib/site";
import { bestRate, listPublicBillboards, toCard } from "@/services/catalog";

export const metadata: Metadata = {
  title: "Digital Billboard Advertising in Patna | LOKY MEDIA",
  description:
    "Book digital billboard advertising in Patna with LOKY MEDIA. Compare LED and LCD screens by area, size and monthly rate, then get a quotation and send a booking request online.",
  alternates: { canonical: "/" },
};

/** The home page is written for Patna, so screens published in other cities stay on the listing only. */
const HOME_CITY = "Patna";

export default async function Home() {
  const screens: HomeScreen[] = (await listPublicBillboards({ city: HOME_CITY })).map((billboard) => {
    const card = toCard(billboard);
    const month = bestRate(billboard, "month");
    const day = bestRate(billboard, "day");
    return {
      code: billboard.code,
      locality: card.locality,
      landmark: card.landmark ?? null,
      size: card.sizeFt ?? "",
      display: card.screenType ?? "",
      images: card.images,
      rate: month ? { amount: month.offer, per: "month", slotSeconds: month.slotSeconds } : day ? { amount: day.offer, per: "day", slotSeconds: day.slotSeconds } : null,
    };
  });
  return (
    <>
      <JsonLd graph={[organizationJsonLd, websiteJsonLd]} />
      <CampaignBar />
      <HomePage screens={screens} />
    </>
  );
}
