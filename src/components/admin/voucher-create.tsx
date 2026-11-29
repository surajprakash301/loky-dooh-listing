"use client";

import { CheckCircle2, Plus, X } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { CopyCode } from "@/components/admin/copy-code";
import { VoucherForm } from "@/components/admin/voucher-form";

/**
 * "Create voucher" button and its dialog. The form lives in the dialog; once the voucher is saved the dialog
 * shows the new code to copy, and the list behind it already includes the voucher.
 */
export function VoucherCreate() {
  const [open, setOpen] = useState(false);
  const [created, setCreated] = useState<string | null>(null);
  // a new key gives a blank form each time the dialog opens or "Create another" is pressed
  const [formKey, setFormKey] = useState(0);
  const panel = useRef<HTMLDivElement>(null);

  const show = () => {
    setCreated(null);
    setFormKey((k) => k + 1);
    setOpen(true);
  };
  const close = () => setOpen(false);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    document.addEventListener("keydown", onKey);
    const overflow = document.body.style.overflow;
    document.body.style.overflow = "hidden"; // the page behind does not scroll while the dialog is open
    panel.current?.focus();
    return () => {
      document.removeEventListener("keydown", onKey);
      document.body.style.overflow = overflow;
    };
  }, [open]);

  return (
    <>
      <button type="button" onClick={show} className="btn-3d inline-flex h-11 items-center gap-2 rounded-lg bg-v-deep px-5 text-[14px] font-semibold whitespace-nowrap text-white" data-testid="new-voucher">
        <Plus className="size-4" strokeWidth={2.6} /> Create voucher
      </button>
      {open && (
        <div className="anim-fade fixed inset-0 z-[1000] flex items-start justify-center overflow-y-auto bg-black/55 p-4 backdrop-blur-[2px] sm:items-center" onMouseDown={(e) => e.target === e.currentTarget && close()}>
          <div ref={panel} tabIndex={-1} role="dialog" aria-modal="true" aria-labelledby="voucher-dialog-title" className="anim-pop my-auto w-full max-w-[520px] rounded-2xl bg-white shadow-[0_24px_60px_rgba(0,0,0,0.3)] outline-none" data-testid="voucher-dialog">
            <div className="flex items-center justify-between gap-3 border-b border-v-line px-6 py-4">
              <h2 id="voucher-dialog-title" className="text-[17px] font-bold">{created ? "Voucher created" : "New voucher"}</h2>
              <button type="button" onClick={close} aria-label="Close" className="grid size-8 place-items-center rounded-full text-v-muted hover:bg-v-line hover:text-ink">
                <X className="size-4" />
              </button>
            </div>
            <div className="px-6 py-5">
              {created ? (
                <div className="flex flex-col items-center gap-3 py-2 text-center" data-testid="voucher-created">
                  <CheckCircle2 className="size-11 text-v-deep" strokeWidth={1.8} />
                  <p className="text-[14px] text-ink-soft">Send this code to the advertiser. Only they can use it, and only once.</p>
                  <CopyCode code={created} />
                  <p className="text-[12.5px] text-v-muted">It is now in the voucher list, where you can copy it again any time.</p>
                  <div className="mt-2 flex flex-wrap justify-center gap-3">
                    <button type="button" onClick={show} className="inline-flex h-11 items-center rounded-lg border border-v-line bg-white px-5 text-[14px] font-semibold whitespace-nowrap hover:border-ink/40">Create another</button>
                    <button type="button" onClick={close} className="btn-3d inline-flex h-11 items-center rounded-lg bg-v-deep px-6 text-[14px] font-semibold text-white" data-testid="voucher-done">Done</button>
                  </div>
                </div>
              ) : (
                <VoucherForm key={formKey} onCreated={setCreated} onCancel={close} />
              )}
            </div>
          </div>
        </div>
      )}
    </>
  );
}
