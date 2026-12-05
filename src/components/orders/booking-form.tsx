"use client";

import Link from "next/link";
import { useActionState, useState, useTransition } from "react";
import { type BookingState, checkEmployeeCodeAction, createOrderAction } from "@/actions/orders";
import { formatINR } from "@/lib/format";
import { endDateFor, formatDay, type BookingMethod, type OnlinePayment } from "@/lib/orders";
import { cn } from "@/lib/utils";
import { TestPaymentNote, orderCard } from "./order-parts-client";

const control =
  "mt-1.5 h-11 w-full min-w-0 rounded-xl border border-[#d0d5dd] bg-white px-3.5 text-[15px] text-[#212121] outline-none transition-colors placeholder:text-[#9aa3af] focus:border-lk focus:ring-2 focus:ring-lk/20 aria-[invalid=true]:border-[#d92d20]";
const cta = "btn-loky-cta inline-flex h-12 items-center justify-center rounded-xl px-5 text-[15px] font-bold text-white disabled:cursor-not-allowed disabled:opacity-60";

function Field({ label, error, name, ...input }: { label: string; error?: string; name: string } & React.InputHTMLAttributes<HTMLInputElement>) {
  return (
    <div>
      <label htmlFor={`book-${name}`} className="block text-[13px] font-semibold text-[#344054]">{label}</label>
      <input {...input} id={`book-${name}`} name={name} aria-invalid={error ? true : undefined} className={control} />
      {error && <p role="alert" className="mt-1.5 text-[13px] text-[#d92d20]">{error}</p>}
    </div>
  );
}

function MethodOption({ value, selected, title, body, disabled, onSelect }: { value: BookingMethod; selected: boolean; title: string; body: string; disabled?: boolean; onSelect: (v: BookingMethod) => void }) {
  return (
    <label className={cn("flex gap-3 rounded-xl border p-4 transition-colors has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-lk/40", selected ? "border-lk bg-lk/5" : "border-[#d0d5dd]", disabled ? "cursor-not-allowed opacity-60" : "cursor-pointer")} data-testid={`method-${value}`}>
      <input type="radio" name="method" value={value} checked={selected} disabled={disabled} onChange={() => onSelect(value)} className="mt-0.5 size-4 shrink-0 accent-[#10ad5d]" />
      <span>
        <span className="block text-[15px] font-bold text-[#212121]">{title}</span>
        <span className="mt-0.5 block text-[13px] leading-relaxed text-[#64748b]">{body}</span>
      </span>
    </label>
  );
}

/** Optional: a Loky team member booking for a customer adds their code, so the order records who placed it. */
function EmployeeCodeField() {
  const [open, setOpen] = useState(false);
  const [code, setCode] = useState("");
  const [applied, setApplied] = useState<{ code: string; name: string } | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [checking, start] = useTransition();

  const apply = () =>
    start(async () => {
      setError(null);
      const result = await checkEmployeeCodeAction(code);
      if (result.ok) setApplied({ code: result.code, name: result.name });
      else setError(result.error);
    });

  if (applied) {
    return (
      <div className="flex items-center justify-between gap-3 rounded-xl border border-lk/40 bg-lk/5 px-4 py-3" data-testid="employee-applied">
        <input type="hidden" name="employeeCode" value={applied.code} />
        <div className="min-w-0">
          <p className="truncate text-[14px] font-bold text-[#212121]">{applied.name}</p>
          <p className="text-[12px] font-semibold tracking-[0.04em] text-[#667085]">{applied.code} · Loky team</p>
        </div>
        <button type="button" onClick={() => { setApplied(null); setCode(""); }} className="text-[13px] font-semibold text-lk hover:underline">Remove</button>
      </div>
    );
  }
  if (!open) {
    return <button type="button" onClick={() => setOpen(true)} className="text-[13px] font-semibold text-lk hover:underline" data-testid="employee-open">Booking for a customer? Add employee code</button>;
  }
  return (
    <div>
      <label htmlFor="book-employee" className="block text-[13px] font-semibold text-[#344054]">Employee code</label>
      <div className="mt-1.5 flex gap-2">
        <input id="book-employee" value={code} onChange={(e) => setCode(e.target.value.toUpperCase())} onKeyDown={(e) => { if (e.key === "Enter") { e.preventDefault(); if (code.trim()) apply(); } }} autoCapitalize="characters" autoComplete="off" spellCheck={false} maxLength={32} aria-invalid={error ? true : undefined} className={cn(control, "mt-0 max-w-[260px] font-mono font-semibold tracking-wide")} data-testid="employee-input" />
        <button type="button" onClick={apply} disabled={!code.trim() || checking} className="inline-flex h-11 items-center rounded-xl border border-lk bg-white px-5 text-[14px] font-bold whitespace-nowrap text-lk hover:bg-lk/10 disabled:opacity-50" data-testid="employee-apply">{checking ? "Checking…" : "Apply"}</button>
      </div>
      {error && <p role="alert" className="mt-1.5 text-[13px] text-[#d92d20]" data-testid="employee-error">{error}</p>}
      <p className="mt-1.5 text-[12px] text-[#64748b]">It records who at Loky placed this order. It does not change the price.</p>
    </div>
  );
}

