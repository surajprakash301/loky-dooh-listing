"use client";

import { useRouter } from "next/navigation";
import { useState, type FormEvent, type ReactNode } from "react";
import { LISTING_PATH } from "@/lib/site";

const control =
  "mt-0.5 -ml-1 block h-7 w-full min-w-0 cursor-pointer border-0 bg-transparent p-0 text-[16px] font-bold text-[#101828] outline-none";

function Field({ label, children }: { label: string; children: ReactNode }) {
  return (
    <label className="block min-w-0 rounded-2xl border border-transparent bg-[#f4f6f5] px-4 py-2.5 transition-colors focus-within:border-lk focus-within:bg-white hover:bg-[#eef1f0]">
      <span className="block text-[12px] font-semibold text-[#667085]">{label}</span>
      {children}
    </label>
  );
}

function Choice({ label, all, options, value, onChange }: { label: string; all: string; options: string[]; value: string; onChange: (value: string) => void }) {
  return (
    <Field label={label}>
      <select value={value} onChange={(event) => onChange(event.target.value)} className={control}>
        <option value="">{all}</option>
        {options.map((option) => (
          <option key={option} value={option}>
            {option}
          </option>
        ))}
      </select>
    </Field>
  );
}

/** Opens the listing with its own filters (area, display, size) already chosen. Campaign length is chosen on the quotation. */
export function HeroSearch({ areas, displays, sizes }: { areas: string[]; displays: string[]; sizes: string[] }) {
  const router = useRouter();
  const [area, setArea] = useState("");
  const [display, setDisplay] = useState("");
  const [size, setSize] = useState("");

  const onSubmit = (event: FormEvent) => {
    event.preventDefault();
    const query = new URLSearchParams();
    if (area) query.set("area", area);
    if (display) query.set("display", display);
    if (size) query.set("size", size);
    const search = query.toString();
    router.push(search ? `${LISTING_PATH}?${search}` : LISTING_PATH);
  };

  return (
    // The selects carry no names, so without JavaScript this opens the full listing instead of an empty filter.
    <form action={LISTING_PATH} onSubmit={onSubmit} role="search" aria-label="Find digital screens in Patna">
      <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-[1.2fr_1fr_1fr_auto]">
        <Choice label="Area in Patna" all="All areas" options={areas} value={area} onChange={setArea} />
        <Choice label="Screen type" all="LED and LCD" options={displays} value={display} onChange={setDisplay} />
        <Choice label="Screen size" all="Any size" options={sizes} value={size} onChange={setSize} />
        <button
          type="submit"
          className="btn-loky-cta inline-flex min-h-14 items-center justify-center gap-2 rounded-2xl px-8 font-[family-name:var(--font-manrope)] text-[16px] font-bold"
        >
          <svg aria-hidden viewBox="0 0 20 20" className="size-5" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round">
            <circle cx="9" cy="9" r="5.5" />
            <path d="m13.5 13.5 3.5 3.5" />
          </svg>
          Find screens
        </button>
      </div>
    </form>
  );
}
