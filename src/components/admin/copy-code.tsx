"use client";

import { Check, Copy } from "lucide-react";
import { useState } from "react";

/** A voucher code with a copy button, for sending the code to the advertiser. */
export function CopyCode({ code }: { code: string }) {
  const [copied, setCopied] = useState(false);
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(code);
    } catch {
      // clipboard blocked (older browser or insecure page): fall back to a temporary selection
      const el = document.createElement("textarea");
      el.value = code;
      el.style.position = "fixed";
      el.style.opacity = "0";
      document.body.appendChild(el);
      el.select();
      document.execCommand("copy");
      el.remove();
    }
    setCopied(true);
    setTimeout(() => setCopied(false), 1600);
  };
  return (
    <span className="inline-flex items-center gap-1.5">
      <code className="rounded-md border border-dashed border-v-deep/40 bg-v-chip/60 px-2 py-1 font-mono text-[13px] font-bold tracking-wide whitespace-nowrap text-v-deep" data-testid="voucher-code">{code}</code>
      <button type="button" onClick={copy} aria-label={`Copy voucher code ${code}`} title="Copy code" className="inline-flex h-7 items-center gap-1 rounded-md border border-v-line bg-white px-2 text-[12px] font-semibold whitespace-nowrap text-ink hover:border-v-deep hover:text-v-deep" data-testid="copy-code">
        {copied ? <><Check className="size-3.5 text-v-deep" strokeWidth={3} /> Copied</> : <><Copy className="size-3.5" /> Copy</>}
      </button>
    </span>
  );
}
