'use client';

import { useState } from 'react';
import { toast } from '@/components/ui/toast';
import type { Design } from '@/lib/types/design';
import {
  type DesignCard,
  isCardValid,
  cardToBulkPayload,
  effectiveTitle,
} from '@/lib/utils/design-cards';

interface UseDesignSubmitParams {
  design?: Design | null;
  cards: DesignCard[];
  /** Tras crear o guardar bien: refrescar y cerrar. Al editar, con el diseño ya guardado. */
  onSuccess: (saved?: Design) => void;
}

const ONE_HOUR_MS = 60 * 60 * 1000;

export function useDesignSubmit({ design, cards, onSuccess }: UseDesignSubmitParams) {
  const [loading, setLoading] = useState(false);
  const isEditMode = !!design;

  const submit = async () => {
    setLoading(true);

    try {
      let saved: Design | undefined;
      if (isEditMode && design) {
        const card = cards[0];

        if (!card.deadline_at) {
          toast.error('Selecciona una fecha de entrega');
          setLoading(false);
          return;
        }

        if (!isCardValid(card)) {
          toast.error(
            'Falta el tipo, el jugador o la fecha. En un matchday, también los equipos.'
          );
          setLoading(false);
          return;
        }

        const deadline = card.deadline_at;
        const isMatchday = card.type === 'matchday';
        const response = await fetch(`/api/designs/${design.id}`, {
          method: 'PUT',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            type: card.type ?? 'matchday',
            title: effectiveTitle(card) || card.player.trim(),
            player: card.player.trim(),
            match_home: isMatchday ? card.match_home : null,
            match_away: isMatchday ? card.match_away : null,
            folder_url: card.folder_url.trim() || null,
            deadline_at: deadline.toISOString(),
            designer_id: card.designer_id || null,
            details: card.details.trim() || null,
          }),
        });

        if (!response.ok) {
          const error = await response.json();
          throw new Error(error.error || 'No se ha podido guardar el diseño');
        }

        saved = (await response.json()) as Design;
        toast.success('Diseño actualizado');
      } else {
        const validCards = cards.filter(isCardValid);
        if (validCards.length === 0) {
          toast.error('Añade al menos un diseño completo');
          setLoading(false);
          return;
        }

        const oneHourAgo = new Date(Date.now() - ONE_HOUR_MS);
        for (const card of validCards) {
          if (card.deadline_at && card.deadline_at < oneHourAgo) {
            toast.error(`"${effectiveTitle(card) || card.player}": la fecha no puede ser tan antigua`);
            setLoading(false);
            return;
          }
        }

        const response = await fetch('/api/designs/bulk', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            designs: validCards.map(cardToBulkPayload),
          }),
        });

        if (!response.ok) {
          const error = await response.json();
          throw new Error(error.error || 'No se han podido crear los diseños');
        }

        const result = await response.json();
        toast.success(
          `${result.created} diseño${result.created !== 1 ? 's' : ''} creado${result.created !== 1 ? 's' : ''}`
        );
      }

      onSuccess(saved);
    } catch (error: unknown) {
      toast.error(error instanceof Error ? error.message : 'No se han podido guardar los datos');
    } finally {
      setLoading(false);
    }
  };

  return { loading, submit };
}
