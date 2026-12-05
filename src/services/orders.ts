import { randomInt, randomUUID } from "node:crypto";
import { Op, UniqueConstraintError, type OrderItem } from "sequelize";
import { BookingOrder, CustomerQuotation, EmployeeCode, OrderEvent, OrderPaymentAttempt, sequelize } from "@/db";
import {
  EMPLOYEE_CODE_PATTERN,
  NOTE_REQUIRED,
  allowedActions,
  endDateFor,
  hasOpenPayment,
  needsReview,
  normalizeCode,
  todayInIndia,
  type BookingMethod,
  type DeskAction,
  type OrderFacts,
} from "@/lib/orders";
import { CHECKOUT_SECONDS, PhonePeError, checkoutStatus, createCheckout, onlinePayment } from "@/lib/server/phonepe";
import { ITEM_INCLUDE, getMyQuotation } from "./quotes";

/** A message that is safe to show to the person who caused it. `code` lets the page react (reload the price, link the order). */
export class OrderError extends Error {
  constructor(message: string, readonly code?: "already_booked" | "price_changed" | "stale", readonly orderId?: number) {
    super(message);
  }
}

/** A checkout PhonePe has never heard of counts as failed only after this long, in case the request was just slow. */
const MISSING_GRACE_MS = 2 * 60 * 1000;
/** Do not send someone to a checkout page that is about to expire. */
const REUSE_MARGIN_MS = 60 * 1000;
/** How far ahead a campaign may start. */
const MAX_START_DAYS = 365;

const ORDER_INCLUDE = [
  { model: CustomerQuotation, as: "quotation", include: ITEM_INCLUDE },
  { model: OrderPaymentAttempt, as: "attempts" },
  { model: OrderEvent, as: "events" },
];
const ORDER_SORT: OrderItem[] = [
  [{ model: OrderPaymentAttempt, as: "attempts" }, "id", "ASC"],
  [{ model: OrderEvent, as: "events" }, "id", "ASC"],
];

export const factsOf = (o: BookingOrder): OrderFacts => ({ status: o.status, method: o.method, paid: !!o.paidAt, attempts: (o.attempts ?? []).map((a) => ({ state: a.state })) });

const logEvent = (orderId: number, event: string, note = "", byName: string | null = null, transaction?: import("sequelize").Transaction) =>
  OrderEvent.create({ orderId, event, note: note.slice(0, 400), byName }, { transaction });

const load = (where: Record<string, unknown>) => BookingOrder.findOne({ where, include: ORDER_INCLUDE, order: ORDER_SORT });

/* ---------- employee codes ---------- */

export async function findEmployee(raw: unknown): Promise<{ code: string; name: string } | null> {
  const code = normalizeCode(raw);
  if (!EMPLOYEE_CODE_PATTERN.test(code)) return null;
  const e = await EmployeeCode.findOne({ where: { code, isActive: true } });
  return e ? { code: e.code, name: e.name } : null;
}

export async function createEmployeeCode(d: { code: string; name: string }) {
  if (await EmployeeCode.findOne({ where: { code: d.code } })) throw new OrderError("This code is already in use. Choose a different one.");
  return EmployeeCode.create({ code: d.code, name: d.name });
}

/* ---------- placing an order ---------- */

/** The order standing against a quotation, if any (cancelled orders do not count). */
export const standingOrderFor = (quotationId: number) => BookingOrder.findOne({ where: { activeKey: `q${quotationId}` } });

/** Why this quotation cannot be booked right now, or null when it can. */
export function bookingBlock(q: { status: string }): string | null {
  if (q.status === "expired") return "This quotation has expired, so its prices are no longer held. Create a new quotation to book.";
  return null;
}

/** The last day a campaign may start on, as YYYY-MM-DD. */
export const latestStartDate = () => new Date(Date.now() + MAX_START_DAYS * 86_400_000).toISOString().slice(0, 10);

function checkStart(startDate: string) {
  const today = todayInIndia();
  if (Number.isNaN(Date.parse(`${startDate}T00:00:00Z`))) throw new OrderError("Pick the date your campaign starts.");
  if (startDate < today) throw new OrderError("The start date has passed. Pick today or a later date.");
  if (startDate > latestStartDate()) throw new OrderError("Pick a start date within the next 12 months.");
}

async function nextReference(): Promise<string> {
  const n = (await BookingOrder.count()) + 1;
  return `LKY-B-${todayInIndia().slice(0, 4)}-${String(n).padStart(5, "0")}`;
}

export type BookingInput = {
  quotationId: number;
  method: BookingMethod;
  startDate: string;
  name: string;
  phone: string;
  email?: string;
  employeeCode?: string;
  acceptedTerms: boolean;
  /** The total the customer reviewed. The booking is refused when the quotation's total differs. */
  expectedTotal: number;
};

