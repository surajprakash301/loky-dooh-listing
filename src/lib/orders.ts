/** Rules for bookings that the customer pages, the admin desk and the server all share. No server-only imports here. */

/** "request": Loky approves first, then the customer pays. "online": the customer pays now, then Loky approves. */
export const BOOKING_METHODS = ["request", "online"] as const;
export type BookingMethod = (typeof BOOKING_METHODS)[number];

/** "confirmed" always means both approved by Loky and paid in full. */
export const ORDER_STATUSES = ["requested", "approved", "confirmed", "live", "completed", "cancelled"] as const;
export type OrderStatus = (typeof ORDER_STATUSES)[number];

/** "review": PhonePe reported money this order cannot accept as its payment, so a person has to look. "resolved": someone did. */
export type AttemptState = "pending" | "failed" | "completed" | "review" | "resolved";

export type OnlinePayment = { available: boolean; test: boolean };

/** The parts of an order the rules below need. */
export type OrderFacts = { status: OrderStatus; method: BookingMethod; paid: boolean; attempts: { state: AttemptState }[] };

export const needsReview = (o: Pick<OrderFacts, "attempts">) => o.attempts.some((a) => a.state === "review");
export const hasOpenPayment = (o: Pick<OrderFacts, "attempts">) => o.attempts.some((a) => a.state === "pending");

export type Tone = "wait" | "good" | "neutral" | "bad";
export const TONE_CLASS: Record<Tone, string> = {
  wait: "bg-[#fff4e5] text-[#b54708]",
  good: "bg-[#ecfdf3] text-[#067647]",
  neutral: "bg-[#f2f4f7] text-[#475467]",
  bad: "bg-[#fef3f2] text-[#b42318]",
};

/** What the customer is told about where their order stands. */
export function orderStage(o: OrderFacts): { label: string; detail: string; tone: Tone } {
  switch (o.status) {
    case "cancelled":
      return { label: "Cancelled", detail: "This booking was cancelled. Contact the Loky team with any questions.", tone: "bad" };
    case "completed":
      return { label: "Completed", detail: "This campaign has finished.", tone: "neutral" };
    case "live":
      return { label: "Live", detail: "Your ads are running.", tone: "good" };
    case "confirmed":
      return { label: "Confirmed", detail: "Loky approved your booking and it is paid in full.", tone: "good" };
    case "approved":
      return { label: "Approved · payment due", detail: "Loky approved your booking. Pay in full to confirm it.", tone: "wait" };
    case "requested":
      if (o.paid) return { label: "Paid · awaiting confirmation", detail: "We have received your payment. Loky will check the screens and your ads before confirming.", tone: "wait" };
      if (needsReview(o)) return { label: "Payment being checked", detail: "Please do not pay again. The Loky team needs to check this payment.", tone: "wait" };
      if (o.method === "online") return { label: "Payment pending", detail: "Your order is saved, but it has not been paid.", tone: "wait" };
      return { label: "Awaiting confirmation", detail: "Loky will check the screens and your ads. You do not need to pay yet.", tone: "wait" };
  }
}

/** The same order as the desk labels it. */
export function deskBadge(o: OrderFacts): { label: string; tone: Tone } {
  if (needsReview(o)) return { label: "Check payment", tone: "bad" };
  switch (o.status) {
    case "requested":
      if (o.paid) return { label: "Paid · to approve", tone: "wait" };
      return o.method === "online" ? { label: "Online payment not finished", tone: "neutral" } : { label: "To approve", tone: "wait" };
    case "approved":
      return { label: "Approved · payment due", tone: "wait" };
    case "confirmed":
      return { label: "Confirmed", tone: "good" };
    case "live":
      return { label: "Live", tone: "good" };
    case "completed":
      return { label: "Completed", tone: "neutral" };
    case "cancelled":
      return { label: "Cancelled", tone: "neutral" };
  }
}

export const DESK_ACTIONS = ["approve", "record_payment", "resolve_review", "go_live", "complete", "cancel"] as const;
export type DeskAction = (typeof DESK_ACTIONS)[number];

