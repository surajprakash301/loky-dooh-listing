"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowRight, Check, Plus, ShoppingCart, Tag, Trash2 } from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import { quoteLinesAction } from "@/actions/quote";
import { campaign, useCampaign } from "@/lib/campaign-store";
import { GST_PCT, QUOTE_MONTHS } from "@/lib/domain";
import { formatINR, formatImpressions } from "@/lib/format";
import { QUOTE_PATH } from "@/lib/routes";
import type { QuoteLine } from "@/services/quotes";
import { cn } from "@/lib/utils";

/** The summary estimates on the standard 20-second slot; the slot can be changed on the quotation form. */
const ESTIMATE_SLOT = 20;
const inr = (n: number) => formatINR(n, { space: true });
const lengthLabel = (months: number) => `${months} month${months === 1 ? "" : "s"}`;

function DurationPicker({ months, onChange }: { months: number; onChange: (m: number) => void }) {
  return (
    <div role="radiogroup" aria-label="Estimate prices for" className="scrollbar-hide flex max-w-full items-center gap-1 overflow-x-auto rounded-full border border-[#e0e0e0] bg-white p-1">
      <span className="shrink-0 px-2 text-[12px] font-semibold text-[#64748b]">Estimate for</span>
      {QUOTE_MONTHS.map((m) => (
        <button key={m} type="button" role="radio" aria-checked={months === m} onClick={() => onChange(m)} data-testid={`estimate-${m}`} className={cn("h-8 shrink-0 rounded-full px-3 text-[12px] font-bold whitespace-nowrap transition-colors", months === m ? "bg-[#121212] text-white" : "text-[#475467] hover:bg-[#f2f4f7]")}>
          {m} Month{m === 1 ? "" : "s"}
        </button>
      ))}
    </div>
  );
}

function Checkbox({ checked, onChange, label }: { checked: boolean; onChange: () => void; label: string }) {
  return <input type="checkbox" checked={checked} onChange={onChange} aria-label={label} className="size-5 shrink-0 cursor-pointer rounded accent-[#10ad5d]" />;
}

function PriceRow({ label, value, note, tone }: { label: string; value: string; note?: string; tone?: "save" | "strong" }) {
  return (
    <div className="flex items-start justify-between gap-4">
      <div>
        <p className={tone === "strong" ? "text-[15px] font-bold text-[#212121]" : "text-[14px] text-[#475467]"}>{label}</p>
        {note ? <p className="text-[11px] text-[#8a94a3]">{note}</p> : null}
      </div>
      <p className={cn("shrink-0 tabular-nums", tone === "save" ? "text-[14px] font-semibold text-lk" : tone === "strong" ? "text-[18px] font-extrabold text-[#212121]" : "text-[14px] font-semibold text-[#212121]")}>{value}</p>
    </div>
  );
}

function SpecField({ label, value }: { label: string; value: string }) {
  return (
    <div className="min-w-0 rounded-lg border border-[#eef0f2] bg-[#fafbfb] px-2.5 py-1.5">
      <dt className="text-[10px] font-semibold tracking-[0.05em] text-[#8a94a3] uppercase">{label}</dt>
      <dd className="truncate text-[12px] font-bold text-[#212121]">{value}</dd>
    </div>
  );
}

