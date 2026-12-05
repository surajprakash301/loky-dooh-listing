import { randomBytes, randomInt } from "node:crypto";
import { Op } from "sequelize";
import { Billboard, CustomerQuotation, CustomerQuotationItem, OtpCode, User, Voucher, sequelize } from "@/db";
import { likeOp } from "@/db/sequelize";
import { GST_PCT, QUOTE_VALID_DAYS, packageForMonths, type Package, type QuoteStatus } from "@/lib/domain";
import { hashPassword, temporaryPassword } from "@/lib/server/password";
import type { SessionPayload } from "@/lib/session";
import { listByCodes, mediaUrls, rateFor } from "./catalog";
import { storeUpload } from "./files";

export class QuoteError extends Error {}

export type QuoteLine = {
  code: string;
  billboardId: number;
  name: string;
  address: string;
  locality: string;
  city: string;
  image: string | null;
  sizeFt: string;
  screenType: string;
  reach: number;
  listPerMonth: number;
  netPerMonth: number;
  months: number;
  lineTotal: number;
  /** true when the vendor has no rate for this slot/package and a fallback row was used */
  estimated: boolean;
};

/** Monthly list/net rate for one slot length and campaign length, with the catalogue's fallbacks. */
function monthlyRate(b: Billboard, slotSeconds: number, months: number): { list: number; net: number; estimated: boolean } | null {
  const r = rateFor(b, slotSeconds, packageForMonths(months));
  return r ? { list: r.list, net: r.offer, estimated: r.estimated } : null;
}

/** Priced lines for the builder, in the customer's order. Billboards without any rate are skipped. */
export async function quoteLines(codes: string[], months: number, slotSeconds: number): Promise<QuoteLine[]> {
  const rows = await listByCodes(codes);
  return rows.flatMap((b) => {
    const r = monthlyRate(b, slotSeconds, months);
    if (!r) return [];
    return [{
      code: b.code,
      billboardId: b.id,
      name: b.name,
      address: [b.addressLine, b.locality, b.city, b.state, b.pincode].filter(Boolean).join(", "),
      locality: b.locality,
      city: b.city,
      image: mediaUrls(b)[0] ?? null,
      sizeFt: `${Number(b.widthFt)}ft x ${Number(b.heightFt)}ft`,
      screenType: b.screenType.toUpperCase(),
      reach: b.dailyImpressions,
      listPerMonth: r.list,
      netPerMonth: r.net,
      months,
      lineTotal: r.net * months,
      estimated: r.estimated,
    }];
  });
}

/** Subtotal → voucher discount → GST on the discounted amount → total. Shared by the builder preview and the saved quotation. */
export function totals(lines: { lineTotal: number }[], discountPct = 0) {
  const subtotal = lines.reduce((n, l) => n + l.lineTotal, 0);
  const discountAmount = Math.round((subtotal * discountPct) / 100);
  const taxable = subtotal - discountAmount;
  const gstAmount = Math.round(taxable * GST_PCT) / 100;
  return { subtotal, discountAmount, taxable, gstAmount, total: Math.round(taxable + gstAmount) };
}

const normPhone = (p: string) => p.replace(/\D/g, "").slice(-10);

/**
 * The advertiser a quotation belongs to. A signed-in customer keeps their account; otherwise the
 * mobile number (then the email) finds an existing customer, and failing that a new login is created
 * so the person can come back with mobile + OTP.
 */
export async function ensureCustomer(d: { name: string; email: string; phone: string }, session: SessionPayload | null): Promise<{ user: User; created: boolean }> {
  const phone = normPhone(d.phone);
  const email = d.email.toLowerCase();
  if (session?.role === "customer") {
    const u = await User.findByPk(session.uid);
    if (u) {
      if (!u.phone) await u.update({ phone });
      return { user: u, created: false };
    }
  }
  const byPhone = await User.findOne({ where: { role: "customer", phone } });
  if (byPhone) return { user: byPhone, created: false };
  const byEmail = await User.findOne({ where: { email } });
  if (byEmail) {
    if (byEmail.role !== "customer") throw new QuoteError("This email belongs to a Loky staff or partner account. Use a different email for the quotation.");
    if (!byEmail.phone) await byEmail.update({ phone });
    return { user: byEmail, created: false };
  }
  const user = await User.create({
    role: "customer",
    username: phone,
    email,
    phone,
    name: d.name,
    passwordHash: await hashPassword(temporaryPassword(16)),
    lastLoginAt: null,
  });
  return { user, created: true };
}

async function nextNumber(): Promise<string> {
  const ym = new Date().toISOString().slice(2, 7).replace("-", "");
  const n = (await CustomerQuotation.count()) + 1;
  return `LKY-Q${ym}-${String(n).padStart(4, "0")}`;
}

