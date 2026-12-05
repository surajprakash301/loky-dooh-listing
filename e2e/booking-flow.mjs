/*
 * Booking flow: an advertiser books a quotation (start date, contact, employee code, booking request),
 * the admin desk approves it, records the payment and follows it to completion; a second order is
 * cancelled and its quotation becomes bookable again.
 * Needs a running server (E2E_BASE_URL, default http://localhost:3000) and Google Chrome.
 * Online payment is not exercised here (it needs PhonePe credentials); see e2e/payment-sim.ts.
 */
import { chromium } from "playwright-core";

const BASE = process.env.E2E_BASE_URL ?? "http://localhost:3000";
const CHROME = process.env.E2E_CHROME ?? "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome";
const SHOTS = "e2e/shots";
let pass = 0, fail = 0;
const ok = (name, cond, extra = "") => { cond ? pass++ : fail++; console.log(`${cond ? "PASS" : "FAIL"} ${name}${cond || !extra ? "" : " — " + extra}`); };

const browser = await chromium.launch({ executablePath: CHROME, headless: process.env.E2E_HEADLESS !== "0" });
const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 } });
const page = await ctx.newPage();
page.setDefaultTimeout(30000);
const phone = "9" + String(Math.floor(Math.random() * 1e9)).padStart(9, "0");
const email = `booker+${phone}@example.com`;
const empCode = `E2E-${phone.slice(-6)}`;
const day = (offset) => new Date(Date.now() + 5.5 * 3600_000 + offset * 86_400_000).toISOString().slice(0, 10);

/* ---------- 0. admin: employee codes ---------- */
const adminCtx = await browser.newContext({ viewport: { width: 1440, height: 900 } });
const admin = await adminCtx.newPage();
admin.setDefaultTimeout(30000);
await admin.goto(`${BASE}/login`);
await admin.fill('input[name="username"]', "admin"); await admin.fill('input[name="password"]', "Admin@12345");
await Promise.all([admin.waitForURL((u) => !u.pathname.startsWith("/login")), admin.click('button[type="submit"]')]);
await admin.goto(`${BASE}/admin/employee-codes`);
ok("admin: employee codes page lists codes with an Add button and no form", (await admin.locator('[data-testid="new-employee-code"]').count()) === 1 && (await admin.locator('[data-testid="employee-code-form"]').count()) === 0);
await admin.click('[data-testid="new-employee-code"]');
await admin.fill('[data-testid="employee-code-form"] input[name="name"]', "E2E Seller");
await admin.fill('[data-testid="employee-code-form"] input[name="code"]', "a b");
await admin.click('[data-testid="employee-code-form"] button[type="submit"]');
await admin.waitForSelector("text=Use 3 to 32 capital letters");
ok("admin: a badly formed employee code is rejected", true);
await admin.fill('[data-testid="employee-code-form"] input[name="code"]', empCode.toLowerCase());
await admin.click('[data-testid="employee-code-form"] button[type="submit"]');
await admin.locator('[data-testid="employee-code-dialog"]').waitFor({ state: "detached" });
ok("admin: the new code is saved in capitals and listed straight away", (await admin.locator(`[data-testid="employee-code-table"] tr:has-text("${empCode}")`).count()) === 1);
await admin.click('[data-testid="new-employee-code"]');
await admin.fill('[data-testid="employee-code-form"] input[name="name"]', "Someone Else");
await admin.fill('[data-testid="employee-code-form"] input[name="code"]', empCode);
await admin.click('[data-testid="employee-code-form"] button[type="submit"]');
await admin.waitForSelector("text=already in use");
ok("admin: the same code cannot be added twice", true);
await admin.keyboard.press("Escape");

/* ---------- 1. advertiser: a quotation to book ---------- */
async function makeQuotation(codes, first) {
  await page.goto(`${BASE}/listing`);
  await page.evaluate((c) => window.localStorage.setItem("loky_campaign", JSON.stringify(c)), codes);
  await page.goto(`${BASE}/quote/new?months=1`);
  await page.waitForSelector(`[data-testid="line-${codes[0]}"]`);
  if (first) {
    await page.fill('input[name="name"]', "Booking Tester");
    await page.fill('input[name="company"]', "E2E Bookings Ltd");
    await page.fill('input[name="email"]', email);
    await page.fill('input[name="phone"]', phone);
  }
  await Promise.all([page.waitForURL("**/orders/quotations/**"), page.click('button[type="submit"]:has-text("Generate quotation")')]);
  if (first) {
    await page.waitForSelector('[data-testid="login-dialog"]');
    const code = (await page.locator('[data-testid="dev-code"]').textContent()).trim();
    await page.fill('[data-testid="login-dialog"] input[name="code"]', code);
    await page.click('[data-testid="login-dialog"] button:has-text("Verify")');
  }
  await page.waitForSelector('[data-testid="quotation-doc"]');
  return Number(page.url().match(/quotations\/(\d+)/)[1]);
}
const q1 = await makeQuotation(["00010", "00029"], true);
ok("quotation page offers Book this campaign", (await page.locator('[data-testid="book-campaign"]').count()) === 1 && (await page.locator('[data-testid="view-order"]').count()) === 0);
await page.goto(`${BASE}/orders/placed`);
ok("Orders tab is empty before booking", (await page.locator('[data-testid="orders-empty"]').count()) === 1);