/** Books a quotation for its owner. Prices come from the quotation, never from the browser. */
export async function createOrder(userId: number, d: BookingInput): Promise<BookingOrder> {
  if (!d.acceptedTerms) throw new OrderError("Accept the booking terms to continue.");
  const q = await getMyQuotation(userId, d.quotationId);
  if (!q) throw new OrderError("We could not find this quotation.");
  const blocked = bookingBlock(q);
  if (blocked) throw new OrderError(blocked);
  checkStart(d.startDate);
  if (d.method === "online" && !onlinePayment().available) throw new OrderError("Online payment is not available right now. Send a booking request instead.");
  const total = Math.round(Number(q.total));
  if (!Number.isSafeInteger(total) || total < 1) throw new OrderError("This quotation cannot be booked online. Contact the Loky team.");
  if (d.expectedTotal !== total) throw new OrderError("The price has changed. Check the new total, then book again.", "price_changed");
  const employee = d.employeeCode ? await findEmployee(d.employeeCode) : null;
  if (d.employeeCode && !employee) throw new OrderError("This employee code is not valid. Remove it or check it with the Loky team.");

  const existing = await standingOrderFor(q.id);
  if (existing) throw new OrderError(`You have already booked this quotation as ${existing.reference}. Open that order to continue.`, "already_booked", existing.id);

  try {
    return await sequelize.transaction(async (tx) => {
      let reference = await nextReference();
      while (await BookingOrder.findOne({ where: { reference }, transaction: tx })) reference = `${reference}-${randomInt(10, 99)}`;
      const order = await BookingOrder.create(
        {
          reference,
          userId,
          quotationId: q.id,
          activeKey: `q${q.id}`,
          method: d.method,
          startDate: d.startDate,
          endDate: endDateFor(d.startDate, q.months),
          contactName: d.name.trim(),
          contactPhone: d.phone,
          contactEmail: d.email?.toLowerCase() ?? null,
          employeeCode: employee?.code ?? null,
          employeeName: employee?.name ?? null,
          total,
          termsAcceptedAt: new Date(),
          cancelReason: null,
          paidAt: null,
          paidVia: null,
          paidReference: null,
        },
        { transaction: tx },
      );
      await logEvent(order.id, "created", d.method === "online" ? "Chose to pay online" : "Booking request", null, tx);
      await CustomerQuotation.update({ status: "accepted" }, { where: { id: q.id }, transaction: tx });
      return order;
    });
  } catch (e) {
    // two submissions at once: the unique activeKey lets only one through
    if (e instanceof UniqueConstraintError) {
      const first = await standingOrderFor(q.id);
      if (first) throw new OrderError(`You have already booked this quotation as ${first.reference}. Open that order to continue.`, "already_booked", first.id);
    }
    throw e;
  }
}

/* ---------- online payment ---------- */

/** Asks PhonePe about unfinished attempts and records what it says. Each change only happens once, however many requests race here. */
async function syncAttempts(order: BookingOrder): Promise<void> {
  for (const attempt of (order.attempts ?? []).filter((a) => a.state === "pending")) {
    const result = await checkoutStatus(attempt.merchantOrderId);
    if (result.state === "PENDING") continue;
    if (result.state === "MISSING" && Date.now() - attempt.createdAt.getTime() < MISSING_GRACE_MS) continue;

    if (result.state !== "COMPLETED") {
      const [failed] = await OrderPaymentAttempt.update({ state: "failed", openKey: null }, { where: { id: attempt.id, state: "pending" } });
      if (failed) await logEvent(order.id, "payment_failed", attempt.merchantOrderId);
      continue;
    }
    await sequelize.transaction(async (tx) => {
      const [claimed] = await OrderPaymentAttempt.update({ state: "completed", openKey: null, transactionId: result.transactionId || null }, { where: { id: attempt.id, state: "pending" }, transaction: tx });
      if (!claimed) return;
      const amountOk = result.amountPaise === Number(attempt.amountPaise);
      const [paid] = amountOk
        ? await BookingOrder.update(
            { paidAt: new Date(), paidVia: "phonepe", paidReference: result.transactionId || attempt.merchantOrderId, paidTest: attempt.test },
            { where: { id: order.id, paidAt: null, status: { [Op.ne]: "cancelled" } }, transaction: tx },
          )
        : [0];
      if (!paid) {
        await OrderPaymentAttempt.update({ state: "review" }, { where: { id: attempt.id }, transaction: tx });
        await logEvent(order.id, "payment_needs_review", `${attempt.merchantOrderId}: received ${result.amountPaise} paise, expected ${attempt.amountPaise}`, null, tx);
        console.error(`[orders] ${order.reference} has a payment that needs a person to check it.`);
        return;
      }
      // Payment alone never confirms a booking: only an approved order becomes confirmed.
      await BookingOrder.update({ status: "confirmed" }, { where: { id: order.id, status: "approved" }, transaction: tx });
      await logEvent(order.id, "paid", attempt.merchantOrderId, null, tx);
    });
  }
}