const LOGO_MAX = 2 * 1024 * 1024;

export async function createQuotation(d: { name: string; email: string; phone: string; company?: string; months: number; slotSeconds: number; codes: string[]; logo?: File | null; voucherCode?: string }, session: SessionPayload | null) {
  if (d.logo && !d.logo.type.startsWith("image/")) throw new QuoteError("The brand logo must be an image (PNG, JPG, SVG or WebP).");
  if (d.logo && d.logo.size > LOGO_MAX) throw new QuoteError("The brand logo must be under 2 MB.");
  const lines = await quoteLines(d.codes, d.months, d.slotSeconds);
  if (!lines.length) throw new QuoteError("None of the selected billboards has rates for that slot length yet.");
  // A voucher belongs to one advertiser's account, so it can only be redeemed by that advertiser, signed in.
  if (d.voucherCode && session?.role !== "customer") throw new QuoteError("Sign in with your mobile number to use a voucher.");
  const { user, created } = await ensureCustomer(d, session);
  const voucher = d.voucherCode ? await redeemableVoucher(d.voucherCode, user.id) : null;
  const t = totals(lines, voucher ? Number(voucher.discountPct) : 0);
  const logoFileId = d.logo ? (await storeUpload(d.logo, user.id, { public: true })).id : null;
  const quotation = await sequelize.transaction(async (tx) => {
    if (voucher) {
      // claim it first: only one quotation can ever turn "unused" into "used", even if two are submitted at once
      const [claimed] = await Voucher.update({ usedAt: new Date() }, { where: { id: voucher.id, usedAt: null, isActive: true }, transaction: tx });
      if (claimed !== 1) throw new QuoteError("You have already used this voucher. Ask the Loky team for a new one.");
    }
    let number = await nextNumber();
    while (await CustomerQuotation.findOne({ where: { number }, transaction: tx })) number = `${number}-${randomInt(10, 99)}`;
    const q = await CustomerQuotation.create(
      {
        number,
        userId: user.id,
        shareToken: randomBytes(18).toString("base64url"),
        clientName: d.name.trim(),
        clientEmail: d.email.toLowerCase(),
        clientPhone: normPhone(d.phone),
        company: d.company?.trim() || null,
        logoFileId,
        city: lines[0].city,
        months: d.months,
        slotSeconds: d.slotSeconds,
        package: packageForMonths(d.months),
        subtotal: t.subtotal,
        voucherId: voucher?.id ?? null,
        voucherTitle: voucher?.title ?? null,
        discountPct: voucher ? Number(voucher.discountPct) : 0,
        discountAmount: t.discountAmount,
        gstPct: GST_PCT,
        gstAmount: t.gstAmount,
        total: t.total,
        validUntil: new Date(Date.now() + QUOTE_VALID_DAYS * 86_400_000),
      },
      { transaction: tx },
    );
    await CustomerQuotationItem.bulkCreate(
      lines.map((l, i) => ({ quotationId: q.id, billboardId: l.billboardId, sortOrder: i, listPerMonth: l.listPerMonth, netPerMonth: l.netPerMonth, months: l.months, lineTotal: l.lineTotal })),
      { transaction: tx },
    );
    return q;
  });
  return { quotation, user, created };
}

export const ITEM_INCLUDE = [{ association: "logo" }, { model: CustomerQuotationItem, as: "items", include: [{ model: Billboard, as: "billboard", include: [{ association: "media", include: ["file"] }, { association: "category" }] }] }];

export async function listMyQuotations(userId: number) {
  const rows = await CustomerQuotation.findAll({ where: { userId }, include: ITEM_INCLUDE, order: [["createdAt", "DESC"]] });
  return rows.map(withStatus);
}

export async function getMyQuotation(userId: number, id: number) {
  const q = await CustomerQuotation.findOne({ where: { id, userId }, include: ITEM_INCLUDE, order: [[{ model: CustomerQuotationItem, as: "items" }, "sortOrder", "ASC"]] });
  return q ? withStatus(q) : null;
}

export async function getQuotationByToken(token: string) {
  const q = await CustomerQuotation.findOne({ where: { shareToken: token }, include: ITEM_INCLUDE, order: [[{ model: CustomerQuotationItem, as: "items" }, "sortOrder", "ASC"]] });
  return q ? withStatus(q) : null;
}

export type QuotationView = CustomerQuotation & { status: QuoteStatus };

/** Expiry is derived at read time so nothing has to run on a schedule. */
function withStatus(q: CustomerQuotation): QuotationView {
  if (q.status === "active" && q.validUntil < new Date()) q.status = "expired";
  return q as QuotationView;
}

/* ---------- mobile OTP login for customers (code shown on screen until an SMS provider exists) ---------- */

