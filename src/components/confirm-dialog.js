"use client";

import { useState } from "react";
import { AlertTriangle, Loader2 } from "lucide-react";
import { Modal } from "@/components/motion";
import { IconTile, buttonClass } from "@/components/ui";

/**
 * A confirmation dialog in place of the browser's confirm().
 * `onConfirm` may be async; the dialog shows a spinner until it settles, then closes.
 * `items` lists what will be removed.
 */
export function ConfirmDialog({ open, onClose, title, body, items = [], confirmLabel = "Delete", tone = "danger", onConfirm }) {
  const [busy, setBusy] = useState(false);
  const run = async () => {
    setBusy(true);
    try {
      await onConfirm?.();
    } finally {
      setBusy(false);
      onClose();
    }
  };
  return (
    <Modal open={open} onClose={busy ? () => {} : onClose} title={title} size="sm">
      <div className="flex flex-col gap-4">
        <div className="flex items-start gap-3">
          <IconTile icon={AlertTriangle} tone={tone === "danger" ? "rose" : "peach"} size="sm" />
          <p className="pt-1.5 text-[14px] leading-relaxed text-ink-soft">{body}</p>
        </div>
        {items.length ? (
          <ul className="flex flex-col gap-1.5 rounded-2xl bg-surface-3 px-4 py-3 text-[13px] text-ink-soft">
            {items.map((it) => (
              <li key={it} className="flex items-start gap-2">
                <span className="mt-[7px] size-1.5 shrink-0 rounded-full bg-bad" aria-hidden />
                {it}
              </li>
            ))}
          </ul>
        ) : null}
        <div className="grid grid-cols-2 gap-2">
          <button type="button" onClick={onClose} disabled={busy} className={buttonClass("outline", "lg")}>
            Cancel
          </button>
          <button type="button" onClick={run} disabled={busy} className={buttonClass(tone === "danger" ? "danger" : "ink", "lg")}>
            {busy ? <Loader2 size={18} className="animate-spin" /> : null}
            {confirmLabel}
          </button>
        </div>
      </div>
    </Modal>
  );
}
