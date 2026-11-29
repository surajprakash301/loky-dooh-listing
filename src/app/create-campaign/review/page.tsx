import Link from "next/link";
import { CampaignSteps } from "@/components/campaign/campaign-steps";
import { CampaignSummary } from "@/components/campaign/campaign-summary";
import { pageFrame } from "@/components/ref/page-frame";
import { SiteHeader } from "@/components/site/site-header";

export const metadata = { title: "Campaign summary — Loky Media" };

export default function CampaignReviewPage() {
  return (
    <div className="min-h-screen bg-[#f3f4f4] pb-16">
      <SiteHeader variant="listing" />
      <main className={`${pageFrame} pt-4`}>
        <nav aria-label="Breadcrumb" className="py-2">
          <ol className="flex items-center gap-2 text-[12px] text-[#8d8d8d]">
            <li><Link href="/" className="hover:text-lk hover:underline">Home</Link></li>
            <li aria-hidden>&gt;</li>
            <li><Link href="/listing" className="hover:text-lk hover:underline">Digital OOH</Link></li>
            <li aria-hidden>&gt;</li>
            <li aria-current="page" className="text-[#475467]">Campaign summary</li>
          </ol>
        </nav>
        <CampaignSteps current="review" className="mt-1" />
        <CampaignSummary />
      </main>
    </div>
  );
}
