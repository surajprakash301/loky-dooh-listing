"use client";

import Link from "next/link";
import { MapPin } from "lucide-react";
import { useMemo } from "react";
import { FilterMenu } from "@/components/listing/filter-menu";
import type { Billboard } from "@/lib/data";
import { CAMPAIGN_REVIEW_PATH } from "@/lib/routes";
import { activeFilterCount, type ScreenFilters } from "@/lib/screen-filters";
import { cn } from "@/lib/utils";

const PARTNER_OPTIONS = [
  { id: "exclusive", label: "Loky Exclusive", hint: "Owned and run by Loky" },
  { id: "partner", label: "Loky Partner", hint: "Verified partner screens" },
  { id: "operated", label: "Loky Operated", hint: "Operated by Loky for the owner" },
];

const uniq = (values: (string | undefined)[]) => Array.from(new Set(values.filter((v): v is string => !!v))).sort();

/** The filter bar shared by the map and the listing: city summary, Area / Display / Size / Partner menus and the campaign count. */
export function ScreenFilterBar({
  items,
  siteCount,
  screenCount,
  filters,
  onChange,
  onClear,
  campaignCount,
  className,
}: {
  /** every screen before filtering; the menus list what exists in these */
  items: Billboard[];
  siteCount: number;
  screenCount: number;
  filters: ScreenFilters;
  onChange: (patch: Partial<ScreenFilters>) => void;
  onClear: () => void;
  campaignCount: number;
  className?: string;
}) {
  const areas = useMemo(() => uniq(items.map((b) => b.locality)), [items]);
  const displays = useMemo(() => uniq(items.map((b) => b.screenType)), [items]);
  const sizes = useMemo(() => uniq(items.map((b) => b.sizeFt)), [items]);
  const sitesIn = (area: string) => items.filter((b) => b.locality === area).length;
  const city = items[0]?.city ?? "Patna";

  return (
    <div className={cn("flex flex-wrap items-center gap-2 rounded-2xl border border-[#e4e7ec] bg-white/95 p-2 shadow-[0_8px_24px_rgba(16,24,40,0.10)] backdrop-blur", className)} data-testid="screen-filter-bar">
      <span className="inline-flex h-9 shrink-0 items-center gap-2 rounded-full border border-[#e4e7ec] bg-[#f8f9fb] px-3.5 text-[13px] font-bold whitespace-nowrap text-[#121212]">
        <MapPin className="size-3.5 text-coral" /> <b>{city}</b>{" "}
        <span className="font-semibold text-[#667085]">
          · {siteCount} site{siteCount === 1 ? "" : "s"} · {screenCount} screens
        </span>
      </span>
      <FilterMenu label="Area" options={areas.map((a) => ({ id: a, label: a, hint: `${sitesIn(a)} site${sitesIn(a) === 1 ? "" : "s"}` }))} selected={filters.areas} onChange={(next) => onChange({ areas: next })} />
      <FilterMenu label="Display" options={displays.map((d) => ({ id: d, label: d, hint: d === "LED" ? "Large outdoor LED" : d === "LCD" ? "Standee and indoor LCD" : undefined }))} selected={filters.displays} onChange={(next) => onChange({ displays: next })} />
      <FilterMenu label="Size" options={sizes.map((d) => ({ id: d, label: d }))} selected={filters.sizes} onChange={(next) => onChange({ sizes: next })} />
      <FilterMenu label="Partner" options={PARTNER_OPTIONS} selected={filters.partners} onChange={(next) => onChange({ partners: next })} />
      {activeFilterCount(filters) > 0 && (
        <button type="button" onClick={onClear} className="shrink-0 px-2 text-[13px] font-bold whitespace-nowrap text-lk hover:text-lk-hover" data-testid="clear-filters">
          Clear all
        </button>
      )}
      <Link
        href={CAMPAIGN_REVIEW_PATH}
        className={cn("ml-auto inline-flex h-9 shrink-0 items-center gap-2 rounded-full px-4 text-[13px] font-bold whitespace-nowrap", campaignCount ? "btn-loky-cta" : "border border-[#e4e7ec] bg-[#f2f4f7] text-[#475467] hover:bg-[#e9ecf0]")}
        data-testid="campaign-count"
      >
        Campaign
        <span className={cn("rounded-full px-1.5 text-[12px]", campaignCount ? "bg-white/20" : "bg-white")}>{campaignCount}</span>
      </Link>
    </div>
  );
}
