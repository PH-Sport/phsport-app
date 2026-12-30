'use client';

import { Plus } from 'lucide-react';
import { PresenceGroup } from 'mochi-ui';

import { isOutsideWeek } from '@/lib/utils/design-form';
import type { DesignCard } from '@/lib/utils/design-cards';
import type { Designer } from '@/lib/hooks/use-designers';
import { DesignCardItem } from './design-card-item';

/** El taller propiamente dicho: cada tarjeta se abre y se edita aquí. */
export interface CardsPanelProps {
  cards: DesignCard[];
  openId: string | null;
  designers: Designer[];
  loadingDesigners: boolean;
  activeWeekStart?: Date;
  activeWeekEnd?: Date;
  onToggle: (id: string) => void;
  onChange: (id: string, patch: Partial<DesignCard>) => void;
  onRemove: (id: string) => void;
  onAdd: () => void;
}

export function CardsPanel({
  cards,
  openId,
  designers,
  loadingDesigners,
  activeWeekStart,
  activeWeekEnd,
  onToggle,
  onChange,
  onRemove,
  onAdd,
}: CardsPanelProps) {
  return (
    <div>
      {/* La separación va dentro de cada una y no entre ellas: así su hueco se cierra entero
          al quitarla, sin un salto al final. */}
      <PresenceGroup>
        {cards.map((card, index) => (
          <div key={card.id} className="pb-3">
            <DesignCardItem
              card={card}
              index={index + 1}
              open={openId === card.id}
              onToggle={() => onToggle(card.id)}
              onChange={(patch) => onChange(card.id, patch)}
              onRemove={() => onRemove(card.id)}
              canRemove={cards.length > 1}
              designers={designers}
              loadingDesigners={loadingDesigners}
              outsideWeek={isOutsideWeek(card.deadline_at, activeWeekStart, activeWeekEnd)}
            />
          </div>
        ))}
      </PresenceGroup>

      <button
        type="button"
        onClick={onAdd}
        className="flex min-h-11 w-full items-center justify-center gap-2 rounded-nested border border-dashed border-border py-3 text-sm text-muted-foreground transition-colors hover:border-foreground/30 hover:text-foreground"
      >
        <Plus className="h-4 w-4" />
        Añadir diseño
      </button>
    </div>
  );
}
