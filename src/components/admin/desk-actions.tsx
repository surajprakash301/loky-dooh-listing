"use client";

import { useActionState, useState } from "react";
import { deskAction } from "@/actions/orders";
import { type ActionState, idle } from "@/actions/types";
import { DESK_ACTION_COPY, DESK_NOTE_MAX, NOTE_REQUIRED, type DeskAction } from "@/lib/orders";
import { cn } from "@/lib/utils";

/** The buttons the desk may press for one order. Each opens a short confirmation, with a note where one is needed. */
export function DeskActions({ orderId, updatedAt, actions, warnings }: { orderId: number; updatedAt: string; actions: DeskAction[]; /** shown before approving, e.g. other bookings on the same screen */ warnings: string[] }) {
  const [chosen, setChosen] = useState<DeskAction | null>(null);
  const [state, act, busy] = useActionState(async (prev: ActionState, fd: FormData) => {
    const result = await deskAction(orderId, prev, fd);
    if (result.ok) setChosen(null);
    return result;
  }, idle as ActionState);

  if (actions.length === 0) return <p className="text-[13px] text-v-muted">Nothing left to do on this order.</p>;
  if (!chosen) {
    return (
      <div className="flex flex-wrap gap-2">
        {actions.map((a) => (
          <button key={a} type="button" onClick={() => setChosen(a)} className={cn("inline-flex h-10 items-center rounded-lg px-4 text-[14px] font-semibold whitespace-nowrap", a === "cancel" ? "border border-v-red/40 bg-white text-v-red hover:bg-v-red-tint" : a === actions[0] ? "bg-v-deep text-white hover:bg-v-deep/90" : "border border-v-line bg-white text-ink hover:bg-v-panel")} data-testid={`desk-${a}`}>
            {DESK_ACTION_COPY[a].button}
          </button>
        ))}
      </div>
    );
  }
  const copy = DESK_ACTION_COPY[chosen];
  const needsNote = NOTE_REQUIRED.includes(chosen);
  return (
    <form action={act} className="rounded-xl border border-v-line bg-v-panel p-4" data-testid="desk-confirm">
      <input type="hidden" name="action" value={chosen} />
      <input type="hidden" name="expectedUpdatedAt" value={updatedAt} />
      <h4 className="text-[15px] font-bold">{copy.button}?</h4>
      <p className="mt-1 text-[13px] leading-relaxed text-ink-soft">{copy.effect}</p>
      {chosen === "approve" && warnings.length > 0 && (
        <ul className="mt-3 space-y-1 rounded-lg bg-v-orange-tint px-3 py-2 text-[13px] font-semibold text-v-rust">
          {warnings.map((w) => <li key={w}>{w}</li>)}
        </ul>
      )}
      {needsNote && (
        <>
          <label htmlFor={`desk-note-${orderId}`} className="mt-3 block text-[13px] font-semibold">{copy.note}</label>
          <textarea id={`desk-note-${orderId}`} name="note" rows={2} maxLength={DESK_NOTE_MAX} required defaultValue={state.values?.note ?? ""} className="mt-1.5 w-full rounded-lg border border-v-line bg-white px-3 py-2 text-[14px] outline-none focus:border-v-green" data-testid="desk-note" />
        </>
      )}
      {state.error && <p role="alert" className="mt-3 text-[13px] font-semibold text-v-red" data-testid="desk-error">{state.error}</p>}
      <div className="mt-4 flex flex-wrap gap-2">
        <button type="submit" disabled={busy} className={cn("inline-flex h-10 items-center rounded-lg px-4 text-[14px] font-semibold text-white disabled:opacity-60", chosen === "cancel" ? "bg-v-red" : "bg-v-deep")} data-testid="desk-submit">{busy ? "Saving…" : copy.button}</button>
        <button type="button" disabled={busy} onClick={() => setChosen(null)} className="inline-flex h-10 items-center rounded-lg border border-v-line bg-white px-4 text-[14px] font-semibold disabled:opacity-50">Back</button>
      </div>
    </form>
  );
}
