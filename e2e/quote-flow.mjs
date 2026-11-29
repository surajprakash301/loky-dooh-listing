/*
 * Marketplace quotation flow: map view (pins, zoom filtering, popup) → add billboards to a campaign
 * from the map and the list → quotation builder → new advertiser login via mobile OTP → quotation
 * document → "My quotations" / "Orders" → sign out and back in with the OTP login.
 * Needs a running server (E2E_BASE_URL, default http://localhost:3000) and Google Chrome.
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
const email = `tester+${phone}@example.com`;

/* ---------- 0. admin: a voucher needs a title, a discount and one advertiser ---------- */
const vTitle = `E2E Offer ${phone.slice(-5)}`;
// the admin works in a separate browser context, so the advertiser stays signed in on `page`
const adminCtx = await browser.newContext({ viewport: { width: 1440, height: 900 }, permissions: ["clipboard-read", "clipboard-write"] });
const admin = await adminCtx.newPage();
admin.setDefaultTimeout(30000);
await admin.goto(`${BASE}/login`);
await admin.fill('input[name="username"]', "admin"); await admin.fill('input[name="password"]', "Admin@12345");
await Promise.all([admin.waitForURL((u) => !u.pathname.startsWith("/login")), admin.click('button[type="submit"]')]);
await admin.goto(`${BASE}/admin/vouchers`);
ok("admin: the voucher list is the page, with a Create voucher button and no form until it is pressed", (await admin.locator('[data-testid="new-voucher"]').count()) === 1 && (await admin.locator('[data-testid="voucher-form"]').count()) === 0);
await admin.click('[data-testid="new-voucher"]');
await admin.waitForSelector('[data-testid="voucher-dialog"] [data-testid="advertiser-picker"]');
await admin.click('[data-testid="voucher-form"] button[type="submit"]');
await admin.waitForSelector("text=Title is required");
ok("admin: a voucher without a title or an advertiser is rejected", (await admin.locator("text=Choose the advertiser this voucher is for").count()) === 1);
await admin.keyboard.press("Escape");
await admin.locator('[data-testid="voucher-dialog"]').waitFor({ state: "detached" });
ok("admin: Escape closes the dialog", true);
/** Creates a voucher for the advertiser found by `search` (or the first advertiser not matching `notPhone`) and returns its code. */
async function createVoucher(title, { search = "", notPhone = null } = {}) {
  await admin.goto(`${BASE}/admin/vouchers`);
  await admin.click('[data-testid="new-voucher"]');
  await admin.waitForSelector('[data-testid="advertiser-search"]');
  await admin.waitForSelector('[data-testid^="advertiser-"][role="option"]');
  if (search) {
    await admin.fill('[data-testid="advertiser-search"]', search);
    await admin.waitForFunction((q) => { const o = [...document.querySelectorAll('[role="option"]')]; return o.length > 0 && o.every((el) => el.textContent.includes(q)); }, search);
  }
  const option = notPhone ? admin.locator('[role="option"]').filter({ hasNotText: notPhone }).first() : admin.locator('[role="option"]').first();
  const who = (await option.textContent()).trim();
  await option.click();
  await admin.waitForSelector('[data-testid="advertiser-chosen"]');
  await admin.fill('input[name="title"]', title); await admin.fill('input[name="subtitle"]', "Automated test voucher"); await admin.fill('input[name="discountPct"]', "10");
  await admin.click('[data-testid="voucher-form"] button[type="submit"]');
  await admin.waitForSelector('[data-testid="voucher-created"] [data-testid="voucher-code"]');
  const code = (await admin.locator('[data-testid="voucher-created"] [data-testid="voucher-code"]').textContent()).trim();
  // the list behind the dialog already has the new voucher, before any reload
  const listed = (await admin.locator(`[data-testid="voucher-table"] tr:has-text("${code}")`).count()) === 1;
  await admin.click('[data-testid="voucher-done"]');
  await admin.locator('[data-testid="voucher-dialog"]').waitFor({ state: "detached" });
  return { code, who, listed };
}
await ctx.clearCookies();

