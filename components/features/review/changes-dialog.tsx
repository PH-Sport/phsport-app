'use client';

import { useState, type RefObject } from 'react';
import { Button, Dialog, TextArea, ToggleGroup } from 'mochi-ui';
import { REVIEW_REASONS, REVIEW_REASON_LABELS, type ReviewReason } from '@/lib/utils/review';

const REASON_OPTIONS = REVIEW_REASONS.map((r) => ({ value: r, label: REVIEW_REASON_LABELS[r] }));

/**
 * Pedir cambios. El motivo es opcional (decisión de Mario): se puede mandar sin
 * marcar nada. Los tres botones son lo que tumba un diseño casi siempre, para no
 * tener que escribirlo cada vez.
 *
 * Todo es de Mochi: la ventana (en el móvil sube como hoja y en el ordenador crece
 * desde el botón «Pedir cambios»), los motivos y la nota.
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
          {/* La acción de la ventana, en el acento: el negro de Mochi aquí sería carbón
              (fase A), y la acción principal va en dorado en toda la app. */}
          <Button
            variant="accent"
            status={submitting ? 'loading' : 'idle'}
            loadingLabel="Enviando"
            onClick={() => onSubmit(reasons, note)}
          >
            Pedir cambios
          </Button>
        </>
      }
    >
      <ToggleGroup
        aria-label="Motivos"
        options={REASON_OPTIONS}
        value={reasons}
        onValueChange={(next) => setReasons(next as ReviewReason[])}
      />

      <TextArea
        className="mt-4"
        label="Qué cambiarías (opcional)"
        maxLength={1000}
        value={note}
        onValueChange={setNote}
      />
    </Dialog>
  );
}
