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

/* ---------- 0. admin creates a voucher ---------- */
const vTitle = `E2E Offer ${phone.slice(-5)}`;
async function adminLogin() {
  await ctx.clearCookies();
  await page.goto(`${BASE}/login`);
  await page.fill('input[name="username"]', "admin"); await page.fill('input[name="password"]', "Admin@12345");
  await Promise.all([page.waitForURL((u) => !u.pathname.startsWith("/login")), page.click('button[type="submit"]')]);
  await page.goto(`${BASE}/admin/vouchers`);
}
await adminLogin();
await page.click('[data-testid="voucher-form"] button[type="submit"]');
await page.waitForSelector("text=Title is required");
ok("admin: empty voucher is rejected", true);
await page.fill('input[name="title"]', vTitle); await page.fill('input[name="subtitle"]', "Automated test voucher"); await page.fill('input[name="discountPct"]', "10");
await page.click('[data-testid="voucher-form"] button[type="submit"]');
await page.waitForSelector(`tr:has-text("${vTitle}")`);
ok("admin: voucher created and listed as active", (await page.locator(`tr:has-text("${vTitle}")`).textContent()).includes("Active"));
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
// voucher: listed, applies 10%, can be removed and re-applied
const num = (t) => Number(t.replace(/[^0-9]/g, ""));
const vCard = page.locator(`[data-testid="voucher-section"] button:has-text("${vTitle}")`);
ok("builder lists the admin's active voucher", (await vCard.count()) === 1);
await vCard.click();
await page.waitForSelector('[data-testid="discount-row"]');
const totalV = await page.locator('[data-testid="grand-total"]').textContent();
ok(`voucher lowers the grand total by about 10% (${total1.trim()} → ${totalV.trim()})`, Math.abs(num(totalV) - num(total1) * 0.9) <= 2, `${num(total1)} vs ${num(totalV)}`);
ok("discount row names the voucher", (await page.locator('[data-testid="discount-row"]').textContent()).includes(vTitle));
await page.click("text=Remove voucher");
ok("removing the voucher restores the total", (await page.locator('[data-testid="grand-total"]').textContent()) === total1);
await vCard.click();
await page.waitForSelector('[data-testid="discount-row"]');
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
ok("document shows the voucher and discount", (await page.locator('[data-testid="doc-discount"]').textContent()).includes(vTitle) && docText.includes("10% Off"));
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
await page.goto(`${BASE}/quote/new`);
await page.waitForSelector('[data-testid="line-00016"]');
ok("signed-in builder prefills the mobile number", (await page.inputValue('input[name="phone"]')) === phone);
await Promise.all([page.waitForURL("**/orders/quotations/**"), page.click('button[type="submit"]:has-text("Generate quotation")')]);
ok("signed-in advertiser gets the quotation directly", page.url().includes("created=1") && !page.url().includes("login=1"));
await page.goto(`${BASE}/orders`);
ok("two active quotations now", (await page.locator('[data-testid^="quote-"]').count()) >= 2);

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

/* ---------- 8. admin deactivates, then deletes the voucher ---------- */
await adminLogin();
const row = page.locator(`tr:has-text("${vTitle}")`);
ok("admin sees the voucher was used once", (await row.textContent()).includes("1 quotation"));
await row.locator('button:has-text("Mark inactive")').click();
await page.waitForSelector(`tr:has-text("${vTitle}") button:has-text("Mark active")`);
ok("admin marked the voucher inactive", (await page.locator(`tr:has-text("${vTitle}")`).textContent()).includes("Inactive"));
await page.goto(`${BASE}/quote/new`);
await page.waitForSelector('[data-testid="voucher-section"]');
ok("inactive voucher is hidden from the builder", (await page.locator(`[data-testid="voucher-section"] button:has-text("${vTitle}")`).count()) === 0);
await page.goto(`${BASE}/admin/vouchers`);
await page.locator(`tr:has-text("${vTitle}")`).locator('button:has-text("Delete")').click();
await page.locator(`tr:has-text("${vTitle}")`).waitFor({ state: "detached" });
ok("admin deleted the voucher", true);

await browser.close();
console.log(`\n${pass}/${pass + fail} checks passed`);
process.exit(fail ? 1 : 0);