function CartItem({ line, checked, onToggle }: { line: QuoteLine; checked: boolean; onToggle: () => void }) {
  const standard = line.listPerMonth * line.months;
  const saved = Math.max(0, standard - line.lineTotal);
  const pct = standard > 0 ? Math.round((saved / standard) * 100) : 0;
  const fields = [
    { label: "Display", value: line.screenType },
    { label: "Size", value: line.sizeFt },
    { label: "Slot", value: `${ESTIMATE_SLOT} sec` },
    { label: "Footfall / day", value: formatImpressions(line.reach) },
    { label: "Area", value: line.locality },
    { label: "City", value: line.city },
  ];
  return (
    <article aria-label={line.name} className={cn("rounded-2xl border bg-white transition-colors", checked ? "border-[#e0e0e0]" : "border-dashed border-[#d0d5dd] bg-[#fbfbfb]")} data-testid={`summary-item-${line.code}`}>
      <div className="@container flex gap-3 p-4 md:gap-4 md:p-5">
        <div className="pt-1">
          <Checkbox checked={checked} onChange={onToggle} label={`Include ${line.name} in the campaign`} />
        </div>
        <div className={cn("min-w-0 flex-1", !checked && "opacity-60")}>
          <div className="grid gap-4 @min-[640px]:grid-cols-[minmax(0,1fr)_auto]">
            <div className="flex min-w-0 gap-3.5">
              {line.image ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={line.image} alt="" width={128} height={96} className="h-[76px] w-[100px] shrink-0 rounded-xl object-cover @min-[640px]:h-24 @min-[640px]:w-32" />
              ) : (
                <span className="h-[76px] w-[100px] shrink-0 rounded-xl bg-[#eceff2] @min-[640px]:h-24 @min-[640px]:w-32" />
              )}
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-1.5">
                  <span className="rounded-full bg-lk/10 px-2 py-0.5 text-[10px] font-bold tracking-[0.04em] text-lk uppercase">Digital OOH</span>
                  <span className="rounded-full bg-[#f2f4f7] px-2 py-0.5 text-[10px] font-bold tracking-[0.04em] text-[#475467]">#{line.code}</span>
                </div>
                <h3 className="mt-1 line-clamp-2 text-[15px] leading-snug font-bold text-[#212121] md:text-[16px]">{line.name}</h3>
                <p className="mt-0.5 line-clamp-1 text-[12px] text-[#64748b]">{line.address}</p>
              </div>
            </div>

            <div className="flex flex-col @min-[640px]:items-end @min-[640px]:text-right">
              <div className="flex flex-wrap items-center gap-x-2 gap-y-1 @min-[640px]:justify-end">
                {pct > 0 && (
                  <>
                    <span className="rounded-md bg-[#e7f7ee] px-1.5 py-0.5 text-[11px] font-bold text-[#067647]">{pct}% off</span>
                    <s className="text-[12px] font-semibold text-[#9aa3af] tabular-nums">{inr(line.listPerMonth)}</s>
                  </>
                )}
                <p className="text-[15px] font-bold text-[#212121] tabular-nums">
                  {inr(line.netPerMonth)}
                  <span className="text-[12px] font-semibold text-[#64748b]">/month</span>
                </p>
              </div>
              <p className="mt-1 text-[20px] leading-tight font-extrabold text-[#212121] tabular-nums">{inr(line.lineTotal)}</p>
              <p className="text-[11px] text-[#64748b]">for {lengthLabel(line.months)}{line.estimated ? " · estimated rate" : ""}</p>
              {saved > 0 && (
                <p className="mt-1.5 inline-flex items-center gap-1.5 self-start rounded-lg bg-[#e7f7ee] px-2.5 py-1 text-[12px] font-bold whitespace-nowrap text-[#067647] @min-[640px]:self-end">
                  <Tag className="size-3.5" /> You save {inr(saved)}
                </p>
              )}
            </div>
          </div>

          <dl className="mt-4 grid grid-cols-2 gap-2 @min-[520px]:grid-cols-3 @min-[860px]:grid-cols-6">
            {fields.map((f) => (
              <SpecField key={f.label} {...f} />
            ))}
          </dl>

          <div className="mt-4 flex flex-wrap items-center gap-2">
            <Link href={`/billboard/${line.code}`} className="inline-flex h-9 items-center rounded-lg border border-lk px-3.5 text-[13px] font-semibold text-lk transition-colors hover:bg-lk/5">
              View screen details
            </Link>
            <button type="button" onClick={() => campaign.remove(line.code)} aria-label={`Remove ${line.name}`} className="inline-flex h-9 items-center rounded-lg border border-[#f4b4a8] px-3.5 text-[13px] font-semibold text-[#d92d20] transition-colors hover:bg-[#fff1ee]" data-testid={`summary-remove-${line.code}`}>
              Remove
            </button>
          </div>
        </div>
      </div>
    </article>
  );
}

const NEXT_POINTS = [
  { title: "Choose slot and voucher next", body: "Pick a 10, 20 or 30 second slot and apply any running voucher on the quotation form." },
  { title: "Free branded quotation", body: "Add your brand name and logo; the quotation is ready to print or share with a link." },
  { title: "LOKY campaign desk", body: "Our team checks availability and creatives before your campaign goes live." },
];