/** These need a note: a payment reference, what was checked, or the reason the customer sees. */
export const NOTE_REQUIRED: readonly DeskAction[] = ["record_payment", "resolve_review", "cancel"];
export const DESK_NOTE_MAX = 300;

export const DESK_ACTION_COPY: Record<DeskAction, { button: string; effect: string; note?: string }> = {
  approve: { button: "Approve booking", effect: "Says the screens and ads are fine. If it is already paid the booking becomes confirmed; otherwise the customer is asked to pay." },
  record_payment: { button: "Record payment", effect: "Use this when the customer paid by bank transfer, cheque or cash.", note: "Payment reference (UTR, cheque number or receipt)" },
  resolve_review: { button: "Mark payment checked", effect: "Use this after you have looked at the PhonePe payment that could not be matched to this order.", note: "What you checked and what was done" },
  go_live: { button: "Mark live", effect: "Says the ads are now running on the screens." },
  complete: { button: "Mark completed", effect: "Says the campaign has finished." },
  cancel: { button: "Cancel order", effect: "Cancels the booking. The customer sees the reason. Any money already paid has to be refunded by the Loky team.", note: "Reason shown to the customer" },
};

/** The page and the server share these rules; the server always checks them again. */
export function allowedActions(o: OrderFacts): DeskAction[] {
  const allowed: Record<DeskAction, boolean> = {
    approve: o.status === "requested",
    record_payment: (o.status === "requested" || o.status === "approved") && !o.paid,
    resolve_review: needsReview(o),
    go_live: o.status === "confirmed",
    complete: o.status === "live",
    cancel: o.status !== "cancelled" && o.status !== "completed",
  };
  return DESK_ACTIONS.filter((a) => allowed[a]);
}

export const DESK_VIEWS = ["todo", "payment", "confirmed", "live", "finished", "all"] as const;
export type DeskView = (typeof DESK_VIEWS)[number];
export const DESK_VIEW_LABEL: Record<DeskView, string> = { todo: "To do", payment: "Payment due", confirmed: "Confirmed", live: "Live", finished: "Finished", all: "All" };

/** Exactly one view per order, besides "all". A payment to check always comes first. */
export function deskViewFor(o: OrderFacts): Exclude<DeskView, "all"> {
  if (needsReview(o)) return "todo";
  switch (o.status) {
    case "requested":
      return o.method === "online" && !o.paid ? "payment" : "todo";
    case "approved":
      return "payment";
    case "confirmed":
      return "confirmed";
    case "live":
      return "live";
    default:
      return "finished";
  }
}

export const ORDER_EVENT_LABEL: Record<string, string> = {
  created: "Order placed",
  approve: "Approved",
  record_payment: "Payment recorded",
  resolve_review: "Payment checked",
  go_live: "Marked live",
  complete: "Marked completed",
  cancel: "Cancelled",
  payment_started: "Online payment started",
  payment_failed: "Online payment failed",
  payment_needs_review: "Online payment needs checking",
  paid: "Paid online",
};

/** Employee codes: 3 to 32 capital letters, digits or hyphens. */
export const EMPLOYEE_CODE_PATTERN = /^[A-Z0-9][A-Z0-9-]{2,31}$/;
export const normalizeCode = (v: unknown) => (typeof v === "string" ? v.trim().toUpperCase() : "");

/** A month is 30 days, as in pricing. Both dates are part of the campaign. */
export function endDateFor(startDate: string, months: number): string {
  const d = new Date(`${startDate}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + months * 30 - 1);
  return d.toISOString().slice(0, 10);
}

/** Today's date in India, as YYYY-MM-DD. */
export const todayInIndia = () => new Date(Date.now() + 5.5 * 60 * 60 * 1000).toISOString().slice(0, 10);

/** "05 Dec 2026" from a YYYY-MM-DD date, without any time-zone shift. */
export function formatDay(day: string): string {
  return new Date(`${day}T00:00:00Z`).toLocaleDateString("en-IN", { day: "2-digit", month: "short", year: "numeric", timeZone: "UTC" });
}