/** Best effort: a PhonePe outage must not stop anyone from seeing their order. */
async function refreshed(order: BookingOrder): Promise<BookingOrder> {
  if (!hasOpenPayment(factsOf(order))) return order;
  try {
    await syncAttempts(order);
    return (await load({ id: order.id })) ?? order;
  } catch (e) {
    console.error(`[orders] Could not check the payment for ${order.reference}:`, (e as Error).message);
    return order;
  }
}

/** Why the customer cannot pay this order online right now, or null when they can. */
export function paymentBlock(order: BookingOrder): string | null {
  if (order.status === "cancelled") return "This order was cancelled.";
  if (order.paidAt) return "This order is already paid.";
  if (needsReview(factsOf(order))) return "The Loky team needs to check an earlier payment. Please do not pay again.";
  const due = order.status === "approved" || (order.status === "requested" && order.method === "online");
  if (!due) return "You can pay once Loky approves this booking.";
  if (order.startDate < todayInIndia()) return "The start date of this booking has passed. Contact the Loky team before you pay.";
  return null;
}

export const canPayOnline = (order: BookingOrder) => onlinePayment().available && paymentBlock(order) === null;

/** Opens (or reopens) the PhonePe checkout for the customer's own order and returns its address. */
export async function startPayment(userId: number, orderId: number): Promise<string> {
  let order = await load({ id: orderId, userId });
  if (!order) throw new OrderError("We could not find this order.");
  const gateway = onlinePayment();
  if (!gateway.available) throw new OrderError("Online payment is not available right now. Contact the Loky team.");
  try {
    await syncAttempts(order);
    order = (await load({ id: orderId, userId }))!;
  } catch (e) {
    console.error(`[orders] Could not check earlier payments for ${order.reference}:`, (e as Error).message);
    throw new OrderError("We could not check your earlier payment with PhonePe. Please do not pay again yet. Try again in a few minutes.");
  }
  const blocked = paymentBlock(order);
  if (blocked) throw new OrderError(blocked);

  const waiting = "We are still waiting for PhonePe to update your earlier payment. Please do not pay again yet. Try again in a few minutes.";
  const open = (order.attempts ?? []).find((a) => a.state === "pending");
  if (open) {
    const expiresAt = open.createdAt.getTime() + CHECKOUT_SECONDS * 1000;
    if (open.checkoutUrl && expiresAt - REUSE_MARGIN_MS > Date.now()) return open.checkoutUrl;
    throw new OrderError(waiting);
  }

  // Saved before PhonePe is called, so a payment can never exist without a record here.
  let attempt: OrderPaymentAttempt;
  try {
    attempt = await OrderPaymentAttempt.create({
      orderId: order.id,
      merchantOrderId: `LKY-${randomUUID()}`,
      openKey: `o${order.id}`,
      amountPaise: Math.round(Number(order.total)) * 100,
      test: gateway.test,
      checkoutUrl: null,
      transactionId: null,
    });
  } catch (e) {
    if (e instanceof UniqueConstraintError) throw new OrderError(waiting); // another tab opened a checkout a moment ago
    throw e;
  }
  await logEvent(order.id, "payment_started", attempt.merchantOrderId);

  try {
    const url = await createCheckout({ merchantOrderId: attempt.merchantOrderId, amountPaise: Number(attempt.amountPaise), returnPath: `/orders/placed/${order.id}` });
    await attempt.update({ checkoutUrl: url });
    return url;
  } catch (e) {
    console.error(`[orders] Could not open checkout for ${order.reference}:`, (e as Error).message);
    if (e instanceof PhonePeError && e.rejected) {
      await attempt.update({ state: "failed", openKey: null });
      await logEvent(order.id, "payment_failed", attempt.merchantOrderId);
    }
    throw new OrderError("We could not open PhonePe. Your order is saved. Try again in a few minutes.");
  }
}

/** Called by the webhook. Throws when PhonePe cannot be reached, so the webhook is sent again. */
export async function syncByMerchantOrderId(merchantOrderId: string): Promise<boolean> {
  const attempt = await OrderPaymentAttempt.findOne({ where: { merchantOrderId } });
  if (!attempt) return false;
  const order = await load({ id: attempt.orderId });
  if (order) await syncAttempts(order);
  return true;
}

/* ---------- reading ---------- */

export async function getMyOrder(userId: number, orderId: number): Promise<BookingOrder | null> {
  const order = await load({ id: orderId, userId });
  return order ? refreshed(order) : null;
}

