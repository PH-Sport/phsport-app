'use client';

import { TextArea } from 'mochi-ui';
import { createNeed, updateNeed } from '@/lib/services/market';
import {
  changedFields,
  EMPTY_NEED_FORM,
  fromNeed,
  toNeedWrite,
  validateNeedForm,
  type MarketNeed,
  type NeedForm,
} from '@/lib/utils/mercado';
import { FormActions, PositionChecks, useMarketForm, type MarketFormEvents } from './editing';

interface NeedFormProps extends MarketFormEvents {
  clubId: string;
  /** Nulo: alta. */
  need: MarketNeed | null;
  /** Dónde va una necesidad nueva entre las del club (`nextNeedSortOrder`). */
  sortOrder: number;
  /** Lo que haya que hacer tras guardar (recargar y volver al club). Se espera entero. */
  onSaved: () => Promise<void> | void;
  onCancel: () => void;
}

/**
 * Alta y edición de una necesidad. El estado no está aquí: cubrirla y reabrirla son
 * botones del panel. Al editar no se manda, así que se queda el que tenga en la base,
 * aunque otro lo haya cambiado mientras el formulario estaba abierto.
 */
export function NeedFormView({ clubId, need, sortOrder, onSaved, onCancel, onDirtyChange, onSavingChange }: NeedFormProps) {
  const { form, initial, set, errors, setErrors, saving, persist } = useMarketForm<NeedForm>(
    () => (need ? fromNeed(need) : EMPTY_NEED_FORM),
    { onDirtyChange, onSavingChange }
  );

  const save = async () => {
    const found = validateNeedForm(form);
    setErrors(found);
    if (Object.keys(found).length > 0) return;
    const write = toNeedWrite(form, clubId);
    if (!need) {
      await persist(() => createNeed(write, sortOrder), { success: 'Necesidad añadida', onSaved: () => onSaved() });
      return;
    }
    // Solo lo tocado: las posiciones, la nota o las condiciones que no se cambian aquí
    // pueden haberlas guardado otro con este formulario abierto.
    const changes = changedFields(toNeedWrite(initial, clubId), write);
    if (Object.keys(changes).length === 0) {
      // Sin cambios no hay nada que escribir ni que recargar: se vuelve como con
      // «Cancelar». Recargar abría una espera en la que cerrar no estaba bloqueado, y al
      // acabar la hoja se volvía a abrir sola (Minor 2 de la revisión de la tarea 7b).
      onCancel();
      return;
    }
    await persist(() => updateNeed(need.id, changes), { success: 'Cambios guardados', onSaved: () => onSaved() });
  };

  return (
    <form
      data-need-form
      className="space-y-3"
      onSubmit={(e) => {
        e.preventDefault();
        void save();
      }}
    >
      <PositionChecks
        id="need-positions"
        legend="Posiciones"
        value={form.positions}
        onChange={(positions) => set('positions', positions)}
        error={errors.positions}
        disabled={form.anyPosition}
      >
        <label className="flex min-h-10 cursor-pointer items-center gap-2 rounded-md px-1 text-sm hover:bg-accent">
          <input
            type="checkbox"
            className="h-4 w-4 shrink-0 accent-primary"
            checked={form.anyPosition}
            onChange={(e) => {
              set('anyPosition', e.target.checked);
              // «Cualquier posición» se guarda sin posiciones: las marcadas se sueltan.
              if (e.target.checked) set('positions', []);
            }}
          />
          Cualquier posición
        </label>
      </PositionChecks>

      <TextArea label="Anotaciones" value={form.notes} onValueChange={(v) => set('notes', v)} maxLength={2000} />

      {/* Texto y no cifras (058): «Traspaso · Sueldo» es una etiqueta provisional. */}
      <TextArea
        label="Condiciones"
        value={form.conditions}
        onValueChange={(v) => set('conditions', v)}
        maxLength={1000}
        minRows={2}
        placeholder="Traspaso · Sueldo"
      />

      <FormActions editing={need !== null} saving={saving} onCancel={onCancel} />
    </form>
  );
}
