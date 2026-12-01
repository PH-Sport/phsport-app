'use client';

import { useState, type RefObject } from 'react';
import { Button, Dialog } from 'mochi-ui';
import { Textarea } from '@/components/ui/textarea';
import { REVIEW_REASONS, REVIEW_REASON_LABELS, type ReviewReason } from '@/lib/utils/review';
import { cn } from '@/lib/utils';

/**
 * Pedir cambios. El motivo es opcional (decisión de Mario): se puede mandar sin
 * marcar nada. Los tres botones son lo que tumba un diseño casi siempre, para no
 * tener que escribirlo cada vez.
 *
 * Es la ventana de Mochi: en el móvil sube como hoja y en el ordenador crece desde
 * el botón «Pedir cambios». Los motivos y la nota siguen siendo piezas de la app
 * hasta que Mochi traiga las suyas (su 0.4.0, pendiente 14 del estado).
 */
export function ChangesDialog({
  open,
  session,
  onOpenChange,
  origin,
  designTitle,
  submitting,
  onSubmit,
}: {
  open: boolean;
  /** Cambia en cada apertura: la ventana empieza en blanco cada vez. */
  session: number;
  onOpenChange: (open: boolean) => void;
  /** El botón desde el que crece la ventana y al que vuelve el foco. */
  origin: RefObject<HTMLElement | null>;
  designTitle: string;
  submitting: boolean;
  onSubmit: (reasons: ReviewReason[], note: string) => void;
}) {
  const [reasons, setReasons] = useState<ReviewReason[]>([]);
  const [note, setNote] = useState('');

  // Se vacía al abrir y no al cerrar: vaciarla al cerrar se vería durante la
  // animación de salida. Se hace en el render y no en un efecto para que la
  // ventana no nazca ni un fotograma con lo de la vez anterior.
  const [seenSession, setSeenSession] = useState(session);
  if (session !== seenSession) {
    setSeenSession(session);
    setReasons([]);
    setNote('');
  }

  const toggle = (r: ReviewReason) =>
    setReasons((prev) => (prev.includes(r) ? prev.filter((x) => x !== r) : [...prev, r]));

  return (
    <Dialog
      open={open}
      onOpenChange={onOpenChange}
      origin={origin}
      width={440}
      title="Pedir cambios"
      description={`«${designTitle}» vuelve a su diseñador. El motivo es opcional.`}
      actions={
        <>
          <Button variant="surface" disabled={submitting} onClick={() => onOpenChange(false)}>
            Cancelar
          </Button>
          <Button
            status={submitting ? 'loading' : 'idle'}
            loadingLabel="Enviando"
            onClick={() => onSubmit(reasons, note)}
          >
            Pedir cambios
          </Button>
        </>
      }
    >
      <div className="flex flex-wrap gap-2">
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
    </Dialog>
  );
}
