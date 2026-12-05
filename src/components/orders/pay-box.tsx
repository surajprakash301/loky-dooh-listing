"use client";

import { useRouter } from "next/navigation";
import { useActionState, useEffect, useState } from "react";
import { payOrderAction } from "@/actions/orders";
import { idle } from "@/actions/types";
import { TestPaymentNote } from "./order-parts-client";

/** While PhonePe is still deciding, check every 5 seconds for about 2 minutes. */
const POLL_MS = 5000;
const MAX_POLLS = 24;

/** The unpaid order's payment area: what happened to the last attempt, and the Pay button when paying is possible. */
export function PayBox({ orderId, amount, lastAttempt, canPay, test, approved }: { orderId: number; amount: string; lastAttempt: "pending" | "failed" | null; canPay: boolean; test: boolean; approved: boolean }) {
  const router = useRouter();
  const [state, act, busy] = useActionState(payOrderAction.bind(null, orderId), idle);
  const [polls, setPolls] = useState(0);
  const waiting = lastAttempt === "pending" && polls < MAX_POLLS;

  useEffect(() => {
    if (!waiting) return;
    const timer = window.setTimeout(() => {
      router.refresh();
      setPolls((n) => n + 1);
    }, POLL_MS);
    return () => window.clearTimeout(timer);
  }, [waiting, polls, router]);

  return (
    <div className="mt-5 space-y-3 border-t border-[#eef0f2] pt-4" aria-live="polite" data-testid="pay-box">
      {lastAttempt === "pending" && <p className="text-[13px] text-[#475467]">We are waiting for PhonePe to update your payment. If you have already paid, do not pay again.</p>}
      {lastAttempt === "failed" && <p className="rounded-lg bg-[#fef3f2] px-3 py-2 text-[13px] text-[#b42318]">The last payment did not go through.{canPay ? " You can try again." : ""}</p>}
      {canPay ? (
        <form action={act} className="space-y-3">
          {test && <TestPaymentNote />}
          <button type="submit" disabled={busy} className="btn-loky-cta inline-flex h-12 w-full items-center justify-center rounded-xl text-[15px] font-bold text-white disabled:opacity-60" data-testid="pay-now">
            {busy ? "Opening PhonePe…" : lastAttempt === "pending" ? "Return to payment" : `Pay ${amount}`}
          </button>
        </form>
      ) : approved ? (
        <p className="text-[13px] text-[#475467]" data-testid="pay-offline">Online payment is not available for this order right now. The Loky team will share how to pay.</p>
      ) : null}
      {state.error && <p role="alert" className="text-[13px] text-[#b42318]">{state.error}</p>}
    </div>
  );
}
