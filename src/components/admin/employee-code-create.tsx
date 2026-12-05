"use client";

import { Plus, X } from "lucide-react";
import { useActionState, useEffect, useRef, useState } from "react";
import { createEmployeeCodeAction } from "@/actions/orders";
import { type ActionState, idle, pick } from "@/actions/types";
import { Field, Notice, SubmitButton, TextInput } from "@/components/portal/form";

function Form({ onDone, onCancel }: { onDone: () => void; onCancel: () => void }) {
  const [state, act] = useActionState(async (prev: ActionState, fd: FormData) => {
    const result = await createEmployeeCodeAction(prev, fd);
    if (result.ok) onDone();
    return result;
  }, idle as ActionState);
  const e = state.errors ?? {};
  return (
    <form action={act} className="flex flex-col gap-4" data-testid="employee-code-form">
      {state.error && <Notice tone="error">{state.error}</Notice>}
      <Field label="Team member's name" name="name" error={e.name} required>
        <TextInput name="name" defaultValue={pick(state.values, "name", "")} placeholder="e.g. Suraj Prakash" maxLength={80} error={e.name} />
      </Field>
      <Field label="Code" name="code" error={e.code} required>
        <TextInput name="code" defaultValue={pick(state.values, "code", "")} placeholder="e.g. LOKY-SURAJ" maxLength={32} autoCapitalize="characters" autoComplete="off" spellCheck={false} className="font-mono uppercase" error={e.code} />
      </Field>
      <p className="text-[12.5px] text-ink-soft">3 to 32 capital letters, digits or hyphens. The code gives no discount; it only records who placed an order.</p>
      <div className="flex justify-end gap-3">
        <button type="button" onClick={onCancel} className="inline-flex h-11 items-center rounded-lg border border-v-line bg-white px-5 text-[14px] font-semibold hover:border-ink/40">Cancel</button>
        <SubmitButton pendingText="Adding…">Add code</SubmitButton>
      </div>
    </form>
  );
}

/** "Add employee code" button and its dialog. The new code shows in the list behind as soon as it is saved. */
export function EmployeeCodeCreate() {
  const [open, setOpen] = useState(false);
  const [formKey, setFormKey] = useState(0);
  const panel = useRef<HTMLDivElement>(null);
  const close = () => setOpen(false);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    document.addEventListener("keydown", onKey);
    const overflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    panel.current?.focus();
    return () => {
      document.removeEventListener("keydown", onKey);
      document.body.style.overflow = overflow;
    };
  }, [open]);

  return (
    <>
      <button type="button" onClick={() => { setFormKey((k) => k + 1); setOpen(true); }} className="btn-3d inline-flex h-11 items-center gap-2 rounded-lg bg-v-deep px-5 text-[14px] font-semibold whitespace-nowrap text-white" data-testid="new-employee-code">
        <Plus className="size-4" strokeWidth={2.6} /> Add employee code
      </button>
      {open && (
        <div className="anim-fade fixed inset-0 z-[1000] flex items-start justify-center overflow-y-auto bg-black/55 p-4 backdrop-blur-[2px] sm:items-center" onMouseDown={(e) => e.target === e.currentTarget && close()}>
          <div ref={panel} tabIndex={-1} role="dialog" aria-modal="true" aria-labelledby="employee-code-title" className="anim-pop my-auto w-full max-w-[480px] rounded-2xl bg-white shadow-[0_24px_60px_rgba(0,0,0,0.3)] outline-none" data-testid="employee-code-dialog">
            <div className="flex items-center justify-between gap-3 border-b border-v-line px-6 py-4">
              <h2 id="employee-code-title" className="text-[17px] font-bold">New employee code</h2>
              <button type="button" onClick={close} aria-label="Close" className="grid size-8 place-items-center rounded-full text-v-muted hover:bg-v-line hover:text-ink"><X className="size-4" /></button>
            </div>
            <div className="px-6 py-5"><Form key={formKey} onDone={close} onCancel={close} /></div>
          </div>
        </div>
      )}
    </>
  );
}
