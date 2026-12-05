import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import { CampaignSteps } from "@/components/campaign/campaign-steps";
import { BookingForm } from "@/components/orders/booking-form";
import { OrderLines, OrderPriceRows, orderCard } from "@/components/orders/order-parts";
import { User } from "@/db";
import { todayInIndia } from "@/lib/orders";
import { getSession } from "@/lib/server/auth";
import { onlinePayment } from "@/lib/server/phonepe";
import { bookingBlock, latestStartDate, standingOrderFor } from "@/services/orders";
import { getMyQuotation } from "@/services/quotes";

export const metadata = { title: "Book your campaign — Loky Media" };

export default async function BookQuotationPage(props: PageProps<"/orders/quotations/[id]/book">) {
  const s = await getSession();
  if (s?.role !== "customer") return null; // the layout shows the sign-in prompt
  const { id } = await props.params;
  const q = await getMyQuotation(s.uid, Number(id));
  if (!q) notFound();
  const existing = await standingOrderFor(q.id);
  if (existing) redirect(`/orders/placed/${existing.id}`);
  const blocked = bookingBlock(q);
  const user = await User.findByPk(s.uid, { attributes: ["phone", "email"] });

  return (
    <div>
      <Link href={`/orders/quotations/${q.id}`} className="inline-flex items-center gap-1 text-[13px] text-ink-soft hover:text-ink"><ArrowLeft className="size-3.5" /> Back to quotation {q.number}</Link>
      <h2 className="mt-1 text-[22px] font-bold">Book your campaign</h2>
      <p className="text-[13px] text-ink-soft">{q.company ?? q.clientName} · quotation {q.number}</p>
      <CampaignSteps current="quote" className="mt-4" />
      <div className="mt-6">
        {blocked ? (
          <div className={`${orderCard} py-12 text-center`} data-testid="booking-blocked">
            <h3 className="text-[18px] font-bold text-[#212121]">This quotation cannot be booked</h3>
            <p className="mx-auto mt-1.5 mb-5 max-w-[440px] text-[14px] text-[#64748b]">{blocked}</p>
            <Link href="/listing" className="btn-loky-cta inline-flex h-12 items-center rounded-xl px-5 text-[15px] font-bold text-white">Browse screens</Link>
          </div>
        ) : (
          <BookingForm
            quotationId={q.id}
            months={q.months}
            total={Math.round(Number(q.total))}
            today={todayInIndia()}
            latest={latestStartDate()}
            online={onlinePayment()}
            prefill={{ name: q.clientName, phone: q.clientPhone || user?.phone || "", email: q.clientEmail || user?.email || "" }}
            price={<OrderPriceRows q={q} />}
          >
            <OrderLines q={q} />
          </BookingForm>
        )}
      </div>
    </div>
  );
}
