
import { createHash, timingSafeEqual } from "node:crypto";
import type { OnlinePayment } from "@/lib/orders";

/**
 * PhonePe Standard Checkout v2. Customers pay on PhonePe's own page, so card and
 * UPI details never reach this server. Only the order status API decides whether
 * something is paid.
 */
const HOSTS = {
  sandbox: {
    token: "https://api-preprod.phonepe.com/apis/pg-sandbox/v1/oauth/token",
    api: "https://api-preprod.phonepe.com/apis/pg-sandbox",
  },
  production: {
    token: "https://api.phonepe.com/apis/identity-manager/v1/oauth/token",
    api: "https://api.phonepe.com/apis/pg",
  },
} as const;

const TIMEOUT_MS = 10_000;
/** PhonePe accepts 300–3600 seconds. */
export const CHECKOUT_SECONDS = 1200;

type Config = {
  env: keyof typeof HOSTS;
  clientId: string;
  clientSecret: string;
  clientVersion: string;
  siteUrl: string;
};

/** This site's own address, used to bring customers back after paying. */
function siteUrl() {
  if (process.env.LOKY_SITE_URL) return process.env.LOKY_SITE_URL;
  if (process.env.NEXT_PUBLIC_SITE_URL) return process.env.NEXT_PUBLIC_SITE_URL;
  return process.env.VERCEL_PROJECT_PRODUCTION_URL ? `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}` : "";
}

function webhookCredentials() {
  const username = process.env.PHONEPE_WEBHOOK_USERNAME;
  const password = process.env.PHONEPE_WEBHOOK_PASSWORD;
  return username && password ? { username, password } : null;
}

/** Null unless every setting is present and safe to use. */
function config(): Config | null {
  const env = process.env.PHONEPE_ENV;
  const clientId = process.env.PHONEPE_CLIENT_ID;
  const clientSecret = process.env.PHONEPE_CLIENT_SECRET;
  const clientVersion = process.env.PHONEPE_CLIENT_VERSION;
  if ((env !== "sandbox" && env !== "production") || !clientId || !clientSecret || !clientVersion) return null;

  let site: URL;
  try {
    site = new URL(siteUrl());
  } catch {
    return null;
  }
  if (site.protocol !== "https:" && site.protocol !== "http:") return null;

  if (env === "production") {
    // The webhook is what records a payment when the customer closes the tab.
    if (site.protocol !== "https:" || !webhookCredentials()) return null;
  } else if (process.env.NODE_ENV === "production" && process.env.PHONEPE_ALLOW_SANDBOX !== "true") {
    // Otherwise anyone could "pay" for a booking on the real site with test money.
    return null;
  }
  return { env, clientId, clientSecret, clientVersion, siteUrl: site.origin };
}

export function onlinePayment(): OnlinePayment {
  const current = config();
  return { available: current !== null, test: current?.env === "sandbox" };
}

export class PhonePeError extends Error {
  constructor(
    message: string,
    /** True when PhonePe definitely refused, so no payment can exist. */
    readonly rejected: boolean,
  ) {
    super(message);
  }
}

function requireConfig() {
  const current = config();
  if (!current) throw new PhonePeError("PhonePe isn't set up.", true);
  return current;
}

const globalForToken = globalThis as typeof globalThis & {
  __lokyPhonePeToken?: { key: string; value: string; expiresAt: number };
};

async function accessToken(current: Config) {
  const key = `${current.env}:${current.clientId}:${current.clientVersion}`;
  const cached = globalForToken.__lokyPhonePeToken;
  if (cached && cached.key === key && cached.expiresAt - 60 > Date.now() / 1000) return cached.value;

  // No payment is created before a token exists, so any failure here is safe to retry.
  let response: Response;
  try {
    response = await fetch(HOSTS[current.env].token, {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: new URLSearchParams({
        client_id: current.clientId,
        client_version: current.clientVersion,
        client_secret: current.clientSecret,
        grant_type: "client_credentials",
      }),
      cache: "no-store",
      signal: AbortSignal.timeout(TIMEOUT_MS),
    });
  } catch {
    throw new PhonePeError("Couldn't reach PhonePe to sign in.", true);
  }
  const body = (await response.json().catch(() => null)) as { access_token?: unknown; expires_at?: unknown } | null;
  if (!response.ok || typeof body?.access_token !== "string" || !Number.isFinite(Number(body.expires_at))) {
    throw new PhonePeError(`PhonePe sign-in failed (${response.status}).`, true);
  }
  globalForToken.__lokyPhonePeToken = { key, value: body.access_token, expiresAt: Number(body.expires_at) };
  return body.access_token;
}

