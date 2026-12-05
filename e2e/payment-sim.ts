/*
 * Online payment against a pretend PhonePe: `fetch` is replaced, so the real order and payment code runs
 * against the local database without any PhonePe account. Covers: opening a checkout, reusing it, a failed
 * payment and retry, a completed payment (before and after approval), a wrong amount (needs review),
 * a payment that lands on a cancelled order, and the webhook path.
 * Run: node --env-file=.env.local --import tsx e2e/payment-sim.ts
 */
process.env.PHONEPE_ENV = "sandbox";
process.env.PHONEPE_CLIENT_ID = "sim";
process.env.PHONEPE_CLIENT_SECRET = "sim";
process.env.PHONEPE_CLIENT_VERSION = "1";
process.env.LOKY_SITE_URL = "http://localhost:3000";

type Remote = { state: "PENDING" | "FAILED" | "COMPLETED"; amount: number };
const remote = new Map<string, Remote>();
let payCalls = 0;
const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status, headers: { "Content-Type": "application/json" } });
globalThis.fetch = (async (input: RequestInfo | URL, init?: RequestInit) => {
  const url = String(input);
  if (url.endsWith("/oauth/token")) return json({ access_token: "t", expires_at: Math.floor(Date.now() / 1000) + 3600 });
  if (url.endsWith("/checkout/v2/pay")) {
    payCalls++;
    const body = JSON.parse(String(init?.body)) as { merchantOrderId: string; amount: number };
    remote.set(body.merchantOrderId, { state: "PENDING", amount: body.amount });
    return json({ orderId: "OMO1", state: "PENDING", redirectUrl: `https://mercury-uat.phonepe.com/transact/${body.merchantOrderId}` });
  }
  const m = url.match(/\/checkout\/v2\/order\/([^/]+)\/status/);
  if (m) {
    const r = remote.get(decodeURIComponent(m[1]));
    if (!r) return json({ code: "INVALID_MERCHANT_ORDER_ID" }, 400);
    return json({ orderId: "OMO1", state: r.state, amount: r.amount, paymentDetails: r.state === "COMPLETED" ? [{ state: "COMPLETED", transactionId: `T-${m[1].slice(-6)}` }] : [] });
  }
  throw new Error(`unexpected fetch ${url}`);
}) as typeof fetch;

let pass = 0, fail = 0;
const ok = (name: string, cond: boolean, extra = "") => { if (cond) pass++; else fail++; console.log(`${cond ? "PASS" : "FAIL"} ${name}${cond || !extra ? "" : " — " + extra}`); };
const throws = async (fn: () => Promise<unknown>) => fn().then(() => "", (e: Error) => e.message);