/* ---------- 1. map view ---------- */
await page.goto(`${BASE}/listing?view=map`);
await page.waitForSelector(".leaflet-container .leaflet-tile-loaded", { timeout: 45000 });
await page.waitForSelector(".loky-pin, .loky-cluster");
const panelCount = async () => Number((await page.locator('[data-testid="map-panel"] p').first().textContent()).match(/\d+/)[0]);
const all = await panelCount();
const chip = Number((await page.locator("text=/\\d+ sites? · \\d+ screens/").first().textContent()).match(/(\d+) sites?/)[1]);
ok(`map lists every located site in view (${all} of ${chip})`, all === chip && all > 0, `${all} vs ${chip}`);
ok("map shows pins or clusters", (await page.locator(".loky-pin, .loky-cluster").count()) > 0);
await page.screenshot({ path: `${SHOTS}/map-overview.png` });

// zooming in filters the panel to what is on screen
await page.click('[data-testid="site-00018"]');
await page.waitForTimeout(1500);
const zoomed = await panelCount();
ok(`zoomed-in map filters the side panel (${zoomed} of ${all})`, zoomed < all, String(zoomed));
ok("clicked site opens the popup card", await page.locator('[data-testid="site-popup"]').isVisible());
await page.screenshot({ path: `${SHOTS}/map-zoomed.png` });

// add from the popup and from the panel
await page.locator('[data-testid="site-popup"] [data-testid="add-00018"]').click();
await page.locator('[data-testid="site-00027"] [data-testid="add-00027"]').click();
ok("campaign pill shows 2 and leads to the campaign summary", (await page.locator('[data-testid="campaign-count"]').textContent()).includes("2") && (await page.locator('[data-testid="campaign-count"]').getAttribute("href")) === "/create-campaign/review");
ok("campaign bar appears", await page.locator('[data-testid="campaign-bar"]').isVisible());

// "Show all" brings everything back
await page.click("text=Show all sites");
await page.waitForTimeout(1200);
ok("show all restores the full list", (await panelCount()) === all);

// clicking a pin on the map selects it
// with many sites everything may be clustered at the fitted zoom: open a cluster first
for (let i = 0; i < 5 && (await page.locator(".loky-pin").count()) === 0; i++) { await page.locator(".loky-cluster").first().click({ force: true }); await page.waitForTimeout(1500); }
await page.locator(".loky-pin").first().click({ force: true });
await page.waitForTimeout(400);
ok("pin click opens a popup", await page.locator('[data-testid="site-popup"]').isVisible());

/* ---------- 2. list view adds too ---------- */
await page.goto(`${BASE}/listing`);
await page.locator('[data-testid="add-00010"]').first().click();
await page.waitForTimeout(300);
ok("list view: selection persists and grows to 3", (await page.locator('[data-testid="campaign-bar"]').textContent()).includes("3"));

/* ---------- 3. quotation builder ---------- */
// filter bar on the listing: shared with the map, filters live in the address bar
ok("listing has the shared filter bar and no category row", (await page.locator('[data-testid="screen-filter-bar"]').count()) === 1 && (await page.locator("text=Popular localities").count()) === 0);
const cardsAll = await page.locator('[data-testid^="add-"]').count();
await page.click('[data-testid="filter-area"] button');
await page.locator('[data-testid="filter-area"] [role="menuitemcheckbox"]').first().click();
await page.keyboard.press("Escape");
await page.waitForFunction(() => new URLSearchParams(location.search).has("area"));
const cardsArea = await page.locator('[data-testid^="add-"]').count();
ok(`area filter narrows the list and is written to the URL (${cardsArea} of ${cardsAll})`, cardsArea > 0 && cardsArea < cardsAll, page.url());
await page.reload();
await page.waitForSelector('[data-testid="screen-filter-bar"]');
ok("filter survives a refresh", (await page.locator('[data-testid^="add-"]').count()) === cardsArea);
await page.click('[data-testid="view-grid"]');
await page.waitForSelector('[data-testid="listing-grid"]');
ok("grid switches in place and keeps the filter", new URL(page.url()).searchParams.get("view") === "grid" && new URL(page.url()).searchParams.has("area") && (await page.locator('[data-testid="side-map"]').count()) === 0);
await page.click('[data-testid="view-map"]');
await page.waitForSelector('[data-testid="map-explorer"]');
ok("map opens in place with the same filter", new URL(page.url()).searchParams.has("area"));
await page.click('[data-testid="clear-filters"]');
await page.waitForFunction(() => !new URLSearchParams(location.search).has("area"));
await page.goto(`${BASE}/listing?locality=${encodeURIComponent("Boring Road")}`);
await page.waitForSelector('[data-testid="screen-filter-bar"]');
ok("old ?locality= links still select that area", (await page.locator('[data-testid="filter-area"]').textContent()).includes("Boring Road") || (await page.locator('[data-testid="no-results"]').count()) === 1);
await page.goto(`${BASE}/listing`);

