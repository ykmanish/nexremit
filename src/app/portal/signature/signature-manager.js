"use client";

import toast from "react-hot-toast";
import { useActionState, useState } from "react";
import { Loader2, PenLine, ShieldCheck, Signature, Trash2 } from "lucide-react";
import { deleteSignature, saveSignature } from "@/app/actions/portal";
import { ConfirmDialog } from "@/components/confirm-dialog";
import { SignaturePad, SignaturePreview } from "@/components/signature-pad";
import { Button, Card, EmptyState, Field, buttonClass } from "@/components/ui";

const savedOn = (iso) =>
  new Intl.DateTimeFormat("en-IN", { day: "numeric", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit" }).format(new Date(iso));

/** Draw and save a signature. `onDone` runs after a successful save; `onCancel` shows a Cancel button. */
function DrawForm({ replacing, onDone, onCancel }) {
  const [signature, setSignature] = useState("");
  const [state, action, pending] = useActionState(async (prev, fd) => {
    const res = await saveSignature(prev, fd);
    if (res?.ok) {
      toast.success(replacing ? "Signature updated" : "Signature saved");
      onDone?.();
    }
    return res;
  }, null);
  const error = state?.errors?.signature;

  return (
    <form action={action} className="flex flex-col gap-4" noValidate>
      <input type="hidden" name="signature" value={signature} />
      <Field label={replacing ? "Your new signature" : "Draw your signature"} error={error} hint="Use a finger, a stylus or your mouse.">
        <SignaturePad onChange={setSignature} invalid={Boolean(error)} />
      </Field>
      <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
        {onCancel ? (
          <Button variant="ghost" onClick={onCancel} disabled={pending}>
            Cancel
          </Button>
        ) : null}
        <button type="submit" disabled={pending || !signature} className={buttonClass("ink")}>
          {pending ? <Loader2 size={16} className="animate-spin" /> : <ShieldCheck size={16} />}
          {replacing ? "Save new signature" : "Save signature"}
        </button>
      </div>
    </form>
  );
}

export function SignatureManager({ saved, name }) {
  const [drawing, setDrawing] = useState(false);
  const [confirmRemove, setConfirmRemove] = useState(false);

  return (
    <div className="flex flex-col gap-4">
      <div>
        <p className="text-[13px] text-muted">Used on every document you sign</p>
        <h1 className="font-display text-[30px] leading-tight tracking-[-0.02em] text-ink sm:text-[36px]">My signature</h1>
      </div>

      <Card className="p-5 sm:p-7">
        {saved && !drawing ? (
          <div className="flex flex-col gap-4">
            <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
              <h2 className="font-display text-[20px] leading-tight text-ink">{name}</h2>
              <p className="text-[12px] text-muted">Saved {savedOn(saved.saved_at)}</p>
            </div>
            <SignaturePreview image={saved.image} />
            <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
              <Button variant="ghost" onClick={() => setConfirmRemove(true)} className="text-bad hover:bg-bad-bg hover:text-bad">
                <Trash2 size={15} /> Remove
              </Button>
              <Button variant="outline" onClick={() => setDrawing(true)}>
                <PenLine size={15} /> Draw a new one
              </Button>
            </div>
          </div>
        ) : saved ? (
          <DrawForm replacing onDone={() => setDrawing(false)} onCancel={() => setDrawing(false)} />
        ) : (
          <div className="flex flex-col gap-5">
            <EmptyState
              icon={Signature}
              title="No saved signature yet"
              body="Draw it once here. Every payout or investment record you open to sign then has it filled in."
              className="py-2"
            />
            <DrawForm />
          </div>
        )}
      </Card>

      <p className="px-1 text-[12px] leading-relaxed text-muted">
        Each document still asks you to check it and tick to confirm before it&apos;s signed. Changing or removing your saved
        signature doesn&apos;t touch documents you&apos;ve already signed: they keep the signature they were sealed with.
      </p>

      <ConfirmDialog
        open={confirmRemove}
        onClose={() => setConfirmRemove(false)}
        title="Remove your saved signature?"
        body="You'll draw your signature again on the next document. Documents you've already signed stay as they are."
        confirmLabel="Remove"
        onConfirm={async () => {
          const res = await deleteSignature();
          if (res?.ok) toast.success("Saved signature removed");
        }}
      />
    </div>
  );
}