export async function listMyOrders(userId: number): Promise<BookingOrder[]> {
  const rows = await BookingOrder.findAll({ where: { userId }, include: ORDER_INCLUDE, order: [["createdAt", "DESC"], ...ORDER_SORT] });
  return Promise.all(rows.map(refreshed));
}

/** Every order for the admin desk, most recently changed first. */
export async function listOrders(): Promise<BookingOrder[]> {
  const rows = await BookingOrder.findAll({ include: [...ORDER_INCLUDE, { association: "user", attributes: ["id", "name", "phone", "email"] }], order: [["updatedAt", "DESC"], ...ORDER_SORT] });
  return Promise.all(rows.map(refreshed));
}

/** Other approved, confirmed or live orders on the same screen with overlapping dates. Screens rotate ads, so this is only a prompt to check. */
export function overlapsFor(order: BookingOrder, all: readonly BookingOrder[]): Map<number, string[]> {
  const out = new Map<number, string[]>();
  const mine = new Set((order.quotation?.items ?? []).map((i) => i.billboardId));
  for (const other of all) {
    if (other.id === order.id || !["approved", "confirmed", "live"].includes(other.status)) continue;
    if (!(other.startDate <= order.endDate && other.endDate >= order.startDate)) continue;
    for (const item of other.quotation?.items ?? []) {
      if (mine.has(item.billboardId)) out.set(item.billboardId, [...(out.get(item.billboardId) ?? []), other.reference]);
    }
  }
  return out;
}

/* ---------- the desk's changes ---------- */

export async function applyDeskAction(orderId: number, change: { action: DeskAction; note: string; by: string; expectedUpdatedAt: string | null }): Promise<void> {
  const { action, by } = change;
  const note = change.note.trim();
  let order = await load({ id: orderId });
  if (!order) throw new OrderError("Order not found.");

  const changesPayment = action === "record_payment" || action === "cancel";
  if (changesPayment && hasOpenPayment(factsOf(order))) {
    try {
      await syncAttempts(order);
      order = (await load({ id: orderId }))!;
    } catch {
      throw new OrderError("Could not check the open PhonePe payment. Try again before changing this order.");
    }
  }
  // Checked after PhonePe, so nobody cancels an order that was paid a moment ago without knowing.
  if (change.expectedUpdatedAt !== null && change.expectedUpdatedAt !== order.updatedAt.toISOString()) {
    throw new OrderError("This order changed after you opened it. Check the latest details, then try again.", "stale");
  }
  if (changesPayment && hasOpenPayment(factsOf(order))) throw new OrderError("The customer has an open PhonePe payment. Wait for it to finish or expire.");
  if (!allowedActions(factsOf(order)).includes(action)) {
    throw new OrderError(`Cannot ${action.replaceAll("_", " ")} an order that is ${order.status} and ${order.paidAt ? "paid" : "unpaid"}.`);
  }
  if (NOTE_REQUIRED.includes(action) && !note) throw new OrderError("Add a note: the payment reference, what you checked, or the reason for cancelling.");

  const current = order;
  await sequelize.transaction(async (tx) => {
    // every change is tied to the state it was decided on, so two staff acting at once cannot both win
    const same = { id: current.id, status: current.status, paidAt: current.paidAt ? { [Op.ne]: null } : null };
    let changed = 1;
    switch (action) {
      case "approve":
        [changed] = await BookingOrder.update({ status: current.paidAt ? "confirmed" : "approved" }, { where: same, transaction: tx });
        break;
      case "record_payment":
        [changed] = await BookingOrder.update(
          { paidAt: new Date(), paidVia: "offline", paidReference: note.slice(0, 120), paidTest: false, ...(current.status === "approved" ? { status: "confirmed" as const } : {}) },
          { where: same, transaction: tx },
        );
        break;
      case "resolve_review":
        await OrderPaymentAttempt.update({ state: "resolved" }, { where: { orderId: current.id, state: "review" }, transaction: tx });
        await BookingOrder.update({ updatedAt: new Date() }, { where: { id: current.id }, transaction: tx });
        break;
      case "go_live":
        [changed] = await BookingOrder.update({ status: "live" }, { where: same, transaction: tx });
        break;
      case "complete":
        [changed] = await BookingOrder.update({ status: "completed" }, { where: same, transaction: tx });
        break;
      case "cancel":
        [changed] = await BookingOrder.update({ status: "cancelled", cancelReason: note.slice(0, 300), activeKey: null }, { where: same, transaction: tx });
        // the quotation can be booked again while it is still valid
        if (changed) await CustomerQuotation.update({ status: "active" }, { where: { id: current.quotationId, status: "accepted" }, transaction: tx });
        break;
    }
    if (!changed) throw new OrderError("This order changed after you opened it. Check the latest details, then try again.", "stale");
    await logEvent(current.id, action, note, by, tx);
  });
}
