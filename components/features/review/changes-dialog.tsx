'use client';

import { useState } from 'react';
import { Loader2 } from 'lucide-react';
import { Dialog, DialogContent, DialogDescription, DialogTitle } from '@/components/ui/dialog';
import { Textarea } from '@/components/ui/textarea';
import { REVIEW_REASONS, REVIEW_REASON_LABELS, type ReviewReason } from '@/lib/utils/review';
import { cn } from '@/lib/utils';

/**
 * Pedir cambios. El motivo es opcional (decisión de Mario): se puede mandar sin
 * marcar nada. Los tres botones son lo que tumba un diseño casi siempre, para no
 * tener que escribirlo cada vez.
 */
export function ChangesDialog({
  open,
  onOpenChange,
  designTitle,
  submitting,
  onSubmit,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  designTitle: string;
  submitting: boolean;
  onSubmit: (reasons: ReviewReason[], note: string) => void;
}) {
  const [reasons, setReasons] = useState<ReviewReason[]>([]);
  const [note, setNote] = useState('');

  const reset = () => {
    setReasons([]);
    setNote('');
  };

  const toggle = (r: ReviewReason) =>
    setReasons((prev) => (prev.includes(r) ? prev.filter((x) => x !== r) : [...prev, r]));

  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        if (!next) reset();
        onOpenChange(next);
      }}
    >
      <DialogContent mobileSheet className="max-w-md">
        <DialogTitle>Pedir cambios</DialogTitle>
        <DialogDescription className="mt-1">
          «{designTitle}» vuelve a su diseñador. El motivo es opcional.
        </DialogDescription>

        <div className="mt-5 flex flex-wrap gap-2">
          {REVIEW_REASONS.map((r) => {
            const on = reasons.includes(r);
            return (
              <button
                key={r}
                type="button"
                aria-pressed={on}
                onClick={() => toggle(r)}
                className={cn(
                  'h-10 rounded-full border px-4 text-sm font-medium transition-colors md:h-9',
                  on
                    ? 'border-status-warning/50 bg-status-warning/10 text-foreground'
                    : 'border-border bg-background text-muted-foreground hover:text-foreground'
                )}
              >
                {REVIEW_REASON_LABELS[r]}
              </button>
            );
          })}
        </div>

        <Textarea
          className="mt-4"
          rows={3}
          maxLength={1000}
          value={note}
          onChange={(e) => setNote(e.target.value)}
          placeholder="Qué cambiarías (opcional)"
        />

        <div className="mt-5 grid grid-cols-2 gap-2">
          <button
            type="button"
            onClick={() => onOpenChange(false)}
            className="flex h-11 items-center justify-center rounded-xl border border-border text-sm font-medium transition-colors hover:bg-muted/40"
          >
            Cancelar
          </button>
          <button
            type="button"
            disabled={submitting}
            onClick={() => onSubmit(reasons, note)}
            className="flex h-11 items-center justify-center gap-2 rounded-xl bg-status-warning text-sm font-semibold text-white transition-opacity hover:opacity-90 disabled:opacity-60"
          >
            {submitting && <Loader2 className="h-4 w-4 animate-spin" />}
            Pedir cambios
          </button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