/* ---------- 2b. campaign summary ---------- */
await page.waitForSelector('[data-testid="review-campaign"]');
ok("draft bar says Review & continue", (await page.locator('[data-testid="review-campaign"]').textContent()).includes("Review"));
await page.click('[data-testid="review-campaign"]');
await page.waitForURL("**/create-campaign/review");
await page.waitForSelector('[data-testid="campaign-summary"]');
ok("summary lists all 3 screens", (await page.locator('[data-testid^="summary-item-"]').count()) === 3);
ok("summary shows the progress steps", (await page.locator('[data-testid="campaign-steps"]').textContent()).includes("Campaign summary"));
const est = async () => (await page.locator('[data-testid="campaign-summary"] aside').first().textContent()).match(/Estimated total[^₹]*₹\s?([\d,]+)/)[1];
const est1 = await est();
await page.click('[data-testid="estimate-3"]');
await page.waitForFunction((t) => !document.querySelector('[data-testid="campaign-summary"] aside')?.textContent.includes(t), est1);
ok(`3-month estimate differs from 1 month (${est1} → ${await est()})`, (await est()) !== est1);
// untick one: the total drops and the note says it will be left out
const est3 = await est();
await page.locator('[data-testid="summary-item-00010"] input[type="checkbox"]').uncheck();
ok("unticking a screen lowers the estimate", (await est()) !== est3 && (await page.locator("text=unticked screen").count()) === 1);
await page.locator('[data-testid="summary-item-00010"] input[type="checkbox"]').check();
await page.click('[data-testid="summary-continue"]');
await page.waitForURL("**/quote/new?months=3");
await page.waitForSelector('[data-testid="line-00018"]');
ok("quotation form opens on the duration chosen in the summary", (await page.locator('[data-testid="months-3"]').getAttribute("class")).includes("bg-green"));
await page.click('[data-testid="months-1"]');
await page.waitForTimeout(600);
await page.waitForSelector('[data-testid="line-00018"]');
ok("builder prices all 3 billboards", (await page.locator('tr[data-testid^="line-"]').count()) === 3);
const total1 = await page.locator('[data-testid="grand-total"]').textContent();
await page.click('[data-testid="months-3"]');
await page.waitForFunction((t) => document.querySelector('[data-testid="grand-total"]')?.textContent !== t, total1);
const total3 = await page.locator('[data-testid="grand-total"]').textContent();
ok(`3 months costs more than 1 month (${total1.trim()} → ${total3.trim()})`, total3 !== total1);
await page.click('[data-testid="months-1"]');
await page.waitForFunction((t) => document.querySelector('[data-testid="grand-total"]')?.textContent === t, total1);
// voucher codes are personal: without a sign-in the form asks for one instead of applying anything
const num = (t) => Number(t.replace(/[^0-9]/g, ""));
const applyCode = async (c) => {
  await page.fill('[data-testid="voucher-code-input"]', c);
  await page.click('[data-testid="voucher-apply"]');
  await page.waitForSelector('[data-testid="voucher-error"], [data-testid="voucher-applied"]');
};
ok("builder asks for a voucher code instead of listing vouchers", (await page.locator('[data-testid="voucher-code-input"]').count()) === 1 && (await page.locator('[data-testid^="voucher-"][aria-pressed]').count()) === 0);
await applyCode("LOKY-ABC234");
ok("signed-out visitor is asked to sign in before using a code", (await page.locator('[data-testid="voucher-error"]').textContent()).includes("Sign in with your mobile number") && (await page.locator('[data-testid="discount-row"]').count()) === 0);
await page.fill('[data-testid="voucher-code-input"]', "");
await page.screenshot({ path: `${SHOTS}/quote-builder.png`, fullPage: true });

