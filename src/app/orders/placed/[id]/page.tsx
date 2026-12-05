import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import { OrderLines, OrderPriceRows, OrderStatusBadge, TestPaymentNote, orderCard } from "@/components/orders/order-parts";
import { PayBox } from "@/components/orders/pay-box";
import { formatDateLong, formatINR } from "@/lib/format";
import { needsReview, orderStage } from "@/lib/orders";
import { getSession } from "@/lib/server/auth";
import { onlinePayment } from "@/lib/server/phonepe";
import { canPayOnline, factsOf, getMyOrder } from "@/services/orders";

export const metadata = { title: "Order — Loky Media" };

export default async function OrderPage(props: PageProps<"/orders/placed/[id]">) {
  const s = await getSession();
  if (s?.role !== "customer") return null; // the layout shows the sign-in prompt
  const { id } = await props.params;
  const sp = await props.searchParams;
  const order = await getMyOrder(s.uid, Number(id));
  if (!order || !order.quotation) notFound();
  const q = order.quotation;
  const facts = factsOf(order);
  const stage = orderStage(facts);
  const last = order.attempts?.[order.attempts.length - 1];
  const lastAttempt = needsReview(facts) || order.paidAt ? null : last?.state === "pending" || last?.state === "failed" ? last.state : null;

  return (
    <div className="space-y-5" data-testid="order-page">
      <Link href="/orders/placed" className="inline-flex items-center gap-1 text-[13px] text-ink-soft hover:text-ink"><ArrowLeft className="size-3.5" /> All orders</Link>
      {sp.placed === "1" && (
        <p className="rounded-xl border border-green/40 bg-green/10 px-4 py-3 text-[14px] text-green" data-testid="placed-notice">
          {sp.pay === "failed" ? "Your order is saved, but PhonePe could not be opened. You can pay from this page." : order.method === "online" ? "Your order is saved." : "Your booking request has been sent. The Loky team will check the screens and get back to you."}
        </p>
      )}
      <section className={orderCard} aria-live="polite">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="min-w-0">
            <p className="text-[13px] font-bold text-lk" data-testid="order-reference">{order.reference}</p>
            <h2 className="mt-0.5 text-[20px] font-bold text-[#212121] [overflow-wrap:anywhere]">{q.company ?? q.clientName}</h2>
          </div>
          <OrderStatusBadge order={order} />
        </div>
        <p className="mt-3 text-[14px] text-[#475467]" data-testid="order-stage">{stage.detail}</p>
        {order.cancelReason && <p className="mt-1 text-[14px] text-[#475467]">Reason: {order.cancelReason}</p>}
        <p className="mt-1 text-[12px] text-[#8a94a3]">
          Booked on {formatDateLong(order.createdAt)} · from quotation <Link href={`/orders/quotations/${q.id}`} className="font-semibold text-lk hover:underline">{q.number}</Link>
        </p>
      </section>

      <div className="grid items-start gap-5 lg:grid-cols-[minmax(0,1fr)_320px]">
        <section className={orderCard}>
          <h3 className="mb-4 text-[16px] font-bold text-[#212121]">Screens</h3>
          <OrderLines q={q} dates={{ start: order.startDate, end: order.endDate }} />
        </section>
        <div className="space-y-5">
          <section className={orderCard}>
            <h3 className="mb-4 text-[16px] font-bold text-[#212121]">Price</h3>
            <OrderPriceRows q={q} />
            {order.paidAt ? (
              <div className="mt-5 space-y-2 border-t border-[#eef0f2] pt-4 text-[13px] text-[#475467]" data-testid="paid-box">
                <p><span className="font-bold text-[#067647]">Paid {formatINR(Number(order.total))}</span> on {formatDateLong(order.paidAt)}</p>
                <p className="break-all">Payment reference: {order.paidReference}</p>
                {order.paidTest && <TestPaymentNote />}
              </div>
            ) : order.status === "cancelled" ? null : (
              <PayBox orderId={order.id} amount={formatINR(Number(order.total))} lastAttempt={lastAttempt} canPay={canPayOnline(order)} test={onlinePayment().test} approved={order.status === "approved"} />
            )}
          </section>
          <section className={`${orderCard} text-[13px] text-[#475467]`}>
            <h3 className="mb-2 text-[16px] font-bold text-[#212121]">Contact</h3>
            <p>{order.contactName}</p>
            <p>+91 {order.contactPhone}</p>
            {order.contactEmail && <p className="break-all">{order.contactEmail}</p>}
            {order.employeeName && <p className="mt-2 text-[#667085]">Placed with {order.employeeName} from the Loky team</p>}
          </section>
        </div>
      </div>
    </div>
  );
}