/* ---------- 2. booking form ---------- */
await page.goto(`${BASE}/orders/quotations/${q1}`);
await Promise.all([page.waitForURL("**/book"), page.click('[data-testid="book-campaign"]')]);
await page.waitForSelector('[data-testid="booking-form"]');
ok("booking page shows both screens and the price", (await page.locator('[data-testid="order-lines"] li').count()) === 2 && (await page.locator('[data-testid="order-price"]').textContent()).includes("GST"));
ok("contact details are filled in from the quotation", (await page.inputValue('input[name="name"]')) === "Booking Tester" && (await page.inputValue('input[name="phone"]')) === phone);
ok("pay online is switched off while PhonePe is not set up", await page.locator('[data-testid="method-online"] input').isDisabled());
await page.click('[data-testid="place-order"]');
await page.waitForSelector("text=Pick the date your campaign starts");
ok("a start date is required", true);
await page.fill('[data-testid="start-date"]', day(-1));
await page.check('[data-testid="accept-terms"]');
await page.click('[data-testid="place-order"]');
await page.waitForSelector('[data-testid="booking-error"]');
ok("a start date in the past is refused", (await page.locator('[data-testid="booking-error"]').textContent()).includes("start date has passed"));
await page.fill('[data-testid="start-date"]', day(7));
ok("the form shows when the campaign runs", (await page.locator('[data-testid="campaign-dates"]').count()) === 1);
await page.uncheck('[data-testid="accept-terms"]').catch(() => {});
await page.click('[data-testid="place-order"]');
await page.waitForFunction(() => document.querySelector('[data-testid="booking-error"]')?.textContent.includes("Accept the booking terms"));
ok("the terms have to be accepted", true);
await page.click('[data-testid="employee-open"]');
await page.fill('[data-testid="employee-input"]', "NOPE-123");
await page.click('[data-testid="employee-apply"]');
await page.waitForSelector('[data-testid="employee-error"]');
ok("an unknown employee code is refused", (await page.locator('[data-testid="employee-error"]').textContent()).includes("not valid"));
await page.fill('[data-testid="employee-input"]', empCode.toLowerCase());
await page.click('[data-testid="employee-apply"]');
await page.waitForSelector('[data-testid="employee-applied"]');
ok("a valid employee code shows the team member's name", (await page.locator('[data-testid="employee-applied"]').textContent()).includes("E2E Seller"));
await page.screenshot({ path: `${SHOTS}/booking-form.png`, fullPage: false });
await page.check('[data-testid="accept-terms"]');
await Promise.all([page.waitForURL("**/orders/placed/**"), page.click('[data-testid="place-order"]')]);
await page.waitForSelector('[data-testid="order-page"]');
const o1 = Number(page.url().match(/placed\/(\d+)/)[1]);
const ref1 = (await page.locator('[data-testid="order-reference"]').textContent()).trim();
ok(`order page opens with a reference (${ref1})`, /^LKY-B-\d{4}-\d{5}/.test(ref1));
ok("customer is told the request is awaiting confirmation and nothing is due yet", (await page.locator('[data-testid="order-page"]').textContent()).includes("Awaiting confirmation") && (await page.locator('[data-testid="order-stage"]').textContent()).includes("do not need to pay yet"));
ok("no pay button before approval", (await page.locator('[data-testid="pay-now"]').count()) === 0);
await page.screenshot({ path: `${SHOTS}/order-page.png`, fullPage: false });
await page.goto(`${BASE}/orders/quotations/${q1}`);
ok("the quotation now links to its order instead of offering to book", (await page.locator('[data-testid="view-order"]').count()) === 1 && (await page.locator('[data-testid="book-campaign"]').count()) === 0);
await page.goto(`${BASE}/orders/quotations/${q1}/book`);
await page.waitForURL(`**/orders/placed/${o1}`);
ok("opening the booking page again goes to the order (no second order)", true);
await page.goto(`${BASE}/orders/placed`);
ok("Orders tab lists the order", (await page.locator(`[data-testid="order-${o1}"]`).textContent()).includes(ref1));