export async function issueCustomerOtp(userId: number): Promise<string> {
  const code = String(randomInt(100000, 999999));
  await OtpCode.update({ consumedAt: new Date() }, { where: { userId, consumedAt: null } });
  await OtpCode.create({ userId, channel: "mobile", code, expiresAt: new Date(Date.now() + 10 * 60_000), consumedAt: null });
  return code;
}

export async function findCustomerByPhone(phone: string): Promise<User | null> {
  return User.findOne({ where: { role: "customer", phone: normPhone(phone), status: "active" } });
}

export async function verifyCustomerOtp(userId: number, code: string): Promise<SessionPayload> {
  const otp = await OtpCode.findOne({ where: { userId, consumedAt: null }, order: [["createdAt", "DESC"]] });
  if (!otp || otp.code !== code.trim()) throw new QuoteError("That code is not right. Check the latest code and try again.");
  if (otp.expiresAt < new Date()) throw new QuoteError("This code has expired. Request a new one.");
  const u = await User.findByPk(userId);
  if (!u || u.role !== "customer" || u.status !== "active") throw new QuoteError("This login is not available.");
  await otp.update({ consumedAt: new Date() });
  await u.update({ lastLoginAt: new Date() });
  return { uid: u.id, role: "customer", name: u.name };
}

/* ---------- vouchers: one advertiser, one use, redeemed by code ---------- */
export type VoucherView = { code: string; title: string; subtitle: string | null; discountPct: number };

const normCode = (code: string) => code.trim().toUpperCase().replace(/\s+/g, "");
// no 0/O/1/I/L, so a code read out over the phone is not mistyped
const CODE_ALPHABET = "ABCDEFGHJKMNPQRSTUVWXYZ23456789";
const newCode = () => `LOKY-${Array.from({ length: 6 }, () => CODE_ALPHABET[randomInt(CODE_ALPHABET.length)]).join("")}`;

/**
 * The voucher behind a code, if this advertiser may use it now. Throws a message for the advertiser otherwise:
 * unknown or switched off, made for someone else, or already used.
 */
export async function redeemableVoucher(code: string, userId: number): Promise<Voucher> {
  const v = await Voucher.findOne({ where: { code: normCode(code) } });
  if (!v || !v.isActive) throw new QuoteError("This voucher code is not valid. Check the code and try again.");
  if (v.userId !== userId) throw new QuoteError("This voucher is not for you. It was made for another advertiser, so please try a different code.");
  if (v.usedAt) throw new QuoteError("You have already used this voucher. Ask the Loky team for a new one.");
  return v;
}

/** For the quotation form's "Apply" button. A voucher belongs to an account, so the advertiser has to be signed in. */
export async function checkVoucher(code: string, session: SessionPayload | null): Promise<VoucherView> {
  if (!code.trim()) throw new QuoteError("Enter your voucher code.");
  if (session?.role !== "customer") throw new QuoteError("Sign in with your mobile number to use a voucher.");
  const v = await redeemableVoucher(code, session.uid);
  return { code: v.code!, title: v.title, subtitle: v.subtitle, discountPct: Number(v.discountPct) };
}

/** Admin: a voucher for one registered advertiser, with a fresh unique code. */
export async function createVoucher(d: { title: string; subtitle?: string; discountPct: number; userId: number }): Promise<Voucher> {
  const customer = await User.findOne({ where: { id: d.userId, role: "customer" } });
  if (!customer) throw new QuoteError("Choose a registered advertiser for this voucher.");
  for (let attempt = 0; ; attempt++) {
    const code = newCode();
    if (await Voucher.findOne({ where: { code } })) continue;
    try {
      return await Voucher.create({ title: d.title, subtitle: d.subtitle ?? null, discountPct: d.discountPct, code, userId: customer.id });
    } catch (e) {
      if (attempt >= 4) throw e; // a rare clash on the unique code: try another
    }
  }
}

export type AdvertiserOption = { id: number; name: string; phone: string | null; email: string | null };

/** Admin picker: registered advertisers by name, mobile or email, newest first, one page at a time. */
export async function searchAdvertisers(q: string, offset: number, limit = 20): Promise<{ items: AdvertiserOption[]; hasMore: boolean }> {
  const term = q.trim();
  const like = likeOp();
  const where: Record<string | symbol, unknown> = { role: "customer" };
  if (term) where[Op.or] = [{ name: { [like]: `%${term}%` } }, { phone: { [like]: `%${term}%` } }, { email: { [like]: `%${term}%` } }];
  const rows = await User.findAll({ where, attributes: ["id", "name", "phone", "email"], order: [["id", "DESC"]], offset: Math.max(0, offset), limit: limit + 1 });
  return { items: rows.slice(0, limit).map((u) => ({ id: u.id, name: u.name, phone: u.phone, email: u.email })), hasMore: rows.length > limit };
}
