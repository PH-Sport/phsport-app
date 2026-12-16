'use client';

import { useCallback, useEffect, useState } from 'react';
import { SegmentedControl } from 'mochi-ui';
import type { PortfolioPlayer } from '@/lib/utils/campograma';
import type { MarketPhPlayer } from '@/lib/utils/mercado';
import type { MarketFormEvents } from './editing';
import { MarketPlayerFormView } from './market-player-form';
import { PhAddFormView } from './ph-player-form';

type Origin = 'ph' | 'fuera';

const ORIGINS: { value: Origin; label: string }[] = [
  { value: 'ph', label: 'De PH' },
  { value: 'fuera', label: 'De fuera' },
];

const NONE: Record<Origin, boolean> = { ph: false, fuera: false };

interface AddPlayerFormProps extends MarketFormEvents {
  /** La cartera activa de PH. */
  portfolio: PortfolioPlayer[];
  /** Los de PH que ya están en el mercado: no se pueden poner otra vez. */
  listed: MarketPhPlayer[];
  portfolioUnavailable: boolean;
  /** Puesto en el mercado uno de PH: su id de la cartera. Se espera entero. */
  onSavedPh: (portfolioPlayerId: string) => Promise<void> | void;
  /** Dado de alta uno de fuera: su id. Se espera entero. */
  onSavedOutside: (id: string) => Promise<void> | void;
  onCancel: () => void;
}

/**
 * Añadir un jugador al Mercado, con un solo botón (Mario, 2026-12-15): aquí se elige si
 * es uno de PH, que ya está en la cartera, o uno nuevo de fuera.
 *
 * Los dos formularios están montados a la vez y solo se esconde el que no toca: cambiar
 * de uno a otro para mirar no borra lo que se llevara escrito. Por eso «hay algo sin
 * guardar» y «se está guardando» se juntan aquí antes de avisar a la página.
 */
export function AddPlayerFormView({
  portfolio,
  listed,
  portfolioUnavailable,
  onSavedPh,
  onSavedOutside,
  onCancel,
  onDirtyChange,
  onSavingChange,
}: AddPlayerFormProps) {
  const [origin, setOrigin] = useState<Origin>('ph');
  const [dirty, setDirty] = useState(NONE);
  const [saving, setSaving] = useState(NONE);
  const anyDirty = dirty.ph || dirty.fuera;
  const anySaving = saving.ph || saving.fuera;

  // Estables: los formularios avisan desde un efecto que depende de ellas.
  const onPhDirty = useCallback((v: boolean) => setDirty((d) => ({ ...d, ph: v })), []);
  const onOutsideDirty = useCallback((v: boolean) => setDirty((d) => ({ ...d, fuera: v })), []);
  const onPhSaving = useCallback((v: boolean) => setSaving((s) => ({ ...s, ph: v })), []);
  const onOutsideSaving = useCallback((v: boolean) => setSaving((s) => ({ ...s, fuera: v })), []);

  useEffect(() => {
    onDirtyChange?.(anyDirty);
  }, [anyDirty, onDirtyChange]);
  useEffect(() => {
    onSavingChange?.(anySaving);
  }, [anySaving, onSavingChange]);
  // Al irse (guardado, cancelado o cerrado) ya no hay nada pendiente.
  useEffect(() => () => onDirtyChange?.(false), [onDirtyChange]);
  useEffect(() => () => onSavingChange?.(false), [onSavingChange]);

  return (
    <div className="space-y-4">
      <SegmentedControl
        aria-label="De dónde es el jugador"
        className="w-full"
        // Mientras se guarda no se cambia: la escritura ya va en camino.
        options={ORIGINS.map((o) => ({ ...o, disabled: anySaving }))}
        value={origin}
        onValueChange={(v) => setOrigin(v as Origin)}
      />
      <div hidden={origin !== 'ph'}>
        <PhAddFormView
          portfolio={portfolio}
          listed={listed}
          portfolioUnavailable={portfolioUnavailable}
          onSaved={onSavedPh}
          onCancel={onCancel}
          onDirtyChange={onPhDirty}
          onSavingChange={onPhSaving}
        />
      </div>
      <div hidden={origin !== 'fuera'}>
        <MarketPlayerFormView
          player={null}
          onSaved={onSavedOutside}
          onCancel={onCancel}
          onDirtyChange={onOutsideDirty}
          onSavingChange={onOutsideSaving}
        />
      </div>
    </div>
  );
}
