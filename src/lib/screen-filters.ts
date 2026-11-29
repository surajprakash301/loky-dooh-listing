"use client";

import { usePathname, useSearchParams } from "next/navigation";
import { useCallback, useMemo } from "react";
import type { Billboard } from "@/lib/data";

/** The filters shared by the listing and the map. They live in the address bar, so a link or a refresh keeps them. */
export type ScreenFilters = { areas: string[]; displays: string[]; sizes: string[]; partners: string[] };

const KEYS = { areas: "area", displays: "display", sizes: "size", partners: "partner" } as const;
type Key = keyof typeof KEYS;
const FILTER_KEYS = Object.keys(KEYS) as Key[];

export const activeFilterCount = (f: ScreenFilters) => f.areas.length + f.displays.length + f.sizes.length + f.partners.length;

export function matchesFilters(b: Billboard, f: ScreenFilters): boolean {
  return (
    (!f.areas.length || f.areas.includes(b.locality)) &&
    (!f.displays.length || f.displays.includes(b.screenType ?? "")) &&
    (!f.sizes.length || f.sizes.includes(b.sizeFt ?? "")) &&
    (!f.partners.length || f.partners.includes(b.tier))
  );
}

function parse(params: URLSearchParams): ScreenFilters {
  const out = { areas: params.getAll(KEYS.areas), displays: params.getAll(KEYS.displays), sizes: params.getAll(KEYS.sizes), partners: params.getAll(KEYS.partners) };
  // the older `?locality=` links (home page chips) still select that area
  const locality = params.get("locality");
  if (locality && !out.areas.includes(locality)) out.areas.push(locality);
  return out;
}

/**
 * Filters read from the URL and written back with `history.replaceState`, which Next keeps in sync with
 * `useSearchParams` without a server round trip. Other parameters (view, q, city) are left alone.
 */
export function useScreenFilters() {
  const params = useSearchParams();
  const pathname = usePathname();
  const search = params.toString();
  const filters = useMemo(() => parse(new URLSearchParams(search)), [search]);

  const write = useCallback(
    (next: ScreenFilters) => {
      const q = new URLSearchParams(window.location.search);
      q.delete("locality");
      for (const key of FILTER_KEYS) {
        q.delete(KEYS[key]);
        for (const value of next[key]) q.append(KEYS[key], value);
      }
      const s = q.toString();
      window.history.replaceState(null, "", s ? `${pathname}?${s}` : pathname);
    },
    [pathname],
  );

  const update = useCallback((patch: Partial<ScreenFilters>) => write({ ...filters, ...patch }), [filters, write]);
  const clear = useCallback(() => write({ areas: [], displays: [], sizes: [], partners: [] }), [write]);
  return { filters, update, clear };
}