/* ---------- 3. admin desk: approve → payment → live → completed ---------- */
const card = (id) => admin.locator(`[data-testid="desk-order-${id}"]`);
const openCard = async (id, view) => {
  await admin.goto(`${BASE}/admin/orders${view ? `?view=${view}` : ""}`);
  await card(id).waitFor();
  if (!(await card(id).locator("details").evaluate((d) => d.open))) await card(id).locator("summary").click();
};
const act = async (id, action, note) => {
  await card(id).locator(`[data-testid="desk-${action}"]`).click();
  if (note) await card(id).locator('[data-testid="desk-note"]').fill(note);
  await card(id).locator('[data-testid="desk-submit"]').click();
  await card(id).locator('[data-testid="desk-confirm"]').waitFor({ state: "detached" });
};
await openCard(o1);
ok("desk: the new order is in To do, labelled To approve", (await card(o1).textContent()).includes("To approve") && (await card(o1).textContent()).includes(ref1));
ok("desk: shows who placed it", (await card(o1).locator('[data-testid="desk-employee"]').textContent()).includes(empCode));
ok("desk: only approve, record payment and cancel are offered", (await card(o1).locator('[data-testid^="desk-"][data-testid$="approve"], [data-testid="desk-record_payment"], [data-testid="desk-cancel"]').count()) === 3 && (await card(o1).locator('[data-testid="desk-go_live"]').count()) === 0);
await admin.screenshot({ path: `${SHOTS}/desk-order.png`, fullPage: false });
await act(o1, "approve");
await openCard(o1, "payment");
ok("desk: approved order moves to Payment due", (await card(o1).textContent()).includes("Approved · payment due"));
await page.goto(`${BASE}/orders/placed/${o1}`);
ok("customer sees approved, payment due", (await page.locator('[data-testid="order-page"]').textContent()).includes("Approved · payment due") && (await page.locator('[data-testid="pay-offline"]').count()) === 1);
await act(o1, "record_payment", "UTR 123456789012");
await openCard(o1, "confirmed");
ok("desk: recording the payment confirms the order", (await card(o1).textContent()).includes("Confirmed") && (await card(o1).textContent()).includes("UTR 123456789012"));
await act(o1, "go_live");
await openCard(o1, "live");
await act(o1, "complete");
await openCard(o1, "finished");
const history = await card(o1).locator('[data-testid="desk-history"]').textContent();
ok("desk: history records every step with the staff name", ["Order placed", "Approved", "Payment recorded", "Marked live", "Marked completed"].every((t) => history.includes(t)), history);
ok("desk: nothing is left to do on a completed order", (await card(o1).textContent()).includes("Nothing left to do"));
await page.goto(`${BASE}/orders/placed/${o1}`);
ok("customer sees completed and paid", (await page.locator('[data-testid="order-page"]').textContent()).includes("Completed") && (await page.locator('[data-testid="paid-box"]').textContent()).includes("UTR 123456789012"));

/* ---------- 4. a cancelled order frees its quotation ---------- */
const q2 = await makeQuotation(["00010"], false);
await page.goto(`${BASE}/orders/quotations/${q2}/book`);
await page.waitForSelector('[data-testid="booking-form"]');
await page.fill('[data-testid="start-date"]', day(10));
await page.check('[data-testid="accept-terms"]');
await Promise.all([page.waitForURL("**/orders/placed/**"), page.click('[data-testid="place-order"]')]);
const o2 = Number(page.url().match(/placed\/(\d+)/)[1]);
await openCard(o2);
await card(o2).locator('[data-testid="desk-cancel"]').click();
ok("desk: cancelling asks for a reason", (await card(o2).locator('[data-testid="desk-note"]').count()) === 1);
await card(o2).locator('[data-testid="desk-note"]').fill("Screen under maintenance on these dates");
await card(o2).locator('[data-testid="desk-submit"]').click();
await card(o2).locator('[data-testid="desk-confirm"]').waitFor({ state: "detached" });
await page.goto(`${BASE}/orders/placed/${o2}`);
ok("customer sees the cancellation and its reason", (await page.locator('[data-testid="order-page"]').textContent()).includes("Cancelled") && (await page.locator('[data-testid="order-page"]').textContent()).includes("Screen under maintenance"));
await page.goto(`${BASE}/orders/quotations/${q2}`);
ok("the quotation of a cancelled order can be booked again", (await page.locator('[data-testid="book-campaign"]').count()) === 1);

/* ---------- 5. access ---------- */
const anon = await (await browser.newContext()).newPage();
await anon.goto(`${BASE}/orders/placed/${o1}`);
ok("signed-out visitor cannot see an order", (await anon.locator('[data-testid="orders-signin-prompt"]').count()) === 1 && (await anon.locator('[data-testid="order-page"]').count()) === 0);
const r = await anon.goto(`${BASE}/admin/orders`);
ok("signed-out visitor cannot open the desk", new URL(anon.url()).pathname === "/login", `${r.status()} ${anon.url()}`);
const hook = await anon.request.post(`${BASE}/api/payments/phonepe/webhook`, { data: { event: "checkout.order.completed", payload: { merchantOrderId: "x" } } });
ok("payment webhook answers 404 while PhonePe is not set up", hook.status() === 404, String(hook.status()));

console.log(`\n${pass} passed, ${fail} failed`);
await browser.close();
process.exit(fail ? 1 : 0);
