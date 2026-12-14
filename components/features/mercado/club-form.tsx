'use client';

import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { createClub, updateClub } from '@/lib/services/market';
import {
  changedFields,
  EMPTY_CLUB_FORM,
  fromClub,
  toClubWrite,
  validateClubForm,
  type ClubForm,
  type ClubWrite,
  type MarketClub,
} from '@/lib/utils/mercado';
import { FormActions, FormField, invalidProps, useMarketForm, type MarketFormEvents } from './editing';

interface ClubFormProps extends MarketFormEvents {
  /** Nulo: alta. */
  club: MarketClub | null;
  /** Los países que ya tiene algún club (`marketCountries`): se sugieren y se respetan al guardar. */
  countries: string[];
  /**
   * Lo que haya que hacer tras guardar (recargar y abrir el club). Se espera entero.
   * Lleva lo guardado: la página pone detrás la pestaña de su país.
   */
  onSaved: (id: string, saved: ClubWrite) => Promise<void> | void;
  onCancel: () => void;
}

/** Alta y edición de un club. Solo el nombre es obligatorio: lo demás se va sabiendo. */
export function ClubFormView({ club, countries, onSaved, onCancel, onDirtyChange, onSavingChange }: ClubFormProps) {
  const { form, initial, set, errors, setErrors, saving, persist } = useMarketForm<ClubForm>(
    () => (club ? fromClub(club) : EMPTY_CLUB_FORM),
    { onDirtyChange, onSavingChange }
  );

  const save = async () => {
    const found = validateClubForm(form);
    setErrors(found);
    if (Object.keys(found).length > 0) return;
    const write = toClubWrite(form, countries);
    if (!club) {
      await persist(() => createClub(write), { success: 'Club dado de alta', onSaved: (id) => onSaved(id, write) });
      return;
    }
    // Solo lo tocado: el resto puede haberlo guardado otro con este formulario abierto.
    const changes = changedFields(toClubWrite(initial, countries), write);
    if (Object.keys(changes).length === 0) {
      // Sin cambios no hay nada que escribir ni que recargar: se vuelve como con
      // «Cancelar». Recargar abría una espera en la que cerrar no estaba bloqueado, y al
      // acabar la hoja se volvía a abrir sola (Minor 2 de la revisión de la tarea 7b).
      onCancel();
      return;
    }
    await persist(() => updateClub(club.id, changes), {
      success: 'Cambios guardados',
      onSaved: (id) => onSaved(id, write),
    });
  };

  return (
    <form
      data-club-form
      className="mt-4 space-y-4"
      onSubmit={(e) => {
        e.preventDefault();
        void save();
      }}
    >
      <FormField id="club-name" label="Nombre" error={errors.name}>
        <Input
          id="club-name"
          value={form.name}
          onChange={(e) => set('name', e.target.value)}
          autoComplete="off"
          {...invalidProps('club-name', errors.name)}
        />
      </FormField>

      {/* Separa filial, juvenil o sub-20 del mismo club: cada uno es una entrada. */}
      <FormField id="club-team" label="Equipo">
        <Input
          id="club-team"
          value={form.team}
          onChange={(e) => set('team', e.target.value)}
          autoComplete="off"
          placeholder="Primer equipo"
        />
      </FormField>

      <div className="grid grid-cols-2 gap-3">
        {/* Texto libre, porque puede llegar un país nuevo, pero con los que ya hay a mano:
            uno escrito distinto («españa») abriría su propia pestaña. Al guardar, además,
            se cambia por el que ya existe (`canonicalCountry`). */}
        <FormField id="club-country" label="País">
          <Input
            id="club-country"
            value={form.country}
            onChange={(e) => set('country', e.target.value)}
            autoComplete="off"
            placeholder="Sin datos aún"
            list="club-countries"
          />
          <datalist id="club-countries">
            {countries.map((c) => (
              <option key={c} value={c} />
            ))}
          </datalist>
        </FormField>
        <FormField id="club-category" label="Categoría">
          <Input
            id="club-category"
            value={form.category}
            onChange={(e) => set('category', e.target.value)}
            autoComplete="off"
            placeholder="Sin datos aún"
          />
        </FormField>
      </div>

      {/* El tope es el de la base (058): así nunca llega a rechazarlo. */}
      <FormField id="club-notes" label="Anotaciones">
        <Textarea id="club-notes" value={form.notes} onChange={(e) => set('notes', e.target.value)} maxLength={2000} />
      </FormField>

      <FormActions editing={club !== null} saving={saving} onCancel={onCancel} />
    </form>
  );
}
