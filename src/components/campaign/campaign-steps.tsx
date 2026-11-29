import Link from "next/link";
import { Check } from "lucide-react";
import { CAMPAIGN_REVIEW_PATH, QUOTE_PATH } from "@/lib/routes";
import { cn } from "@/lib/utils";

const STEPS = [
  { id: "select", label: "Media selection", hint: "Pick your screens", href: "/listing" },
  { id: "review", label: "Campaign summary", hint: "Review and estimate", href: CAMPAIGN_REVIEW_PATH },
  { id: "details", label: "Quotation details", hint: "Slot, voucher and brand", href: QUOTE_PATH },
  { id: "quote", label: "Quotation", hint: "Saved under My campaigns", href: null },
] as const;

export type CampaignStep = (typeof STEPS)[number]["id"];

/** Where the customer is on the way from picking screens to a finished quotation. Earlier steps link back. */
export function CampaignSteps({ current, className }: { current: CampaignStep; className?: string }) {
  const at = STEPS.findIndex((s) => s.id === current);
  return (
    <ol aria-label="Campaign progress" className={cn("scrollbar-hide flex items-center gap-2 overflow-x-auto rounded-2xl border border-[#e0e0e0] bg-white px-4 py-3 print:hidden", className)} data-testid="campaign-steps">
      {STEPS.map((step, i) => {
        const done = i < at;
        const active = i === at;
        const body = (
          <>
            <span className={cn("grid size-7 shrink-0 place-items-center rounded-full text-[12px] font-bold", done ? "bg-lk text-white" : active ? "bg-[#121212] text-white" : "border border-[#d0d5dd] bg-white text-[#667085]")}>
              {done ? <Check className="size-3.5" strokeWidth={3} /> : i + 1}
            </span>
            <span className="min-w-0">
              <span className={cn("block text-[13px] leading-tight font-bold whitespace-nowrap", done || active ? "text-[#212121]" : "text-[#667085]")}>{step.label}</span>
              <span className="hidden text-[11px] leading-tight whitespace-nowrap text-[#8a94a3] lg:block">{step.hint}</span>
            </span>
          </>
        );
        return (
          <li key={step.id} aria-current={active ? "step" : undefined} className="flex min-w-0 flex-1 items-center gap-2">
            {done && step.href ? (
              <Link href={step.href} className="flex shrink-0 items-center gap-2.5 rounded-lg hover:opacity-80">{body}</Link>
            ) : (
              <span className="flex shrink-0 items-center gap-2.5">{body}</span>
            )}
            {i < STEPS.length - 1 && <span aria-hidden className={cn("h-0.5 min-w-4 flex-1 rounded-full", done ? "bg-lk" : "bg-[#e4e7ec]")} />}
          </li>
        );
      })}
    </ol>
  );
}
