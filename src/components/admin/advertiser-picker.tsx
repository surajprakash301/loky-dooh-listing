"use client";

import { Check, Search, X } from "lucide-react";
import { useCallback, useEffect, useRef, useState } from "react";
import { searchAdvertisersAction } from "@/actions/vouchers";
import type { AdvertiserOption } from "@/services/quotes";
import { cn } from "@/lib/utils";

/**
 * Single-select list of registered advertisers for the voucher form: type to search by name, mobile or
 * email; more load as the list is scrolled. The chosen advertiser's id is submitted as `name`.
 */
export function AdvertiserPicker({ name, error }: { name: string; error?: string }) {
  const [query, setQuery] = useState("");
  const [items, setItems] = useState<AdvertiserOption[]>([]);
  const [hasMore, setHasMore] = useState(false);
  const [loading, setLoading] = useState(true);
  const [failedLoad, setFailedLoad] = useState(false);
  const [chosen, setChosen] = useState<AdvertiserOption | null>(null);
  const list = useRef<HTMLDivElement>(null);
  const sentinel = useRef<HTMLDivElement>(null);
  // every search gets a number; a slow answer to an older search is ignored
  const request = useRef(0);

  const load = useCallback(async (q: string, offset: number) => {
    const id = ++request.current;
    setLoading(true);
    setFailedLoad(false);
    try {
      const page = await searchAdvertisersAction(q, offset);
      if (id !== request.current) return;
      setItems((current) => (offset === 0 ? page.items : [...current, ...page.items.filter((u) => !current.some((c) => c.id === u.id))]));
      setHasMore(page.hasMore);
    } catch {
      if (id === request.current) setFailedLoad(true);
    } finally {
      if (id === request.current) setLoading(false);
    }
  }, []);

  // first page, and a fresh first page shortly after the search text changes
  useEffect(() => {
    const timer = setTimeout(() => {
      list.current?.scrollTo({ top: 0 });
      void load(query, 0);
    }, query ? 250 : 0);
    return () => clearTimeout(timer);
  }, [query, load]);

  // next page when the end of the list scrolls into view
  useEffect(() => {
    const el = sentinel.current;
    if (!el || !hasMore || loading || chosen) return;
    const io = new IntersectionObserver((entries) => entries[0]?.isIntersecting && void load(query, items.length), { root: list.current, rootMargin: "80px" });
    io.observe(el);
    return () => io.disconnect();
  }, [hasMore, loading, chosen, items.length, query, load]);

  const contact = (u: AdvertiserOption) => [u.phone, u.email].filter(Boolean).join(" · ") || "No contact saved";

  return (
    <div data-testid="advertiser-picker">
      <span className="text-[13.5px] font-semibold">Advertiser <span className="text-v-red">*</span></span>
      <input type="hidden" name={name} value={chosen?.id ?? ""} />
      {chosen ? (
        <div className="mt-1.5 flex items-center gap-3 rounded-xl border border-green bg-green/10 px-3 py-2.5" data-testid="advertiser-chosen">
          <span className="grid size-9 shrink-0 place-items-center rounded-full bg-green text-[13px] font-bold text-white">{chosen.name.slice(0, 1).toUpperCase()}</span>
          <span className="min-w-0 flex-1">
            <span className="block truncate text-[14px] font-bold">{chosen.name}</span>
            <span className="block truncate text-[12px] text-ink-soft">{contact(chosen)}</span>
          </span>
          <button type="button" onClick={() => setChosen(null)} className="inline-flex h-8 shrink-0 items-center gap-1 rounded-full border border-ink/25 bg-white px-3 text-[12px] font-bold whitespace-nowrap hover:border-ink/50">
            <X className="size-3.5" /> Change
          </button>
        </div>
      ) : (
        <div className={cn("mt-1.5 overflow-hidden rounded-xl border bg-white", error ? "border-v-red" : "border-v-line")}>
          <label className="flex items-center gap-2 border-b border-v-line px-3">
            <Search className="size-4 shrink-0 text-v-muted" />
            <input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Search by name, mobile or email" aria-label="Search advertisers" className="h-10 w-full bg-transparent text-[13.5px] outline-none placeholder:text-v-muted" data-testid="advertiser-search" />
            {query && (
              <button type="button" onClick={() => setQuery("")} aria-label="Clear search" className="grid size-6 shrink-0 place-items-center rounded-full text-v-muted hover:bg-v-line">
                <X className="size-3.5" />
              </button>
            )}
          </label>
          <div ref={list} role="listbox" aria-label="Advertisers" className="max-h-[240px] overflow-y-auto overscroll-contain">
            {items.map((u) => (
              <button key={u.id} type="button" role="option" aria-selected={false} onClick={() => setChosen(u)} className="flex w-full items-center gap-3 border-b border-v-line/60 px-3 py-2 text-left last:border-b-0 hover:bg-v-chip/50" data-testid={`advertiser-${u.id}`}>
                <span className="grid size-8 shrink-0 place-items-center rounded-full bg-v-chip text-[12px] font-bold text-v-deep">{u.name.slice(0, 1).toUpperCase()}</span>
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-[13.5px] font-semibold">{u.name}</span>
                  <span className="block truncate text-[12px] text-ink-soft">{contact(u)}</span>
                </span>
                <Check className="size-4 shrink-0 text-transparent" />
              </button>
            ))}
            {!loading && !failedLoad && items.length === 0 && (
              <p className="px-3 py-6 text-center text-[13px] text-ink-soft">{query ? "No advertiser matches that search." : "No advertisers yet. An advertiser is registered when they create their first quotation."}</p>
            )}
            {failedLoad && (
              <p className="px-3 py-4 text-center text-[13px] text-v-red">
                Could not load advertisers. <button type="button" onClick={() => void load(query, items.length)} className="font-bold underline">Try again</button>
              </p>
            )}
            {loading && <p className="px-3 py-3 text-center text-[12.5px] text-v-muted">Loading advertisers…</p>}
            <div ref={sentinel} className="h-px" />
          </div>
        </div>
      )}
      {error && <p className="mt-1 text-[12px] text-v-red">{error}</p>}
    </div>
  );
}
