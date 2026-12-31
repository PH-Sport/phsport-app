'use client';

/**
 * Entregar, deshacer y volver a pendiente, igual desde cualquier pantalla. Antes
 * Mi semana y la ficha lo hacían cada una a su manera y con palabras distintas
 * («Entregada» / «Entregado», «Volver atrás» / «Sí, cambiar»): punto 2 de «Lo
 * común» en la auditoría del 2026-12-02.
 *
 * Criterio 2 del plan de Mochi (2026-12-01): entregar no pregunta, y
 * el aviso trae «Deshacer»; volver a pendiente sí pregunta, porque deshace trabajo
 * dado por hecho y no tiene un «Deshacer» a mano.
 *
 * Cómo se escribe y qué se refresca lo pone cada pantalla (`write`): la ficha lo
 * hace optimista y la Semana de quien diseña marca la fila que está esperando.
 */

import { toast } from '@/components/ui/toast';
import type { Design, DesignStatus } from '@/lib/types/design';
import { getDesignName } from '@/lib/utils/design-list';
import { reviewAfterDelivery, type ReviewStatus } from '@/lib/utils/review';
import {
  DESIGN_STATUS_COPY as COPY,
  backToPendingQuestion,
} from '@/lib/utils/design-status-copy';

/**
 * `reviewSeen` va solo al entregar sin revisión, y dice cuál se veía: el servidor la quita si
 * sigue siendo esa. Sin él, la revisión no se toca.
 */
export async function patchDesignStatus(id: string, status: DesignStatus, reviewSeen?: ReviewStatus | null): Promise<void> {
  const response = await fetch(`/api/designs/${id}/status`, {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ status, review_seen: reviewSeen }),
  });
  if (response.status === 409) throw new Error(COPY.changed);
  if (!response.ok) throw new Error(COPY.failed);
}

interface DesignStatusChangeOptions {
  confirm: (question: ReturnType<typeof backToPendingQuestion>) => Promise<boolean>;
  /** Escribe el estado y refresca lo que enseñe la pantalla. Si falla, lanza. */
  write: (design: Design, status: DesignStatus) => Promise<void>;
  /** Después de «Deshacer», para refrescar la pantalla. */
  onUndone: () => void;
}

export function useDesignStatusChange({ confirm, write, onUndone }: DesignStatusChangeOptions) {
  const tryWrite = async (design: Design, status: DesignStatus) => {
    try {
      await write(design, status);
      return true;
    } catch (err: unknown) {
      toast.error(err instanceof Error ? err.message : COPY.failed);
      return false;
    }
  };

  // «Deshacer» va contra el diseño de entonces, no contra el que esté abierto al
  // pulsarlo: por eso escribe directamente y después pide refrescar.
  const deliver = async (design: Design): Promise<boolean> => {
    if (!(await tryWrite(design, 'DELIVERED'))) return false;
    // Deshacer lo dejaría pendiente, sin la revisión que tenía: no sería volver a como estaba.
    if (design.status === 'DELIVERED' || (design.review_status ?? null) !== reviewAfterDelivery(design.review_status)) {
      toast.success(COPY.delivered);
      return true;
    }
    toast.success(COPY.delivered, {
      action: {
        label: COPY.undo,
        onClick: () => {
          patchDesignStatus(design.id, 'BACKLOG')
            .then(() => {
              onUndone();
              toast.success(COPY.backToPending);
            })
            .catch(() => toast.error(COPY.undoFailed));
        },
      },
    });
    return true;
  };

  const backToPending = async (design: Design) => {
    if (!(await confirm(backToPendingQuestion(getDesignName(design))))) return;
    if (await tryWrite(design, 'BACKLOG')) toast.success(COPY.backToPending);
  };

  return { deliver, backToPending };
}