/** Cart-style review of the selected screens: untick or remove screens, estimate a duration, then continue to the quotation form. */
export function CampaignSummary() {
  const router = useRouter();
  const codes = useCampaign();
  const [months, setMonths] = useState<number>(1);
  const [excluded, setExcluded] = useState<ReadonlySet<string>>(() => new Set());
  const [loaded, setLoaded] = useState<{ key: string; lines: QuoteLine[] } | null>(null);
  const key = `${codes.join(",")}|${months}`;

  useEffect(() => {
    if (codes.length === 0) return;
    let live = true;
    quoteLinesAction([...codes], months, ESTIMATE_SLOT)
      .then((lines) => live && setLoaded({ key, lines }))
      .catch(() => live && setLoaded({ key, lines: [] }));
    return () => {
      live = false;
    };
  }, [codes, months, key]);

  // keep showing the previous prices while a new duration loads, so the page does not jump
  const lines = useMemo(() => (loaded?.lines ?? []).filter((l) => codes.includes(l.code)), [loaded, codes]);
  const pending = codes.length > 0 && loaded?.key !== key;
  const included = lines.filter((l) => !excluded.has(l.code));
  const allChecked = lines.length > 0 && included.length === lines.length;
  const unpriced = loaded && !pending ? codes.filter((c) => !lines.some((l) => l.code === c)) : [];

  const totals = useMemo(() => {
    const standard = included.reduce((n, l) => n + Math.max(l.listPerMonth, l.netPerMonth) * l.months, 0);
    const subtotal = included.reduce((n, l) => n + l.lineTotal, 0);
    const gst = Math.round((subtotal * GST_PCT) / 100);
    return { standard, discount: standard - subtotal, subtotal, gst, total: subtotal + gst, footfall: included.reduce((n, l) => n + l.reach, 0) };
  }, [included]);

  const toggle = (code: string) =>
    setExcluded((current) => {
      const next = new Set(current);
      if (next.has(code)) next.delete(code);
      else next.add(code);
      return next;
    });
  const toggleAll = () => setExcluded(allChecked ? new Set(lines.map((l) => l.code)) : new Set());
  const removeSelected = () => {
    campaign.set(codes.filter((c) => !included.some((l) => l.code === c)));
    setExcluded(new Set());
  };
  const proceed = () => {
    if (included.length === 0) return;
    // only the ticked screens move into the quotation
    campaign.set(included.map((l) => l.code));
    router.push(`${QUOTE_PATH}?months=${months}`);
  };

  return (
    <>
      <div className="mt-3 flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="flex items-center gap-2 text-[22px] font-bold text-[#212121] md:text-[26px]">
            <ShoppingCart className="size-7 text-lk" strokeWidth={1.8} /> Campaign Summary
          </h1>
          <p className="mt-1 text-[13px] text-[#64748b]">{codes.length > 0 ? "Review the screens you picked. Untick any you don’t want, then continue to your quotation." : "Review the screens you picked before making your quotation."}</p>
        </div>
        {codes.length > 0 && <DurationPicker months={months} onChange={setMonths} />}
      </div>

      {codes.length === 0 ? (
        <div className="mt-6 flex flex-col items-center gap-3 rounded-2xl border border-[#e0e0e0] bg-white px-6 py-16 text-center" data-testid="summary-empty">
          <p className="text-[17px] font-bold text-[#212121]">No screens selected yet</p>
          <p className="max-w-[420px] text-[13px] text-[#64748b]">Browse DOOH screens in Patna and add the ones you like. They’ll show up here.</p>
          <div className="mt-2 flex flex-wrap justify-center gap-2">
            <Link href="/listing" className="btn-loky-cta inline-flex h-11 items-center rounded-full px-6 text-[14px] font-bold text-white">Browse screens</Link>
            <Link href="/listing?view=map" className="inline-flex h-11 items-center rounded-full border border-[#d0d5dd] bg-white px-6 text-[14px] font-bold text-[#212121] hover:border-lk">Open the map</Link>
          </div>
        </div>
      ) : !loaded ? (
        <div className="mt-6 h-72 animate-pulse rounded-2xl bg-[#e8e8e8]" aria-busy="true" aria-label="Loading your screens" />
      ) : (
        <div className="mt-5 grid items-start gap-5 lg:grid-cols-[minmax(0,1fr)_360px] xl:gap-7" data-testid="campaign-summary">
          <section aria-label="Selected screens" className={cn("space-y-4 transition-opacity", pending && "opacity-60")}>
            <div className="flex items-center justify-between gap-3 rounded-2xl border border-[#e0e0e0] bg-white px-4 py-3 md:px-5">
              <label className="flex cursor-pointer items-center gap-3 text-[15px] font-semibold text-[#212121]">
                <Checkbox checked={allChecked} onChange={toggleAll} label="Select all screens" />
                Select all
                <span className="text-[13px] font-medium text-[#64748b]">({included.length} of {lines.length} selected)</span>
              </label>
              <button type="button" onClick={removeSelected} disabled={included.length === 0} className="inline-flex h-9 items-center gap-1.5 rounded-lg px-3 text-[13px] font-semibold whitespace-nowrap text-[#64748b] transition-colors hover:bg-[#fff1ee] hover:text-[#d92d20] disabled:pointer-events-none disabled:opacity-40">
                <Trash2 className="size-4" /> Remove selected
              </button>
            </div>

            {lines.map((line) => (
              <CartItem key={line.code} line={line} checked={!excluded.has(line.code)} onToggle={() => toggle(line.code)} />
            ))}
            {unpriced.length > 0 && (
              <p className="rounded-2xl border border-[#fedf89] bg-[#fffaeb] px-4 py-3 text-[12.5px] font-semibold text-[#b54708]">
                {unpriced.length} selected screen{unpriced.length === 1 ? " has" : "s have"} no published rate yet and {unpriced.length === 1 ? "is" : "are"} left out: {unpriced.map((c) => `#${c}`).join(", ")}.
              </p>
            )}

            <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[#e0e0e0] bg-white px-4 py-4 md:px-5">
              <p className="text-[15px] font-semibold text-[#212121]">Missed something?</p>
              <Link href="/listing" className="inline-flex h-10 items-center gap-1.5 rounded-lg border border-lk px-4 text-[14px] font-semibold text-lk transition-colors hover:bg-lk/5">
                <Plus className="size-4" /> Add more screens
              </Link>
            </div>
          </section>

          <aside className="space-y-4 lg:sticky lg:top-24">
            <div className="rounded-2xl border border-[#e0e0e0] bg-white p-5">
              <h2 className="text-[18px] font-bold text-[#212121]">Campaign value</h2>
              <p className="mt-0.5 text-[12px] text-[#64748b]">
                Estimate for {lengthLabel(months)} · {included.length} screen{included.length === 1 ? "" : "s"} · {formatImpressions(totals.footfall)} footfall/day
              </p>
              {totals.discount > 0 && (
                <div className="mt-4 flex items-center gap-3 rounded-xl border border-[#abefc6] bg-[#ecfdf3] px-3.5 py-3 text-[#067647]">
                  <span className="flex size-9 shrink-0 items-center justify-center rounded-full bg-white"><Tag className="size-[18px]" /></span>
                  <div className="min-w-0">
                    <p className="text-[12px] font-semibold tracking-[0.04em] uppercase">You save</p>
                    <p className="text-[20px] leading-tight font-extrabold tabular-nums">
                      {inr(totals.discount)}
                      <span className="ml-1.5 text-[13px] font-bold">({Math.round((totals.discount / totals.standard) * 100)}% off)</span>
                    </p>
                  </div>
                </div>
              )}
              <div className="mt-4 space-y-3">
                <PriceRow label="Item total" value={inr(totals.standard)} note="At the list rate" />
                {totals.discount > 0 && <PriceRow label="Package discount" note={`${Math.round((totals.discount / totals.standard) * 100)}% off the list rate`} value={`− ${inr(totals.discount)}`} tone="save" />}
                <div className="border-t border-[#eef0f2] pt-3">
                  <PriceRow label="Subtotal" value={inr(totals.subtotal)} note="Excl. GST" tone="strong" />
                </div>
                <PriceRow label={`GST (${GST_PCT}%)`} value={inr(totals.gst)} />
                <div className="border-t border-[#eef0f2] pt-3">
                  <PriceRow label="Estimated total" value={inr(totals.total)} note="Incl. GST · before any voucher" tone="strong" />
                </div>
              </div>
              <button type="button" onClick={proceed} disabled={included.length === 0 || pending} className="btn-loky-cta mt-5 inline-flex h-12 w-full items-center justify-center gap-2 rounded-xl text-[15px] font-bold text-white disabled:cursor-not-allowed disabled:opacity-50" data-testid="summary-continue">
                Continue to quotation <ArrowRight className="size-4" strokeWidth={2.4} />
              </button>
              {excluded.size > 0 && included.length < lines.length ? (
                <p className="mt-2 text-center text-[12px] text-[#b54708]">{lines.length - included.length} unticked screen{lines.length - included.length === 1 ? "" : "s"} will be left out.</p>
              ) : (
                <p className="mt-2 text-center text-[12px] text-[#64748b]">Next: slot length, voucher and your brand details.</p>
              )}
            </div>

            <div className="rounded-2xl border border-[#e0e0e0] bg-white p-5">
              <h2 className="text-[15px] font-bold text-[#212121]">What happens next</h2>
              <ul className="mt-3 space-y-3.5">
                {NEXT_POINTS.map((point) => (
                  <li key={point.title} className="flex gap-3">
                    <span aria-hidden className="mt-0.5 flex size-6 shrink-0 items-center justify-center rounded-full bg-lk/10 text-lk"><Check className="size-3.5" strokeWidth={3} /></span>
                    <div>
                      <p className="text-[13px] font-bold text-[#212121]">{point.title}</p>
                      <p className="text-[12px] leading-snug text-[#64748b]">{point.body}</p>
                    </div>
                  </li>
                ))}
              </ul>
            </div>
          </aside>
        </div>
      )}
    </>
  );
}
