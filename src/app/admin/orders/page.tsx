import Link from "next/link";
import { DeskActions } from "@/components/admin/desk-actions";
import { OrderPriceRows, ToneBadge } from "@/components/orders/order-parts";
import { PageHeader } from "@/components/portal/shell";
import { formatDateLong, formatDateTime, formatINR } from "@/lib/format";
import { DESK_VIEWS, DESK_VIEW_LABEL, ORDER_EVENT_LABEL, allowedActions, deskBadge, deskViewFor, formatDay, needsReview, type DeskView } from "@/lib/orders";
import { requireRole } from "@/lib/server/auth";
import { cn } from "@/lib/utils";
import { factsOf, listOrders, overlapsFor } from "@/services/orders";

export const metadata = { title: "Orders — Loky Media Admin" };

const heading = "mb-2 text-[12px] font-bold tracking-wide text-v-muted uppercase";

export default async function AdminOrdersPage(props: PageProps<"/admin/orders">) {
  await requireRole("admin");
  const sp = await props.searchParams;
  const view: DeskView = DESK_VIEWS.find((v) => v === sp.view) ?? "todo";
  const all = await listOrders();
  const counts = new Map<DeskView, number>(DESK_VIEWS.map((v) => [v, 0]));
  for (const o of all) counts.set(deskViewFor(factsOf(o)), (counts.get(deskViewFor(factsOf(o))) ?? 0) + 1);
  counts.set("all", all.length);
  const shown = view === "all" ? all : all.filter((o) => deskViewFor(factsOf(o)) === view);

  return (
    <>
      <PageHeader title="Orders" subtitle="Bookings placed by advertisers. Approve them, record payments and follow each campaign until it finishes." />
      <div className="px-6 py-6 md:px-8">
        <nav className="flex flex-wrap gap-2" aria-label="Order views" data-testid="desk-views">
          {DESK_VIEWS.map((v) => (
            <Link key={v} href={v === "todo" ? "/admin/orders" : `/admin/orders?view=${v}`} aria-current={v === view ? "page" : undefined} className={cn("inline-flex h-9 items-center gap-2 rounded-full border px-4 text-[13px] font-semibold whitespace-nowrap", v === view ? "border-v-deep bg-v-deep text-white" : "border-v-line bg-white text-ink hover:bg-v-panel")} data-testid={`desk-view-${v}`}>
              {DESK_VIEW_LABEL[v]}
              <span className={cn("rounded-full px-1.5 text-[12px]", v === view ? "bg-white/20" : "bg-v-panel text-v-muted")}>{counts.get(v) ?? 0}</span>
            </Link>
          ))}
        </nav>

        {shown.length === 0 ? (
          <p className="mt-6 rounded-xl border border-dashed border-v-line bg-white py-12 text-center text-[14px] text-ink-soft" data-testid="desk-empty">{all.length === 0 ? "No orders yet. They appear here as soon as an advertiser books a quotation." : "Nothing in this view."}</p>
        ) : (
          <ul className="mt-5 space-y-3" data-testid="desk-orders">
            {shown.map((o) => {
              const q = o.quotation;
              const facts = factsOf(o);
              const badge = deskBadge(facts);
              const items = [...(q?.items ?? [])].sort((a, b) => a.sortOrder - b.sortOrder);
              const overlaps = overlapsFor(o, all);
              const warnings = items.flatMap((i) => (overlaps.has(i.billboardId) ? [`${i.billboard?.name ?? "A screen"} also has ${overlaps.get(i.billboardId)!.join(", ")} on these dates. Check it has room.`] : []));
              return (
                <li key={o.id} className="rounded-xl border border-v-line bg-white" data-testid={`desk-order-${o.id}`}>
                  <details open={shown.length === 1}>
                    <summary className="flex cursor-pointer list-none flex-col gap-3 p-4 hover:bg-v-panel/50 sm:flex-row sm:items-center sm:justify-between [&::-webkit-details-marker]:hidden">
                      <span className="min-w-0">
                        <span className="block font-mono text-[13px] font-bold text-v-deep">{o.reference}</span>
                        <span className="block text-[16px] font-bold [overflow-wrap:anywhere]">{q?.company ?? q?.clientName ?? o.contactName}</span>
                        <span className="mt-0.5 block text-[13px] text-ink-soft">{o.contactName} · {items.length} screen{items.length === 1 ? "" : "s"} · {formatDay(o.startDate)} to {formatDay(o.endDate)}</span>
                      </span>
                      <span className="flex shrink-0 items-center justify-between gap-3 sm:flex-col sm:items-end sm:gap-1.5">
                        <ToneBadge tone={badge.tone}>{badge.label}</ToneBadge>
                        <span className="text-[15px] font-bold tabular-nums">{formatINR(Number(o.total))}</span>
                      </span>
                    </summary>
                    <div className="border-t border-v-line p-4 md:p-5">
                      {needsReview(facts) && <p className="mb-5 rounded-lg bg-v-red-tint px-4 py-3 text-[14px] text-v-red">PhonePe reported a payment this order could not accept (wrong amount, or the order was already paid or cancelled). Check it in the PhonePe dashboard, refund or record it, then mark it checked.</p>}
                      {o.cancelReason && <p className="mb-5 text-[14px] text-ink-soft">Cancelled: {o.cancelReason}</p>}
                      <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_300px]">
                        <div className="min-w-0 space-y-6">
                          <section>
                            <h3 className={heading}>Screens</h3>
                            <ul className="divide-y divide-v-line">
                              {items.map((i) => (
                                <li key={i.id} className="py-3 first:pt-0 last:pb-0">
                                  <div className="flex items-start justify-between gap-3">
                                    <p className="text-[14px] font-bold">{i.billboard?.name ?? "Screen"} <span className="font-mono text-[12px] font-normal text-v-muted">{i.billboard?.code}</span></p>
                                    <p className="shrink-0 text-[14px] font-semibold tabular-nums">{formatINR(Number(i.lineTotal))}</p>
                                  </div>
                                  <p className="mt-0.5 text-[13px] text-ink-soft">{[i.billboard?.locality, i.billboard?.city].filter(Boolean).join(", ")} · {i.months} month{i.months === 1 ? "" : "s"} · {q?.slotSeconds} sec</p>
                                  {overlaps.has(i.billboardId) && <p className="mt-1 text-[13px] text-v-rust">Also booked on these dates: {overlaps.get(i.billboardId)!.join(", ")}</p>}
                                </li>
                              ))}
                            </ul>
                          </section>
                          <section>
                            <h3 className={heading}>Actions</h3>
                            <DeskActions orderId={o.id} updatedAt={o.updatedAt.toISOString()} actions={allowedActions(facts)} warnings={warnings} />
                          </section>
                          <section>
                            <h3 className={heading}>History</h3>
                            <ol className="space-y-2" data-testid="desk-history">
                              {(o.events ?? []).map((ev) => (
                                <li key={ev.id} className="text-[13px] text-ink-soft [overflow-wrap:anywhere]">
                                  <span className="font-semibold text-ink">{ORDER_EVENT_LABEL[ev.event] ?? ev.event}</span> · {formatDateTime(ev.createdAt)}{ev.byName ? ` · ${ev.byName}` : ""}
                                  {ev.note && <span className="block text-v-muted">{ev.note}</span>}
                                </li>
                              ))}
                            </ol>
                          </section>
                        </div>
                        <div className="space-y-6">
                          <section>
                            <h3 className={heading}>Customer</h3>
                            <div className="space-y-1 text-[14px]">
                              <p className="font-bold">{o.contactName}</p>
                              <p><a href={`tel:+91${o.contactPhone}`} className="font-semibold text-v-deep hover:underline">+91 {o.contactPhone}</a></p>
                              {o.contactEmail && <a href={`mailto:${o.contactEmail}`} className="block font-semibold break-all text-v-deep hover:underline">{o.contactEmail}</a>}
                              <p className="text-[13px] text-ink-soft [overflow-wrap:anywhere]">Account: {o.user?.name ?? "Removed"}{o.user?.phone ? ` · ${o.user.phone}` : ""}</p>
                              {q && <p className="text-[13px] text-ink-soft">Quotation: <Link href={`/qt/${q.shareToken}`} target="_blank" className="font-semibold text-v-deep hover:underline">{q.number}</Link></p>}
                              <p className="text-[13px] text-ink-soft">{o.method === "online" ? "Chose to pay online" : "Sent a booking request"} on {formatDateLong(o.createdAt)}</p>
                              {o.employeeName && <p className="text-[13px] text-ink-soft" data-testid="desk-employee">Placed by {o.employeeName} ({o.employeeCode})</p>}
                            </div>
                          </section>
                          <section>
                            <h3 className={heading}>Price and payment</h3>
                            {q && <OrderPriceRows q={q} />}
                            <div className="mt-4 space-y-1 text-[13px] text-ink-soft">
                              {o.paidAt ? (
                                <>
                                  <p className="font-bold text-[#067647]">Paid {o.paidVia === "phonepe" ? "on PhonePe" : "offline"} · {formatDateLong(o.paidAt)}{o.paidTest ? " · test payment" : ""}</p>
                                  <p className="break-all">Reference: {o.paidReference}</p>
                                </>
                              ) : (
                                <p className="font-semibold">Not paid</p>
                              )}
                              {(o.attempts ?? []).length > 0 && <p>PhonePe attempts: {(o.attempts ?? []).map((a) => a.state).join(", ")}</p>}
                            </div>
                          </section>
                        </div>
                      </div>
                    </div>
                  </details>
                </li>
              );
            })}
          </ul>
        )}
      </div>
    </>
  );
}