// validation keeps values
await page.fill('input[name="name"]', "Abhinav Verma");
await page.fill('input[name="company"]', "Eyverse OOH Agency");
await page.setInputFiles('[data-testid="quote-builder"] input[type="file"]', decodeURIComponent(new URL("./fixtures/logo.png", import.meta.url).pathname));
ok("brand logo preview appears in the form", (await page.locator('[data-testid="logo-preview"]').count()) === 1);
await page.fill('input[name="email"]', email);
await page.fill('input[name="phone"]', "12345");
await page.click('button[type="submit"]:has-text("Generate quotation")');
await page.waitForSelector("text=Enter a 10-digit mobile number");
ok("invalid mobile number is rejected and the name is kept", (await page.inputValue('input[name="name"]')) === "Abhinav Verma");
await page.fill('input[name="phone"]', phone);
await Promise.all([page.waitForURL("**/orders/quotations/**"), page.click('button[type="submit"]:has-text("Generate quotation")')]);

/* ---------- 4. OTP sign-in popup on the marketplace (no separate page) ---------- */
ok("new advertiser lands on the Orders section with the sign-in popup", page.url().includes("login=1"), page.url());
await page.waitForSelector('[data-testid="login-dialog"]');
ok("sign-in prompt shown under the normal header", (await page.locator('[data-testid="orders-signin-prompt"]').count()) === 1 && (await page.locator("header").count()) === 1);
const code = (await page.locator('[data-testid="dev-code"]').textContent()).trim();
ok("popup opens on the code step with the demo code (6 digits)", /^\d{6}$/.test(code), code);
await page.fill('[data-testid="login-dialog"] input[name="code"]', "000000");
await page.click('[data-testid="login-dialog"] button:has-text("Verify")');
await page.waitForSelector("text=That code is not right");
ok("wrong code is rejected", true);
await page.fill('[data-testid="login-dialog"] input[name="code"]', code);
await page.click('[data-testid="login-dialog"] button:has-text("Verify")');
await page.waitForSelector('[data-testid="quotation-doc"]');
ok("correct code signs in and reveals the quotation in place", /\/orders\/quotations\/\d+/.test(page.url()) && (await page.locator('[data-testid="login-dialog"]').count()) === 0, page.url());
ok("header now shows Orders", (await page.locator('[data-testid="orders-link"]').count()) === 1);
ok("created notice shown", await page.locator('[data-testid="created-notice"]').isVisible());
const pages = await page.locator(".q-page").count();
ok(`quotation document has cover, rates, summary, divider, 3 locations and thank-you (${pages})`, pages === 8, String(pages));
const docText = await page.locator('[data-testid="quotation-doc"]').textContent();
const logoLoaded = await page.locator('[data-testid="quote-logo"] img').evaluate((i) => (i.complete && i.naturalWidth > 0) || new Promise((res) => { i.onload = () => res(true); i.onerror = () => res(false); setTimeout(() => res(false), 15000); })).catch(() => false);
const logoInfo = logoLoaded === true ? "" : await page.evaluate(async () => { const i = document.querySelector('[data-testid="quote-logo"] img'); if (!i) return "no logo element on the cover"; const r = await fetch(i.src).catch((e) => ({ status: String(e) })); return `src=${i.getAttribute("src")} complete=${i.complete} naturalWidth=${i.naturalWidth} fetch=${r.status} type=${r.headers?.get("content-type")}`; });
ok("cover shows the brand logo beside the company name", logoLoaded === true, logoInfo);
ok("a quotation without a voucher shows no discount", (await page.locator('[data-testid="doc-discount"]').count()) === 0);
ok("document names the client company", docText.includes("Eyverse OOH Agency"));
ok("document carries GST line and grand total", docText.includes("18% GST") && docText.includes("GRAND TOTAL"));
ok("header shows the advertiser's name", (await page.locator("header").textContent()).includes("Abhinav"));
await page.screenshot({ path: `${SHOTS}/quotation-doc.png`, fullPage: true });
await page.emulateMedia({ media: "print" });
await page.pdf({ path: `${SHOTS}/quotation.pdf`, landscape: true, format: "A4", printBackground: true, preferCSSPageSize: true });
await page.emulateMedia({ media: "screen" });
ok("PDF rendered to e2e/shots/quotation.pdf", true);

/* ---------- 5. my account ---------- */
await page.click('[data-testid="orders-link"]');
await page.waitForURL("**/orders");
ok("Orders → active quotations lists the new one", (await page.locator('[data-testid^="quote-"]').count()) >= 1);
await page.click('[data-testid="orders-tabs"] a:has-text("Orders")');
await page.waitForURL("**/orders/placed");
ok("orders tab shows the empty state", (await page.locator('[data-testid="orders-empty"]').count()) === 1);
await page.goto(`${BASE}/admin`);
ok("advertiser cannot open admin", !page.url().includes("/admin"), page.url());

