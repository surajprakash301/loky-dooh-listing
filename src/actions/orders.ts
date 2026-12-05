"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { EmployeeCode } from "@/db";
import { DESK_ACTIONS, DESK_NOTE_MAX, type DeskAction } from "@/lib/orders";
import { assertRole, getSession } from "@/lib/server/auth";
import { isLimited, recordFailure } from "@/lib/server/rate-limit";
import { bookingSchema, employeeCodeSchema, fieldErrors } from "@/lib/validation";
import * as orders from "@/services/orders";
import { type ActionState, failed, messageOf, str, toObject } from "./types";

const CODE_TRIES = { limit: 8, windowMs: 10 * 60_000 };

export type BookingState = ActionState<{ orderId?: number; reload?: boolean }>;

/** Places the order. For "pay online" it then sends the customer straight to PhonePe; the order is saved either way. */
export async function createOrderAction(_: BookingState, fd: FormData): Promise<BookingState> {
  const session = await getSession();
  if (session?.role !== "customer") return failed(fd, undefined, "Sign in with your mobile number to book.");
  const parsed = bookingSchema.safeParse(toObject(fd));
  if (!parsed.success) return failed(fd, fieldErrors(parsed.error));
  let target: string;
  try {
    const order = await orders.createOrder(session.uid, parsed.data);
    target = `/orders/placed/${order.id}?placed=1`;
    if (parsed.data.method === "online") {
      // If PhonePe cannot be opened the customer can still pay from the order's page.
      target = await orders.startPayment(session.uid, order.id).catch(() => `/orders/placed/${order.id}?placed=1&pay=failed`);
    }
  } catch (e) {
    const data = e instanceof orders.OrderError ? { orderId: e.orderId, reload: e.code === "price_changed" } : undefined;
    return { ...failed(fd, undefined, messageOf(e)), data };
  }
  revalidatePath("/orders", "layout");
  redirect(target);
}

/** The "Pay" button on the customer's order page. */
export async function payOrderAction(orderId: number, _: ActionState, fd: FormData): Promise<ActionState> {
  const session = await getSession();
  if (session?.role !== "customer") return failed(fd, undefined, "Sign in with your mobile number to pay.");
  let url: string;
  try {
    url = await orders.startPayment(session.uid, orderId);
  } catch (e) {
    revalidatePath(`/orders/placed/${orderId}`);
    return failed(fd, undefined, messageOf(e));
  }
  redirect(url);
}

/** The booking form's "Apply" for an employee code. Wrong guesses are limited per account. */
export async function checkEmployeeCodeAction(code: string): Promise<{ ok: true; code: string; name: string } | { ok: false; error: string }> {
  const session = await getSession();
  if (session?.role !== "customer") return { ok: false, error: "Sign in with your mobile number first." };
  const key = `employee-code:${session.uid}`;
  if (isLimited(key, CODE_TRIES).limited) return { ok: false, error: "Too many wrong codes. Try again in a few minutes." };
  const found = await orders.findEmployee(String(code ?? "").slice(0, 32));
  if (!found) {
    recordFailure(key, CODE_TRIES.windowMs);
    return { ok: false, error: "This employee code is not valid." };
  }
  return { ok: true, ...found };
}

/* ---------- admin desk ---------- */

export async function deskAction(orderId: number, _: ActionState, fd: FormData): Promise<ActionState> {
  try {
    const session = await assertRole("admin");
    const action = DESK_ACTIONS.find((a) => a === str(fd, "action")) as DeskAction | undefined;
    if (!action) return failed(fd, undefined, "Choose what to do with this order.");
    await orders.applyDeskAction(orderId, { action, note: str(fd, "note").slice(0, DESK_NOTE_MAX), by: session.name, expectedUpdatedAt: str(fd, "expectedUpdatedAt") || null });
  } catch (e) {
    revalidatePath("/admin/orders");
    return failed(fd, undefined, messageOf(e));
  }
  revalidatePath("/admin/orders");
  revalidatePath("/orders", "layout");
  return { ok: true };
}

export async function createEmployeeCodeAction(_: ActionState, fd: FormData): Promise<ActionState> {
  try {
    await assertRole("admin");
    const parsed = employeeCodeSchema.safeParse(toObject(fd));
    if (!parsed.success) return failed(fd, fieldErrors(parsed.error));
    await orders.createEmployeeCode(parsed.data);
  } catch (e) {
    return failed(fd, undefined, messageOf(e));
  }
  revalidatePath("/admin/employee-codes");
  return { ok: true };
}

export async function toggleEmployeeCodeAction(id: number): Promise<void> {
  await assertRole("admin");
  const row = await EmployeeCode.findByPk(id);
  if (row) await row.update({ isActive: !row.isActive });
  revalidatePath("/admin/employee-codes");
}
