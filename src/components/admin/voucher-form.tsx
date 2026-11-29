"use client";

import { useActionState } from "react";
import { createVoucherAction } from "@/actions/vouchers";
import { type ActionState, idle, pick } from "@/actions/types";
import { AdvertiserPicker } from "@/components/admin/advertiser-picker";
import { Field, Notice, SubmitButton, TextInput } from "@/components/portal/form";

type State = ActionState<{ code: string }>;

/** The fields of a new voucher. `onCreated` gets the new code once the voucher is saved; `onCancel` closes the dialog. */
export function VoucherForm({ onCreated, onCancel }: { onCreated: (code: string) => void; onCancel: () => void }) {
  const [state, act] = useActionState(async (prev: State, fd: FormData) => {
    const result = await createVoucherAction(prev, fd);
    if (result.ok && result.data) onCreated(result.data.code);
    return result;
  }, idle as State);
  const e = state.errors ?? {};
  const d = (k: string) => pick(state.values, k, "");
  return (
    <form action={act} className="flex flex-col gap-4" data-testid="voucher-form">
      {state.error && <Notice tone="error">{state.error}</Notice>}
      <AdvertiserPicker name="userId" error={e.userId} />
      <Field label="Title" name="title" error={e.title} required>
        <TextInput name="title" defaultValue={d("title")} placeholder="e.g. Launch offer" maxLength={80} error={e.title} />
      </Field>
      <Field label="Small title" name="subtitle" error={e.subtitle}>
        <TextInput name="subtitle" defaultValue={d("subtitle")} placeholder="e.g. For your first campaign in Patna" maxLength={160} error={e.subtitle} />
      </Field>
      <Field label="Discount (%)" name="discountPct" error={e.discountPct} required>
        <TextInput name="discountPct" type="number" min={1} max={90} step="0.5" defaultValue={d("discountPct")} placeholder="10" error={e.discountPct} />
      </Field>
      <p className="text-[12.5px] text-ink-soft">A unique code is made for this advertiser. Only they can use it, and only once.</p>
      <div className="flex justify-end gap-3">
        <button type="button" onClick={onCancel} className="inline-flex h-11 items-center rounded-lg border border-v-line bg-white px-5 text-[14px] font-semibold hover:border-ink/40">Cancel</button>
        <SubmitButton pendingText="Creating…">Create voucher</SubmitButton>
      </div>
    </form>
  );
}
