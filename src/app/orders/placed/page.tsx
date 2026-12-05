import Link from "next/link";
import { PackageOpen } from "lucide-react";
import { OrderStatusBadge } from "@/components/orders/order-parts";
import { formatDateLong, formatINR } from "@/lib/format";
import { formatDay } from "@/lib/orders";
import { getSession } from "@/lib/server/auth";
import { listMyOrders } from "@/services/orders";

export const metadata = { title: "Orders — Loky Media" };

export default async function PlacedOrdersPage() {
  const s = await getSession();
  if (s?.role !== "customer") return null; // the layout shows the sign-in prompt
  const orders = await listMyOrders(s.uid);
  if (orders.length === 0) {
    return (
      <div className="rounded-2xl border border-dashed border-line bg-white p-12 text-center" data-testid="orders-empty">
        <PackageOpen className="mx-auto size-10 text-ink-soft" />
        <h2 className="mt-3 text-[20px] font-bold">No orders yet</h2>
        <p className="mx-auto mt-2 max-w-[460px] text-[14px] text-ink-soft">Open a quotation under <Link href="/orders" className="font-semibold text-green hover:underline">Active quotations</Link> and choose “Book this campaign”. Your bookings will appear here.</p>
      </div>
    );
  }
  return (
    <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3" data-testid="orders-list">
      {orders.map((o) => {
        const q = o.quotation;
        const count = q?.items?.length ?? 0;
        return (
          <Link key={o.id} href={`/orders/placed/${o.id}`} className="rounded-2xl border border-line bg-white p-5 shadow-[0_2px_10px_rgba(0,0,0,0.04)] transition-shadow hover:shadow-md" data-testid={`order-${o.id}`}>
            <div className="flex items-start justify-between gap-3">
              <span className="font-mono text-[13px] font-semibold text-green">{o.reference}</span>
              <OrderStatusBadge order={o} />
            </div>
            <p className="mt-3 text-[18px] font-bold">{q?.company ?? q?.clientName ?? o.contactName}</p>
            <p className="mt-0.5 text-[13px] text-ink-soft">{count} location{count === 1 ? "" : "s"}{q ? ` in ${q.city}` : ""} · {formatDay(o.startDate)} to {formatDay(o.endDate)}</p>
            <p className="mt-3 text-[22px] font-bold">{formatINR(Number(o.total))} <span className="text-[12px] font-normal text-ink-soft">incl. GST</span></p>
            <p className="mt-1 text-[12px] text-ink-soft">Booked {formatDateLong(o.createdAt)}{o.paidAt ? " · paid" : ""}</p>
          </Link>
        );
      })}
    </div>
  );
}
