"use server";

import { revalidatePath } from "next/cache";
import { Voucher } from "@/db";
import { assertRole } from "@/lib/server/auth";
import { fieldErrors, voucherSchema } from "@/lib/validation";
import { type AdvertiserOption, createVoucher, searchAdvertisers } from "@/services/quotes";
import { type ActionState, failed, messageOf, toObject } from "./types";

function refresh() {
  revalidatePath("/admin/vouchers");
}

/** One page of registered advertisers for the voucher form's picker (admin only). */
export async function searchAdvertisersAction(q: string, offset: number): Promise<{ items: AdvertiserOption[]; hasMore: boolean }> {
  await assertRole("admin");
  return searchAdvertisers(String(q ?? "").slice(0, 80), Number.isFinite(offset) ? Math.floor(offset) : 0);
}

export async function createVoucherAction(_: ActionState<{ code: string }>, fd: FormData): Promise<ActionState<{ code: string }>> {
  try {
    await assertRole("admin");
    const parsed = voucherSchema.safeParse(toObject(fd));
    if (!parsed.success) return failed(fd, fieldErrors(parsed.error));
    const v = await createVoucher(parsed.data);
    refresh();
    return { ok: true, data: { code: v.code! } };
  } catch (e) {
    return failed(fd, undefined, messageOf(e));
  }
}

export async function toggleVoucherAction(id: number): Promise<void> {
  await assertRole("admin");
  const v = await Voucher.findByPk(id);
  if (v) await v.update({ isActive: !v.isActive });
  refresh();
}

/** Removes the voucher. Quotations that used it keep their frozen title and discount. */
export async function deleteVoucherAction(id: number): Promise<void> {
  await assertRole("admin");
  await Voucher.destroy({ where: { id } });
  refresh();
}
