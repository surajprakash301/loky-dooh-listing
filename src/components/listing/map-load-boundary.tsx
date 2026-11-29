"use client";

import { Component, type ReactNode } from "react";
import { cn } from "@/lib/utils";

/** Keeps the page working when the map library cannot be downloaded: the map area shows a retry instead of the whole page failing. */
export class MapLoadBoundary extends Component<{ children: ReactNode; className?: string }, { failed: boolean }> {
  state = { failed: false };

  static getDerivedStateFromError() {
    return { failed: true };
  }

  render() {
    if (!this.state.failed) return this.props.children;
    return (
      <div className={cn("grid h-full w-full place-items-center bg-[#eef2ee] p-6 text-center", this.props.className)} data-testid="map-failed">
        <div>
          <p className="text-[14px] font-bold text-[#212121]">The map could not load</p>
          <p className="mt-1 text-[12.5px] text-[#64748b]">Check your connection. Everything else on this page still works.</p>
          <button type="button" onClick={() => window.location.reload()} className="mt-3 inline-flex h-9 items-center rounded-full border border-[#d0d5dd] bg-white px-4 text-[13px] font-bold text-[#212121] hover:border-lk">
            Try again
          </button>
        </div>
      </div>
    );
  }
}
