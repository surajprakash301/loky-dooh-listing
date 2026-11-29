"use client";

import { useActionState } from "react";
import { createVoucherAction } from "@/actions/vouchers";
import { type ActionState, idle, pick } from "@/actions/types";
import { AdvertiserPicker } from "@/components/admin/advertiser-picker";
import { CopyCode } from "@/components/admin/copy-code";
import { Field, Notice, SubmitButton, TextInput } from "@/components/portal/form";

export function VoucherForm() {
  const [state, act] = useActionState(createVoucherAction, idle as ActionState<{ code: string }>);
  const e = state.errors ?? {};
  const d = (k: string) => pick(state.values, k, "");
  return (
    // a new key after each created voucher clears the form, including the chosen advertiser
    <form action={act} className="flex flex-col gap-4" key={state.ok ? `done-${state.data?.code}` : "edit"} data-testid="voucher-form">
      {state.ok && state.data && (
        <Notice tone="success">
          <span className="flex flex-wrap items-center gap-2">Voucher created. Send this code to the advertiser: <CopyCode code={state.data.code} /></span>
        </Notice>
      )}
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
      <div className="flex justify-end"><SubmitButton pendingText="Creating…">Create voucher</SubmitButton></div>
    </form>
  );
}
