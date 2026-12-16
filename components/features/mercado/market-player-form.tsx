'use client';

import { Select, TextArea, TextField } from 'mochi-ui';
import { createMarketPlayer, updateMarketPlayer } from '@/lib/services/market';
import {
  changedFields,
  EMPTY_MARKET_PLAYER_FORM,
  FOOT_LABEL,
  fromMarketPlayer,
  toMarketPlayerWrite,
  validateMarketPlayerForm,
  type Foot,
  type MarketPlayer,
  type MarketPlayerForm,
} from '@/lib/utils/mercado';
import { FormActions, PositionChecks, useMarketForm, type MarketFormEvents } from './editing';

/** Con un valor vacío el desplegable parece sin rellenar: este es «Sin datos aún» en el pie. */
const NO_FOOT = 'sin-datos';
const FEET: Foot[] = ['right', 'left', 'both'];

interface MarketPlayerFormProps extends MarketFormEvents {
  /** Nulo: alta. */
  player: MarketPlayer | null;
  /** Lo que haya que hacer tras guardar (recargar y abrir el jugador). Se espera entero. */
  onSaved: (id: string) => Promise<void> | void;
  onCancel: () => void;
}

/**
 * Alta y edición de un jugador de fuera. Obligatorio, el nombre y al menos una
 * posición; lo que cambia a menudo, como el contrato, va en «Anotaciones» (spec).
 */
export function MarketPlayerFormView({ player, onSaved, onCancel, onDirtyChange, onSavingChange }: MarketPlayerFormProps) {
  const { form, initial, set, errors, setErrors, saving, persist } = useMarketForm<MarketPlayerForm>(
    () => (player ? fromMarketPlayer(player) : EMPTY_MARKET_PLAYER_FORM),
    { onDirtyChange, onSavingChange }
  );

  const save = async () => {
    const found = validateMarketPlayerForm(form);
    setErrors(found);
    if (Object.keys(found).length > 0) return;
    const write = toMarketPlayerWrite(form);
    if (!player) {
      await persist(() => createMarketPlayer(write), { success: 'Jugador dado de alta', onSaved });
      return;
    }
    // Solo lo tocado: el resto puede haberlo guardado otro con este formulario abierto.
    const changes = changedFields(toMarketPlayerWrite(initial), write);
    if (Object.keys(changes).length === 0) {
      // Sin cambios no hay nada que escribir ni que recargar: se vuelve como con
      // «Cancelar». Recargar abría una espera en la que cerrar no estaba bloqueado, y al
      // acabar la hoja se volvía a abrir sola (Minor 2 de la revisión de la tarea 7b).
      onCancel();
      return;
    }
    await persist(() => updateMarketPlayer(player.id, changes), { success: 'Cambios guardados', onSaved });
  };

  return (
    <form
      data-market-player-form
      className="space-y-3"
      onSubmit={(e) => {
        e.preventDefault();
        void save();
      }}
    >
      <TextField
        label="Nombre"
        value={form.name}
        onValueChange={(v) => set('name', v)}
        autoComplete="off"
        error={errors.name}
      />

      <PositionChecks
        id="fuera-positions"
        legend="Posiciones"
        value={form.positions}
        onChange={(positions) => set('positions', positions)}
        error={errors.positions}
      />

      <div className="grid grid-cols-2 items-start gap-3">
        <TextField
          label="Año"
          value={form.birthYear}
          onValueChange={(v) => set('birthYear', v)}
          inputMode="numeric"
          maxLength={4}
          placeholder="2004"
          error={errors.birthYear}
        />
        <TextField
          label="Altura (cm)"
          value={form.heightCm}
          onValueChange={(v) => set('heightCm', v)}
          inputMode="numeric"
          maxLength={3}
          placeholder="180"
          error={errors.heightCm}
        />
      </div>

      <Select
        label="Pie"
        value={form.foot || NO_FOOT}
        onValueChange={(v) => set('foot', v === NO_FOOT ? '' : (v as Foot))}
        options={[{ value: NO_FOOT, label: 'Sin datos aún' }, ...FEET.map((f) => ({ value: f, label: FOOT_LABEL[f] }))]}
      />

      <TextField
        label="Club actual"
        value={form.currentClub}
        onValueChange={(v) => set('currentClub', v)}
        autoComplete="off"
        placeholder="Sin datos aún"
      />

      <TextField
        label="Quién lo lleva"
        value={form.agent}
        onValueChange={(v) => set('agent', v)}
        autoComplete="off"
        placeholder="Sin datos aún"
      />

      {/* El tope es el de la base (058): así nunca llega a rechazarlo. */}
      <TextArea label="Anotaciones" value={form.notes} onValueChange={(v) => set('notes', v)} maxLength={2000} />

      <FormActions editing={player !== null} saving={saving} onCancel={onCancel} />
    </form>
  );
}