/* ---------- 6. second quotation while signed in skips OTP ---------- */
await page.goto(`${BASE}/listing?view=map`);
await page.waitForSelector('[data-testid="site-00016"]');
await page.waitForSelector(".loky-pin, .loky-cluster"); // map is interactive
for (let i = 0; i < 5; i++) {
  const btn = page.locator('[data-testid="site-00016"] [data-testid="add-00016"]');
  if ((await btn.getAttribute("aria-pressed")) === "true") break;
  await btn.click();
  await page.waitForTimeout(400);
}
// the advertiser is registered now, so the admin can find them and make vouchers for them
const mine = await createVoucher(vTitle, { search: phone });
ok(`admin: searching by mobile finds the advertiser and creates a voucher with a unique code (${mine.code})`, /^LOKY-[A-Z2-9]{6}$/.test(mine.code) && mine.who.includes(phone), `${mine.code} / ${mine.who}`);
const myRow = admin.locator(`tr:has-text("${mine.code}")`);
ok("admin: the new voucher appears in the list as soon as it is created", mine.listed);
ok("admin: the list shows the code, the advertiser and Active", (await myRow.textContent()).includes(phone) && (await myRow.textContent()).includes("Abhinav Verma") && (await myRow.textContent()).includes("Active"));
await myRow.locator('[data-testid="copy-code"]').click();
ok("admin: the copy button puts the code on the clipboard", (await admin.evaluate(() => navigator.clipboard.readText())) === mine.code && (await myRow.locator('[data-testid="copy-code"]').textContent()).includes("Copied"));
const spare = await createVoucher(`${vTitle} spare`, { search: phone });
ok("admin: a second voucher for the same advertiser gets a different code", spare.code !== mine.code);
const others = await createVoucher(`${vTitle} other`, { notPhone: phone });
ok(`admin: a voucher for a different advertiser (${others.who.slice(0, 30)})`, others.code !== mine.code && !others.who.includes(phone));
// the picker pages through a long advertiser list as it is scrolled
await admin.goto(`${BASE}/admin/vouchers`);
await admin.click('[data-testid="new-voucher"]');
await admin.waitForSelector('[role="option"]');
const firstPage = await admin.locator('[role="option"]').count();
if (firstPage >= 20) {
  await admin.locator('[role="listbox"]').evaluate((el) => el.scrollTo({ top: el.scrollHeight }));
  await admin.waitForFunction((n) => document.querySelectorAll('[role="option"]').length > n, firstPage).catch(() => {});
  ok(`advertiser list loads more on scroll (${firstPage} → ${await admin.locator('[role="option"]').count()})`, (await admin.locator('[role="option"]').count()) > firstPage);
} else console.log(`SKIP advertiser list paging (only ${firstPage} advertisers in this database)`);

await page.goto(`${BASE}/quote/new`);
await page.waitForSelector('[data-testid="line-00016"]');
const totalA = await page.locator('[data-testid="grand-total"]').textContent();
await applyCode("LOKY-ZZZZ99");
ok("an unknown code is refused", (await page.locator('[data-testid="voucher-error"]').textContent()).includes("not valid"));
await applyCode(others.code);
ok("another advertiser's code is refused: this voucher is not for you", (await page.locator('[data-testid="voucher-error"]').textContent()).includes("This voucher is not for you") && (await page.locator('[data-testid="discount-row"]').count()) === 0);
await applyCode(mine.code.toLowerCase());
await page.waitForSelector('[data-testid="discount-row"]');
const totalV = await page.locator('[data-testid="grand-total"]').textContent();
ok(`the advertiser's own code lowers the grand total by about 10% (${totalA.trim()} → ${totalV.trim()})`, Math.abs(num(totalV) - num(totalA) * 0.9) <= 2, `${num(totalA)} vs ${num(totalV)}`);
ok("discount row names the voucher", (await page.locator('[data-testid="discount-row"]').textContent()).includes(vTitle));
await page.click("text=Remove voucher");
ok("removing the voucher restores the total", (await page.locator('[data-testid="grand-total"]').textContent()) === totalA);
await applyCode(mine.code);
await page.waitForSelector('[data-testid="discount-row"]');
await page.screenshot({ path: `${SHOTS}/quote-builder-voucher.png`, fullPage: true });
ok("signed-in builder prefills the mobile number", (await page.inputValue('input[name="phone"]')) === phone);
await Promise.all([page.waitForURL("**/orders/quotations/**"), page.click('button[type="submit"]:has-text("Generate quotation")')]);
ok("signed-in advertiser gets the quotation directly", page.url().includes("created=1") && !page.url().includes("login=1"));
await page.waitForSelector('[data-testid="quotation-doc"]');
ok("document shows the voucher and discount", (await page.locator('[data-testid="doc-discount"]').textContent()).includes(vTitle) && (await page.locator('[data-testid="quotation-doc"]').textContent()).includes("10% Off"));
await page.goto(`${BASE}/orders`);
ok("two active quotations now", (await page.locator('[data-testid^="quote-"]').count()) >= 2);

