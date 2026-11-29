"use client";

import Link from "next/link";
import { usePathname, useSearchParams } from "next/navigation";
import { useMemo } from "react";
import { MapExplorer, screenCount } from "@/components/listing/map-explorer";
import { ScreenFilterBar } from "@/components/listing/screen-filter-bar";
import { SideMap } from "@/components/listing/side-map";
import { ListingCard } from "@/components/ref/listing-card";
import { pageFrame } from "@/components/ref/page-frame";
import { useCampaign } from "@/lib/campaign-store";
import type { Billboard } from "@/lib/data";
import { matchesFilters, useScreenFilters } from "@/lib/screen-filters";

export type ViewMode = "list" | "grid" | "map";

const PARTNERS = [
  { id: "all", label: "ALL" },
  { id: "exclusive", label: "Loky Exclusive ✨" },
  { id: "partner", label: "Loky Partner" },
  { id: "operated", label: "Loky Operated" },
];
const VIEWS: { id: ViewMode; label: string; icon: string }[] = [
  { id: "list", label: "List", icon: "view-list" },
  { id: "grid", label: "Grid", icon: "view-grid" },
  { id: "map", label: "Map", icon: "view-map" },
];

/**
 * Listing results in the reference platform's layout: the filter bar shared with the map, breadcrumb, title,
 * partner pills, the List / Grid / Map switch, then the cards. View and filters live in the address bar.
 */
export function ListingView({ items, initialView, heading, crumb }: { items: Billboard[]; initialView: ViewMode; heading: string; crumb: string }) {
  const pathname = usePathname();
  const params = useSearchParams();
  const campaignCount = useCampaign().length;
  const { filters, update, clear } = useScreenFilters();
  // The view lives in the URL so the header's Map link, the switch, back/forward and refresh all agree.
  const raw = params.get("view");
  const view: ViewMode = raw === "grid" || raw === "map" ? raw : raw === "list" ? "list" : initialView;
  const setView = (v: ViewMode) => {
    const next = new URLSearchParams(window.location.search);
    if (v === "list") next.delete("view");
    else next.set("view", v);
    const s = next.toString();
    // switching in place: no server round trip, and the filters stay as they are
    window.history.pushState(null, "", s ? `${pathname}?${s}` : pathname);
    window.scrollTo({ top: 0 });
  };
  const visible = useMemo(() => items.filter((b) => matchesFilters(b, filters)), [items, filters]);

  if (view === "map") return <MapExplorer items={items} />;

  // The ALL / Exclusive / Partner / Operated pills and the Partner menu are one filter.
  const partner = filters.partners.length === 1 ? filters.partners[0] : filters.partners.length === 0 ? "all" : "";
  const screens = visible.reduce((n, b) => n + screenCount(b.name), 0);

  return (
    <main className={`${pageFrame} pt-3 pb-8`}>
      <ScreenFilterBar items={items} siteCount={visible.length} screenCount={screens} filters={filters} onChange={update} onClear={clear} campaignCount={campaignCount} className="relative z-[25]" />

      <div className="mt-4 flex w-full flex-col gap-[11px]">
        <p className="truncate text-[12px] leading-[1.2] font-medium text-[rgba(74,85,101,0.6)]">
          <Link href="/" className="hover:text-[#4a5565]">Home</Link>
          <span>&nbsp;&nbsp;&nbsp;&nbsp;&gt;&nbsp;&nbsp;&nbsp;&nbsp;</span>
          <Link href="/listing" className="hover:text-[#4a5565]">Digital OOH</Link>
          <span>&nbsp;&nbsp;&nbsp;&nbsp;&gt;&nbsp;&nbsp;&nbsp;&nbsp;</span>
          <span className="text-[#4a5565]">{crumb}</span>
        </p>
        <div className="flex flex-col gap-3 lg:flex-row lg:items-end lg:justify-between">
          <div className="flex flex-col gap-3">
            <h1 className="text-[22px] leading-[1.2] font-semibold text-[#212121] md:text-[24px]">{heading}</h1>
            <div className="flex flex-wrap items-center gap-2.5">
              {PARTNERS.map((f) => (
                <button key={f.id} type="button" aria-pressed={partner === f.id} onClick={() => update({ partners: f.id === "all" ? [] : [f.id] })} data-testid={`partner-${f.id}`} className={partner === f.id ? "rounded-full border border-t-[0.5px] border-b-[3px] border-[#e0e0e0] bg-lk/10 px-5 py-2 text-[13px] leading-none font-bold whitespace-nowrap text-lk" : "rounded-full border border-[#e0e0e0] bg-white px-5 py-2 text-[13px] leading-none whitespace-nowrap text-[#3d3d3d] transition-colors hover:border-[#bdbdbd]"}>
                  {f.label}
                </button>
              ))}
            </div>
          </div>
          <div role="group" aria-label="Choose how to show screens" className="flex h-10 w-full max-w-[270px] overflow-hidden rounded-lg border border-[#e0e0e0] bg-white lg:ml-auto">
            {VIEWS.map((v, i) => (
              <button key={v.id} type="button" aria-pressed={view === v.id} onClick={() => setView(v.id)} data-testid={`view-${v.id}`} className={`flex h-full w-1/3 items-center justify-center gap-1.5 text-[14px] transition-colors ${i > 0 ? "border-l border-[#e0e0e0]" : ""} ${view === v.id ? "border-b-[3px] border-b-lk bg-lk/10 font-semibold text-lk" : "text-[#212121] hover:bg-[#f8f9fb]"}`}>
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={`/assets/icons/${v.icon}.svg`} alt="" width={10} height={10} />
                {v.label}
              </button>
            ))}
          </div>
        </div>
      </div>

      {visible.length === 0 ? (
        <p className="mt-5 rounded-2xl border border-[#e0e0e0] bg-white px-5 py-10 text-center text-[14px] text-[#64748b]" data-testid="no-results">
          No screens match these filters. Use Clear all in the filter bar to see every location.
        </p>
      ) : view === "grid" ? (
        <section className="mt-5 grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-3" data-testid="listing-grid">
          {visible.map((b) => (
            <div key={b.id} className="@container flex">
              <ListingCard b={b} />
            </div>
          ))}
        </section>
      ) : (
        <div className="mt-5 flex flex-col items-stretch gap-5 xl:flex-row xl:items-start xl:gap-6">
          <section className="@container flex w-full min-w-0 flex-1 flex-col gap-4">
            {visible.map((b) => (
              <ListingCard key={b.id} b={b} />
            ))}
          </section>
          <SideMap items={visible} className="h-[300px] w-full shrink-0 xl:sticky xl:top-[88px] xl:h-[min(540px,calc(100vh/var(--page-zoom)-7rem))] xl:w-[380px] 2xl:w-[420px]" />
        </div>
      )}
    </main>
  );
}
