'use client';

import { Input } from '@/components/ui/input';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Textarea } from '@/components/ui/textarea';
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
import { FormActions, FormField, invalidProps, PositionChecks, useMarketForm, type MarketFormEvents } from './editing';

/** Radix no admite un valor vacío en un Select: este es «sin datos» en el pie. */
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
      className="mt-4 space-y-4"
      onSubmit={(e) => {
        e.preventDefault();
        void save();
      }}
    >
      <FormField id="fuera-name" label="Nombre" error={errors.name}>
        <Input
          id="fuera-name"
          value={form.name}
          onChange={(e) => set('name', e.target.value)}
          autoComplete="off"
          {...invalidProps('fuera-name', errors.name)}
        />
      </FormField>

      <PositionChecks
        id="fuera-positions"
        legend="Posiciones"
        value={form.positions}
        onChange={(positions) => set('positions', positions)}
        error={errors.positions}
      />

      <div className="grid grid-cols-[5.5rem_minmax(0,1fr)_6rem] gap-3">
        <FormField id="fuera-birthYear" label="Año" error={errors.birthYear}>
          <Input
            id="fuera-birthYear"
            value={form.birthYear}
            onChange={(e) => set('birthYear', e.target.value)}
            inputMode="numeric"
            maxLength={4}
            placeholder="2004"
            {...invalidProps('fuera-birthYear', errors.birthYear)}
          />
        </FormField>
        <FormField id="fuera-foot" label="Pie">
          <Select value={form.foot || NO_FOOT} onValueChange={(v) => set('foot', v === NO_FOOT ? '' : (v as Foot))}>
            <SelectTrigger id="fuera-foot" aria-label="Pie">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value={NO_FOOT}>Sin datos aún</SelectItem>
              {FEET.map((f) => (
                <SelectItem key={f} value={f}>
                  {FOOT_LABEL[f]}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </FormField>
        <FormField id="fuera-heightCm" label="Altura (cm)" error={errors.heightCm}>
          <Input
            id="fuera-heightCm"
            value={form.heightCm}
            onChange={(e) => set('heightCm', e.target.value)}
            inputMode="numeric"
            maxLength={3}
            placeholder="180"
            {...invalidProps('fuera-heightCm', errors.heightCm)}
          />
        </FormField>
      </div>

      <FormField id="fuera-currentClub" label="Club actual">
        <Input
          id="fuera-currentClub"
          value={form.currentClub}
          onChange={(e) => set('currentClub', e.target.value)}
          autoComplete="off"
          placeholder="Sin datos aún"
        />
      </FormField>

      <FormField id="fuera-agent" label="Quién lo lleva">
        <Input
          id="fuera-agent"
          value={form.agent}
          onChange={(e) => set('agent', e.target.value)}
          autoComplete="off"
          placeholder="Sin datos aún"
        />
      </FormField>

      {/* El tope es el de la base (058): así nunca llega a rechazarlo. */}
      <FormField id="fuera-notes" label="Anotaciones">
        <Textarea id="fuera-notes" value={form.notes} onChange={(e) => set('notes', e.target.value)} maxLength={2000} />
      </FormField>

      <FormActions editing={player !== null} saving={saving} onCancel={onCancel} />
    </form>
  );
}