// one use only: the same code cannot be applied to a third quotation, and a forced submit is refused too
await page.goto(`${BASE}/listing`);
await page.waitForTimeout(1200);
await page.locator('[data-testid="add-00015"]').first().click();
await page.goto(`${BASE}/quote/new`);
await page.waitForSelector('[data-testid="line-00015"]');
await applyCode(mine.code);
ok("a used voucher cannot be applied a second time", (await page.locator('[data-testid="voucher-error"]').textContent()).includes("already used") && (await page.locator('[data-testid="discount-row"]').count()) === 0);
await page.locator('input[name="voucherCode"]').evaluate((el, c) => { el.value = c; }, mine.code);
await page.click('button[type="submit"]:has-text("Generate quotation")');
await page.waitForSelector('[role="alert"]:has-text("already used")');
ok("the server refuses a used code even when the form is tampered with", page.url().includes("/quote/new"));
await admin.goto(`${BASE}/admin/vouchers`);
const usedRow = admin.locator(`tr:has-text("${mine.code}")`);
ok("admin: the voucher now shows Used with the quotation number and can no longer be switched", (await usedRow.textContent()).includes("Used") && /LKY-Q\d+/.test(await usedRow.textContent()) && (await usedRow.locator('button:has-text("Mark")').count()) === 0);

/* ---------- 7. sign out, come back through the header popup with mobile + OTP ---------- */
await page.click('button:has-text("Sign out")');
await page.waitForURL("**/login**");
await page.goto(`${BASE}/`);
await page.click('[data-testid="open-login"]');
await page.waitForSelector('[data-testid="login-dialog"]');
await page.fill('[data-testid="login-dialog"] input[name="phone"]', "9000000000");
await page.click('[data-testid="login-dialog"] button[type="submit"]');
await page.waitForSelector("text=No advertiser account");
ok("unknown number is refused", true);
await page.fill('[data-testid="login-dialog"] input[name="phone"]', phone);
await page.click('[data-testid="login-dialog"] button[type="submit"]');
await page.waitForSelector('[data-testid="dev-code"]');
const code2 = (await page.locator('[data-testid="dev-code"]').textContent()).trim();
await page.fill('[data-testid="login-dialog"] input[name="code"]', code2);
await Promise.all([page.waitForURL("**/orders"), page.click('[data-testid="login-dialog"] button:has-text("Verify")')]);
ok("returning advertiser signs in from the home page and lands on Orders", page.url().endsWith("/orders"));

/* ---------- 8. admin switches the spare voucher off, then deletes the test vouchers ---------- */
await admin.goto(`${BASE}/admin/vouchers`);
const spareRow = admin.locator(`tr:has-text("${spare.code}")`);
await spareRow.locator('button:has-text("Mark inactive")').click();
await admin.waitForSelector(`tr:has-text("${spare.code}") button:has-text("Mark active")`);
ok("admin marked the spare voucher inactive", (await spareRow.textContent()).includes("Inactive"));
await page.goto(`${BASE}/quote/new`);
await page.waitForSelector('[data-testid="voucher-code-input"]');
await applyCode(spare.code);
ok("an inactive voucher is refused", (await page.locator('[data-testid="voucher-error"]').textContent()).includes("not valid"));
for (const c of [spare.code, others.code, mine.code]) {
  await admin.locator(`tr:has-text("${c}")`).locator('button:has-text("Delete")').click();
  await admin.locator(`tr:has-text("${c}")`).waitFor({ state: "detached" });
}
ok("admin deleted the test vouchers", true);

await browser.close();
console.log(`\n${pass}/${pass + fail} checks passed`);
process.exit(fail ? 1 : 0);