async function call(current: Config, path: string, init: RequestInit = {}) {
  const token = await accessToken(current);
  let response: Response;
  try {
    response = await fetch(`${HOSTS[current.env].api}${path}`, {
      ...init,
      headers: { "Content-Type": "application/json", Authorization: `O-Bearer ${token}` },
      cache: "no-store",
      signal: AbortSignal.timeout(TIMEOUT_MS),
    });
  } catch {
    throw new PhonePeError("PhonePe didn't answer.", false);
  }
  if (response.status === 401) delete globalForToken.__lokyPhonePeToken;
  const body = (await response.json().catch(() => null)) as Record<string, unknown> | null;
  return { response, body };
}

function checkoutUrl(value: unknown) {
  if (typeof value !== "string") return null;
  try {
    const url = new URL(value);
    const trusted = url.hostname === "phonepe.com" || url.hostname.endsWith(".phonepe.com");
    return url.protocol === "https:" && trusted ? url.toString() : null;
  } catch {
    return null;
  }
}

export async function createCheckout(input: { merchantOrderId: string; amountPaise: number; returnPath: string }) {
  const current = requireConfig();
  const { response, body } = await call(current, "/checkout/v2/pay", {
    method: "POST",
    body: JSON.stringify({
      merchantOrderId: input.merchantOrderId,
      amount: input.amountPaise,
      expireAfter: CHECKOUT_SECONDS,
      paymentFlow: {
        type: "PG_CHECKOUT",
        merchantUrls: { redirectUrl: new URL(input.returnPath, current.siteUrl).toString() },
      },
    }),
  });
  if (!response.ok) {
    const rejected = response.status >= 400 && response.status < 500 && response.status !== 408 && response.status !== 409;
    throw new PhonePeError(`PhonePe refused the payment (${response.status}).`, rejected);
  }
  const url = checkoutUrl(body?.redirectUrl);
  if (!url) throw new PhonePeError("PhonePe didn't return a checkout page.", false);
  return url;
}

export type CheckoutStatus =
  | { state: "PENDING" | "FAILED" }
  | { state: "COMPLETED"; amountPaise: number; transactionId: string }
  | { state: "MISSING" };

export async function checkoutStatus(merchantOrderId: string): Promise<CheckoutStatus> {
  const current = requireConfig();
  const { response, body } = await call(
    current,
    `/checkout/v2/order/${encodeURIComponent(merchantOrderId)}/status?details=true`,
  );
  if (body?.code === "INVALID_MERCHANT_ORDER_ID") return { state: "MISSING" };
  if (!response.ok) throw new PhonePeError(`PhonePe status check failed (${response.status}).`, false);
  if (body?.state === "PENDING" || body?.state === "FAILED") return { state: body.state };
  if (body?.state === "COMPLETED") {
    const details = Array.isArray(body.paymentDetails) ? (body.paymentDetails as Record<string, unknown>[]) : [];
    const payment = details.find((item) => item?.state === "COMPLETED");
    const transactionId = typeof payment?.transactionId === "string" ? payment.transactionId : String(body.orderId ?? "");
    return { state: "COMPLETED", amountPaise: Number(body.amount), transactionId };
  }
  throw new PhonePeError("PhonePe returned an unknown payment state.", false);
}

/** Null when no webhook credentials are set. */
export function webhookAuthorized(header: string | null): boolean | null {
  const credentials = webhookCredentials();
  if (!credentials) return null;
  const expected = createHash("sha256").update(`${credentials.username}:${credentials.password}`).digest();
  const presented = (header ?? "").trim().replace(/^sha256[\s(=]*/i, "").replace(/\)$/, "");
  if (!/^[0-9a-f]{64}$/i.test(presented)) return false;
  return timingSafeEqual(Buffer.from(presented, "hex"), expected);
}
