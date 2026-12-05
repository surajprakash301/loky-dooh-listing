import { NextResponse, type NextRequest } from "next/server";
import { webhookAuthorized } from "@/lib/server/phonepe";
import { syncByMerchantOrderId } from "@/services/orders";

/**
 * Only a prompt to check. The payment state in this message is ignored; PhonePe's
 * order status API decides. Repeated messages are harmless.
 */
export async function POST(request: NextRequest) {
  const authorized = webhookAuthorized(request.headers.get("authorization"));
  if (authorized === null) return NextResponse.json({ error: "Not found" }, { status: 404 });
  if (!authorized) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const body = (await request.json().catch(() => null)) as { event?: unknown; payload?: { merchantOrderId?: unknown } } | null;
  const merchantOrderId = body?.payload?.merchantOrderId;
  const orderEvent = typeof body?.event === "string" && body.event.startsWith("checkout.order.");
  if (!orderEvent || typeof merchantOrderId !== "string") return NextResponse.json({ ok: true });

  try {
    await syncByMerchantOrderId(merchantOrderId);
  } catch (error) {
    console.error("[phonepe] Webhook check failed:", (error as Error).message);
    return NextResponse.json({ error: "Try again" }, { status: 503 });
  }
  return NextResponse.json({ ok: true });
}