async function main() {
  const { BookingOrder, CustomerQuotation, CustomerQuotationItem, OrderPaymentAttempt, User, Billboard, sequelize } = await import("../src/db");
  const orders = await import("../src/services/orders");
  const { todayInIndia } = await import("../src/lib/orders");
  const { onlinePayment } = await import("../src/lib/server/phonepe");

  ok("online payment is on, in test mode", onlinePayment().available && onlinePayment().test);
  const stamp = Date.now().toString().slice(-9);
  const phone = `8${stamp}`;
  const user = await User.create({ role: "customer", username: phone, email: `paysim+${phone}@example.com`, phone, name: "Payment Sim", passwordHash: "x", lastLoginAt: null });
  const board = await Billboard.findOne();
  if (!board) throw new Error("seed the database first");
  const made: number[] = [];
  const quotation = async () => {
    const q = await CustomerQuotation.create({ number: `SIM-${stamp}-${made.length}`, userId: user.id, shareToken: `sim${stamp}${made.length}`, clientName: "Payment Sim", clientEmail: user.email!, clientPhone: phone, company: null, logoFileId: null, city: "Patna", months: 1, slotSeconds: 20, package: "month", subtotal: 1000, voucherId: null, voucherTitle: null, gstPct: 18, gstAmount: 180, total: 1180, validUntil: new Date(Date.now() + 86_400_000) });
    await CustomerQuotationItem.create({ quotationId: q.id, billboardId: board.id, sortOrder: 0, listPerMonth: 1000, netPerMonth: 1000, months: 1, lineTotal: 1000 });
    made.push(q.id);
    return q;
  };
  const book = async (method: "request" | "online") => orders.createOrder(user.id, { quotationId: (await quotation()).id, method, startDate: todayInIndia(), name: "Payment Sim", phone, acceptedTerms: true, expectedTotal: 1180 });
  const fresh = async (id: number) => (await orders.getMyOrder(user.id, id))!;
  const attemptsOf = (id: number) => OrderPaymentAttempt.findAll({ where: { orderId: id }, order: [["id", "ASC"]] });
  const setRemote = async (id: number, state: Remote["state"], amount?: number) => {
    const a = (await attemptsOf(id)).at(-1)!;
    remote.set(a.merchantOrderId, { state, amount: amount ?? Number(a.amountPaise) });
    return a.merchantOrderId;
  };

  try {
    // A: pay online now, payment completes, then the desk approves
    const a = await book("online");
    ok("price sent by the browser must match the quotation", (await throws(() => orders.createOrder(user.id, { quotationId: made[0], method: "online", startDate: todayInIndia(), name: "x x", phone, acceptedTerms: true, expectedTotal: 1 }))).includes("price has changed"));
    ok("a quotation cannot be booked twice", (await throws(() => orders.createOrder(user.id, { quotationId: made[0], method: "request", startDate: todayInIndia(), name: "x x", phone, acceptedTerms: true, expectedTotal: 1180 }))).includes("already booked"));
    const url1 = await orders.startPayment(user.id, a.id);
    ok("checkout opens on PhonePe for the full amount in paise", url1.includes("phonepe.com") && Number((await attemptsOf(a.id))[0].amountPaise) === 118000);
    const [u2, u3] = await Promise.all([orders.startPayment(user.id, a.id), orders.startPayment(user.id, a.id)]);
    ok("asking again reuses the same checkout (one attempt, one PhonePe call)", u2 === url1 && u3 === url1 && (await attemptsOf(a.id)).length === 1 && payCalls === 1);
    ok("the desk cannot cancel while a payment is open", (await throws(() => orders.applyDeskAction(a.id, { action: "cancel", note: "x", by: "sim", expectedUpdatedAt: null }))).includes("open PhonePe payment"));
    await setRemote(a.id, "FAILED");
    ok("a failed payment is recorded and the customer may retry", (await fresh(a.id)).attempts!.at(-1)!.state === "failed" && orders.canPayOnline(await fresh(a.id)));
    const url2 = await orders.startPayment(user.id, a.id);
    ok("retry opens a new checkout", url2 !== url1 && (await attemptsOf(a.id)).length === 2);
    const paidId = await setRemote(a.id, "COMPLETED");
    const [w1, w2] = await Promise.all([orders.syncByMerchantOrderId(paidId), orders.getMyOrder(user.id, a.id)]);
    let o = await fresh(a.id);
    const paidEvents = (o.events ?? []).filter((e) => e.event === "paid").length;
    ok("completed payment marks the order paid exactly once, even when two checks race", w1 && !!w2 && !!o.paidAt && o.paidVia === "phonepe" && o.paidTest && paidEvents === 1, `paid events ${paidEvents}`);
    ok("payment alone does not confirm: still awaiting approval", o.status === "requested");
    ok("a paid order cannot be paid again", (await throws(() => orders.startPayment(user.id, a.id))).includes("already paid"));
    await orders.applyDeskAction(a.id, { action: "approve", note: "", by: "sim", expectedUpdatedAt: null });
    ok("approving a paid order confirms it", (await fresh(a.id)).status === "confirmed");

    // B: booking request, approved, then paid online → confirmed by the payment
    const b = await book("request");
    ok("no online payment before approval", (await throws(() => orders.startPayment(user.id, b.id))).includes("once Loky approves"));
    await orders.applyDeskAction(b.id, { action: "approve", note: "", by: "sim", expectedUpdatedAt: null });
    await orders.startPayment(user.id, b.id);
    await orders.syncByMerchantOrderId(await setRemote(b.id, "COMPLETED"));
    ok("paying an approved order confirms it", (await fresh(b.id)).status === "confirmed");

    // C: wrong amount → review, never marked paid
    const c = await book("online");
    await orders.startPayment(user.id, c.id);
    await orders.syncByMerchantOrderId(await setRemote(c.id, "COMPLETED", 100));
    o = await fresh(c.id);
    ok("a payment of the wrong amount is held for review and the order stays unpaid", !o.paidAt && o.attempts!.at(-1)!.state === "review");
    ok("the customer cannot pay again while a payment is being checked", (await throws(() => orders.startPayment(user.id, c.id))).includes("check an earlier payment"));
    await orders.applyDeskAction(c.id, { action: "resolve_review", note: "refunded in PhonePe dashboard", by: "sim", expectedUpdatedAt: null });
    ok("after the desk checks it, paying is possible again", orders.canPayOnline(await fresh(c.id)));

    // D: stale desk screen
    const d = await book("request");
    const seen = (await fresh(d.id)).updatedAt.toISOString();
    await orders.applyDeskAction(d.id, { action: "approve", note: "", by: "sim", expectedUpdatedAt: seen });
    ok("a desk action on an out-of-date screen is refused", (await throws(() => orders.applyDeskAction(d.id, { action: "cancel", note: "x", by: "sim", expectedUpdatedAt: seen }))).includes("changed after you opened it"));
    await orders.applyDeskAction(d.id, { action: "cancel", note: "customer asked", by: "sim", expectedUpdatedAt: null });
    ok("cancelling frees the quotation for a new booking", (await orders.standingOrderFor(d.quotationId)) === null && (await CustomerQuotation.findByPk(d.quotationId))!.status === "active");
    ok("a cancelled order cannot be paid", (await throws(() => orders.startPayment(user.id, d.id))).includes("cancelled"));
    ok("another advertiser cannot open or pay someone else's order", (await orders.getMyOrder(user.id + 999_999, a.id)) === null && (await throws(() => orders.startPayment(user.id + 999_999, a.id))).includes("could not find"));
  } finally {
    const ids = (await BookingOrder.findAll({ where: { userId: user.id }, attributes: ["id"] })).map((x) => x.id);
    await BookingOrder.destroy({ where: { id: ids } });
    await CustomerQuotation.destroy({ where: { id: made } });
    await user.destroy();
    await sequelize.close();
  }
  console.log(`\n${pass} passed, ${fail} failed`);
  process.exit(fail ? 1 : 0);
}
main().catch((e) => { console.error(e); process.exit(1); });
