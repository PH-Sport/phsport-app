'use client';

import { useState } from 'react';
import { Button, Dialog } from 'mochi-ui';

export type ConfirmDialogVariant = 'danger' | 'warning' | 'info';

interface ConfirmDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onConfirm: () => void;
  title: string;
  description?: string;
  confirmLabel?: string;
  cancelLabel?: string;
  /** `danger`, para lo que no se deshace: el botón va en rojo. */
  variant?: ConfirmDialogVariant;
  loading?: boolean;
}

/**
 * La pregunta antes de hacer algo. Es una ventana de Mochi y va encima de otra de Mochi
 * sin problema; encima de una de Radix, no (`.claude/rules/componentes-ui.md`).
 */
export function ConfirmDialog({
  open,
  onOpenChange,
  onConfirm,
  title,
  description,
  confirmLabel = 'Confirmar',
  cancelLabel = 'Cancelar',
  variant = 'danger',
  loading = false,
}: ConfirmDialogProps) {
  // Mientras se cierra enseña lo que preguntaba: quien la abre ya ha soltado sus datos.
  const asked = { title, description, confirmLabel, cancelLabel, variant };
  const [last, setLast] = useState(asked);
  if (open && (Object.keys(asked) as (keyof typeof asked)[]).some((k) => asked[k] !== last[k])) {
    setLast(asked);
  }
  const shown = open ? asked : last;

  return (
    <Dialog
      open={open}
      onOpenChange={onOpenChange}
      role="alertdialog"
      dismissible={!loading}
      title={shown.title}
      description={shown.description}
      actions={
        <>
          <Button variant="surface" onClick={() => onOpenChange(false)} disabled={loading}>
            {shown.cancelLabel}
          </Button>
          <Button
            variant={shown.variant === 'danger' ? 'danger' : 'accent'}
            onClick={onConfirm}
            status={loading ? 'loading' : 'idle'}
            loadingLabel="Procesando"
          >
            {shown.confirmLabel}
          </Button>
        </>
      }
    />
  );
}
