import type { BookingOrder, CustomerQuotation } from "@/db";
import { formatINR } from "@/lib/format";
import { TONE_CLASS, formatDay, orderStage, type Tone } from "@/lib/orders";
import { cn } from "@/lib/utils";
import { mediaUrls } from "@/services/catalog";
import { factsOf } from "@/services/orders";

export { TestPaymentNote, orderCard } from "./order-parts-client";

export function ToneBadge({ tone, children, className }: { tone: Tone; children: React.ReactNode; className?: string }) {
  return <span className={cn("inline-flex rounded-full px-2.5 py-1 text-[12px] font-bold whitespace-nowrap", TONE_CLASS[tone], className)}>{children}</span>;
}

export function OrderStatusBadge({ order }: { order: BookingOrder }) {
  const stage = orderStage(factsOf(order));
  return <ToneBadge tone={stage.tone}>{stage.label}</ToneBadge>;
}

/** The screens of a quotation, one row each. `dates` adds the campaign dates of a placed order. */
export function OrderLines({ q, dates }: { q: CustomerQuotation; dates?: { start: string; end: string } }) {
  const items = [...(q.items ?? [])].sort((a, b) => a.sortOrder - b.sortOrder);
  return (
    <ul className="divide-y divide-[#eef0f2]" data-testid="order-lines">
      {items.map((item) => {
        const b = item.billboard;
        const image = b ? mediaUrls(b)[0] : undefined;
        return (
          <li key={item.id} className="flex gap-3 py-4 first:pt-0 last:pb-0">
            {image ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={image} alt="" width={72} height={56} className="h-14 w-[72px] shrink-0 rounded-lg bg-[#f2f4f7] object-cover" />
            ) : (
              <span className="h-14 w-[72px] shrink-0 rounded-lg bg-[#f2f4f7]" />
            )}
            <div className="min-w-0 flex-1">
              <p className="text-[14px] leading-snug font-bold text-[#212121]">{b?.name ?? "Screen"}</p>
              <p className="mt-0.5 text-[12px] text-[#64748b]">{[b?.locality, b?.city].filter(Boolean).join(", ")}</p>
              <p className="mt-1 text-[13px] text-[#475467]">
                {dates ? `${formatDay(dates.start)} to ${formatDay(dates.end)} · ` : ""}
                {item.months} month{item.months === 1 ? "" : "s"} · {q.slotSeconds} sec
              </p>
            </div>
            <p className="shrink-0 text-[14px] font-semibold text-[#212121] tabular-nums">{formatINR(Number(item.lineTotal))}</p>
          </li>
        );
      })}
    </ul>
  );
}

function PriceRow({ label, value, note, tone }: { label: string; value: string; note?: string; tone?: "save" | "strong" }) {
  return (
    <div className="flex items-baseline justify-between gap-3">
      <span className={cn("text-[14px]", tone === "strong" ? "font-bold text-[#212121]" : "text-[#475467]")}>
        {label}
        {note && <span className="ml-1.5 text-[12px] font-normal text-[#8a94a3]">{note}</span>}
      </span>
      <span className={cn("tabular-nums", tone === "strong" ? "text-[18px] font-bold text-[#212121]" : tone === "save" ? "text-[14px] font-semibold text-[#067647]" : "text-[14px] font-semibold text-[#212121]")}>{value}</span>
    </div>
  );
}

/** The quotation's frozen amounts: list price, package and voucher savings, GST and the total to pay. */
export function OrderPriceRows({ q }: { q: CustomerQuotation }) {
  const list = (q.items ?? []).reduce((n, i) => n + Number(i.listPerMonth) * i.months, 0);
  const subtotal = Number(q.subtotal);
  const voucher = Number(q.discountAmount);
  return (
    <div className="space-y-3" data-testid="order-price">
      <PriceRow label="Item total" value={formatINR(list)} note="At the list rate" />
      {list > subtotal && <PriceRow label="Package discount" value={`− ${formatINR(list - subtotal)}`} tone="save" />}
      {voucher > 0 && <PriceRow label={`Voucher${q.voucherTitle ? ` “${q.voucherTitle}”` : ""}`} value={`− ${formatINR(voucher)}`} tone="save" />}
      <div className="border-t border-[#eef0f2] pt-3">
        <PriceRow label="Subtotal" value={formatINR(subtotal - voucher)} note="Excl. GST" />
      </div>
      <PriceRow label={`GST (${Number(q.gstPct)}%)`} value={formatINR(Number(q.gstAmount))} />
      <div className="border-t border-[#eef0f2] pt-3">
        <PriceRow label="Total" value={formatINR(Number(q.total))} note="Incl. GST" tone="strong" />
      </div>
    </div>
  );
}
