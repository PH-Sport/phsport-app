'use client';

import { TextArea, TextField } from 'mochi-ui';
import { createClub, updateClub } from '@/lib/services/market';
import {
  canonicalCountry,
  changedFields,
  countryTabOf,
  EMPTY_CLUB_FORM,
  fromClub,
  toClubWrite,
  validateClubForm,
  type ClubForm,
  type ClubWrite,
  type MarketClub,
} from '@/lib/utils/mercado';
import { FormActions, useMarketForm, type MarketFormEvents } from './editing';

interface ClubFormProps extends MarketFormEvents {
  /** Nulo: alta. */
  club: MarketClub | null;
  /** Los países que ya tiene algún club (`marketCountries`): se sugieren y se respetan al guardar. */
  countries: string[];
  /** Las categorías que ya hay en un país (`clubCategories`): lo mismo que con los países. */
  categoriesOf: (country: string) => string[];
  /**
   * Lo que haya que hacer tras guardar (recargar y abrir el club). Se espera entero.
   * Lleva lo guardado: la página pone detrás la pestaña de su país.
   */
  onSaved: (id: string, saved: ClubWrite) => Promise<void> | void;
  onCancel: () => void;
}

/** Alta y edición de un club. Solo el nombre es obligatorio: lo demás se va sabiendo. */
export function ClubFormView({
  club,
  countries,
  categoriesOf,
  onSaved,
  onCancel,
  onDirtyChange,
  onSavingChange,
}: ClubFormProps) {
  const { form, initial, set, errors, setErrors, saving, persist } = useMarketForm<ClubForm>(
    () => (club ? fromClub(club) : EMPTY_CLUB_FORM),
    { onDirtyChange, onSavingChange }
  );

  const save = async () => {
    const found = validateClubForm(form);
    setErrors(found);
    if (Object.keys(found).length > 0) return;
    const write = toClubWrite(form, countries, categoriesOf);
    if (!club) {
      await persist(() => createClub(write), { success: 'Club dado de alta', onSaved: (id) => onSaved(id, write) });
      return;
    }
    // Solo lo tocado: el resto puede haberlo guardado otro con este formulario abierto.
    const changes = changedFields(toClubWrite(initial, countries, categoriesOf), write);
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

      {/* Separa filial, juvenil o sub-20 del mismo club: cada uno es una entrada. */}
      <TextField
        label="Equipo"
        value={form.team}
        onValueChange={(v) => set('team', v)}
        autoComplete="off"
        placeholder="Primer equipo"
      />

      <div className="grid grid-cols-2 gap-3">
        {/* Texto libre, porque puede llegar un país nuevo, pero con los que ya hay a mano:
            uno escrito distinto («españa») abriría su propia pestaña. Al guardar, además,
            se cambia por el que ya existe (`canonicalCountry`). */}
        <div>
          <TextField
            label="País"
            value={form.country}
            onValueChange={(v) => set('country', v)}
            autoComplete="off"
            placeholder="Sin datos aún"
            list="club-countries"
          />
          <datalist id="club-countries">
            {countries.map((c) => (
              <option key={c} value={c} />
            ))}
          </datalist>
        </div>
        <div>
          <TextField
            label="Categoría"
            value={form.category}
            onValueChange={(v) => set('category', v)}
            autoComplete="off"
            placeholder="Sin datos aún"
            list="club-categories"
          />
          <datalist id="club-categories">
            {categoriesOf(countryTabOf({ country: canonicalCountry(form.country, countries) || null })).map((c) => (
              <option key={c} value={c} />
            ))}
          </datalist>
        </div>
      </div>

      {/* El tope es el de la base (058): así nunca llega a rechazarlo. */}
      <TextArea label="Anotaciones" value={form.notes} onValueChange={(v) => set('notes', v)} maxLength={2000} />

      <FormActions editing={club !== null} saving={saving} onCancel={onCancel} />
    </form>
  );
}