export function BookingForm({ quotationId, months, total, today, latest, online, prefill, children, price }: {
  quotationId: number;
  months: number;
  total: number;
  /** YYYY-MM-DD in India: the earliest start date. */
  today: string;
  latest: string;
  online: OnlinePayment;
  prefill: { name: string; phone: string; email: string };
  /** The screens, rendered on the server. */
  children: React.ReactNode;
  /** The price rows, rendered on the server. */
  price: React.ReactNode;
}) {
  const [state, act, busy] = useActionState(createOrderAction, {} as BookingState);
  const [method, setMethod] = useState<BookingMethod>("request");
  const [startDate, setStartDate] = useState(state.values?.startDate ?? "");
  const e = state.errors ?? {};
  const v = (k: keyof typeof prefill) => state.values?.[k] ?? prefill[k];

  return (
    <form action={act} noValidate className="grid items-start gap-5 lg:grid-cols-[minmax(0,1fr)_340px]" data-testid="booking-form">
      <input type="hidden" name="quotationId" value={quotationId} />
      <input type="hidden" name="expectedTotal" value={total} />
      <div className="min-w-0 space-y-5">
        <section className={orderCard}>
          <h2 className="mb-4 text-[17px] font-bold text-[#212121]">1. Check your screens</h2>
          {children}
        </section>

        <section className={orderCard}>
          <h2 className="text-[17px] font-bold text-[#212121]">2. When should the campaign start?</h2>
          <p className="mt-1 text-[13px] text-[#64748b]">Your quotation is for {months} month{months === 1 ? "" : "s"} (a month is 30 days).</p>
          <div className="mt-4 max-w-[260px]">
            <Field label="Start date" name="startDate" type="date" min={today} max={latest} value={startDate} onChange={(ev) => setStartDate(ev.target.value)} error={e.startDate} data-testid="start-date" />
          </div>
          {/^\d{4}-\d{2}-\d{2}$/.test(startDate) && <p className="mt-3 text-[13px] font-semibold text-[#475467]" data-testid="campaign-dates">Runs {formatDay(startDate)} to {formatDay(endDateFor(startDate, months))}.</p>}
        </section>

        <section className={orderCard}>
          <h2 className="text-[17px] font-bold text-[#212121]">3. Contact details</h2>
          <p className="mt-1 text-[13px] text-[#64748b]">Loky will use these to contact you about this booking.</p>
          <div className="mt-4 grid gap-4 sm:grid-cols-2">
            <div className="sm:col-span-2"><Field label="Name" name="name" autoComplete="name" defaultValue={v("name")} error={e.name} /></div>
            <Field label="Mobile (+91)" name="phone" type="tel" inputMode="numeric" autoComplete="tel-national" maxLength={10} defaultValue={v("phone")} error={e.phone} />
            <Field label="Email (optional)" name="email" type="email" autoComplete="email" defaultValue={v("email")} error={e.email} />
          </div>
          <div className="mt-5"><EmployeeCodeField /></div>
        </section>

        <fieldset className={cn(orderCard, "min-w-0")}>
          <legend className="sr-only">How would you like to book?</legend>
          <h2 aria-hidden className="text-[17px] font-bold text-[#212121]">4. How would you like to book?</h2>
          <div className="mt-4 grid gap-3">
            <MethodOption value="request" selected={method === "request"} title="Send a booking request" body="Loky checks the screens and your ads first. You pay in full after approval." onSelect={setMethod} />
            <MethodOption value="online" selected={method === "online"} disabled={!online.available} title="Pay online now" body={online.available ? "Pay the full amount on PhonePe. Loky still checks the screens and your ads before confirming." : "Online payment is not available right now. You can send a booking request instead."} onSelect={setMethod} />
          </div>
        </fieldset>
      </div>

      <aside className={cn(orderCard, "lg:sticky lg:top-6")}>
        <h2 className="mb-4 text-[17px] font-bold text-[#212121]">Price</h2>
        {price}
        {method === "online" && online.test && <div className="mt-4"><TestPaymentNote /></div>}
        <label className="mt-5 flex gap-2.5 text-[13px] leading-relaxed text-[#475467]">
          <input type="checkbox" name="acceptedTerms" className="mt-0.5 size-4 shrink-0 accent-[#10ad5d]" data-testid="accept-terms" />
          <span>I confirm these details. Campaigns are prepaid, and a booking is final only after the Loky team approves it and it is paid in full.</span>
        </label>
        {state.error && (
          <div role="alert" className="mt-4 rounded-lg bg-[#fef3f2] px-3 py-2 text-[13px] text-[#b42318]" data-testid="booking-error">
            {state.error}
            {state.data?.orderId && <Link href={`/orders/placed/${state.data.orderId}`} className="ml-1 font-semibold underline">Open order</Link>}
            {state.data?.reload && <button type="button" onClick={() => window.location.reload()} className="ml-1 font-semibold underline">Show the new price</button>}
          </div>
        )}
        <button type="submit" disabled={busy} className={cn(cta, "mt-4 w-full")} data-testid="place-order">
          {busy ? (method === "online" ? "Opening PhonePe…" : "Sending…") : method === "online" ? `Pay ${formatINR(total)}` : "Send booking request"}
        </button>
        <p className="mt-2 text-center text-[12px] text-[#64748b]">{method === "online" ? "You will pay on PhonePe's secure page." : "You will not be charged now."}</p>
      </aside>
    </form>
  );
}
