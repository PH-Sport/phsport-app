'use client';

import { useMemo, useRef, useState } from 'react';
import { flushSync } from 'react-dom';
import { Search } from 'lucide-react';
import { Button } from 'mochi-ui';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { MarketWriteError, addPhPlayer, updatePhPlayerNote } from '@/lib/services/market';
import type { PortfolioPlayer } from '@/lib/utils/campograma';
import {
  EMPTY_PH_ADD_FORM,
  fromMarketPhPlayer,
  phCandidates,
  toPhAddWrite,
  toPhNoteWrite,
  validatePhAddForm,
  validatePhNoteForm,
  type MarketPhPlayer,
  type PhAddForm,
  type PhNoteForm,
} from '@/lib/utils/mercado';
import { PositionChip } from './clubs-view';
import { FormActions, FormField, invalidProps, useMarketForm, type MarketFormEvents } from './editing';

/** El tope es el de la base (059): así nunca llega a rechazarlo. */
const NOTE_MAX = 500;
const NOTE_PLACEHOLDER = 'Acaba contrato en junio, busca cesión…';

/**
 * Cuántos resultados se enseñan a la vez. Con una o dos letras casi toda la cartera
 * encaja (unos 165): la lista se haría interminable y el nombre que se busca, el que
 * hay que escribir más para encontrar.
 */
const CANDIDATES_SHOWN = 20;

/** Una persona elegible: nombre y posición, en una fila que se toca entera. */
function CandidateLine({ player }: { player: PortfolioPlayer }) {
  return (
    <span className="flex w-full items-center justify-between gap-3">
      <span className="min-w-0 truncate text-sm font-medium">{player.name}</span>
      <PositionChip position={player.position} />
    </span>
  );
}

interface PhAddFormProps extends MarketFormEvents {
  /** La cartera activa de PH. */
  portfolio: PortfolioPlayer[];
  /** Los que ya están en el mercado: no se pueden poner otra vez. */
  listed: MarketPhPlayer[];
  /** La cartera no cargó: sin ella no hay a quién elegir. */
  portfolioUnavailable: boolean;
  /** Lo que haya que hacer tras guardar (recargar y abrir su panel). Se espera entero. */
  onSaved: (portfolioPlayerId: string) => Promise<void> | void;
  onCancel: () => void;
}

/**
 * Poner a un jugador de PH en el mercado: se busca en la cartera, se elige y, si se
 * quiere, se dice por qué se mueve. La búsqueda no cuenta como «algo escrito»: cerrar
 * solo pregunta si ya hay alguien elegido o una nota.
 */
export function PhAddFormView({
  portfolio,
  listed,
  portfolioUnavailable,
  onSaved,
  onCancel,
  onDirtyChange,
  onSavingChange,
}: PhAddFormProps) {
  const { form, set, errors, setErrors, saving, persist } = useMarketForm<PhAddForm>(() => EMPTY_PH_ADD_FORM, {
    onDirtyChange,
    onSavingChange,
  });
  const [query, setQuery] = useState('');
  const candidates = useMemo(() => phCandidates(portfolio, listed, query), [portfolio, listed, query]);
  const chosen = portfolio.find((p) => p.id === form.portfolioPlayerId) ?? null;
  const searching = query.trim() !== '';
  // Elegir y «Cambiar» quitan el botón que se pulsó. Sin llevar el foco a lo que lo
  // sustituye, cae al contenedor de la hoja y el siguiente Tab empieza arriba.
  const searchRef = useRef<HTMLInputElement>(null);
  const changeRef = useRef<HTMLButtonElement>(null);

  const choose = (id: string) => {
    flushSync(() => {
      set('portfolioPlayerId', id);
      setQuery('');
    });
    changeRef.current?.focus();
  };
  const change = () => {
    flushSync(() => set('portfolioPlayerId', ''));
    searchRef.current?.focus();
  };

  const save = async () => {
    const found = validatePhAddForm(form);
    setErrors(found);
    if (Object.keys(found).length > 0 || !chosen) return;
    await persist(() => addPhPlayer(toPhAddWrite(form)), {
      success: 'Puesto en el mercado',
      onSaved: () => onSaved(chosen.id),
      // Otro Responsable lo puso en el mercado mientras tanto (23505): ya está donde se
      // quería. Se abre su panel, con la nota que haya, en vez de dejar el botón listo
      // para repetir lo que va a fallar otra vez. La nota de aquí se puede poner con
      // «Editar nota».
      onFailed: async (e) => {
        if (!(e instanceof MarketWriteError && e.code === '23505')) return false;
        await onSaved(chosen.id);
        return true;
      },
    });
  };

  return (
    <form
      data-ph-add-form
      className="mt-4 space-y-4"
      onSubmit={(e) => {
        e.preventDefault();
        void save();
      }}
    >
      {chosen ? (
        <div className="space-y-1.5">
          <p className="text-sm font-medium leading-none">Jugador</p>
          <div className="flex items-center gap-2 rounded-lg border border-border py-1.5 pl-3 pr-1.5">
            <div className="min-w-0 flex-1">
              <CandidateLine player={chosen} />
            </div>
            <Button ref={changeRef} variant="surface" size="sm" onClick={change} disabled={saving}>
              Cambiar
            </Button>
          </div>
        </div>
      ) : portfolioUnavailable ? (
        <p className="text-sm text-muted-foreground">No se pudo cargar la cartera.</p>
      ) : (
        <div className="space-y-1.5">
          <Label htmlFor="ph-search">Buscar en la cartera</Label>
          <div className="relative">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
            <Input
              ref={searchRef}
              id="ph-search"
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              // Intro aquí no envía: aún no hay nadie elegido y solo saldría el error.
              onKeyDown={(e) => {
                if (e.key === 'Enter') e.preventDefault();
              }}
              placeholder="Nombre del jugador…"
              autoComplete="off"
              className="pl-9 [&::-webkit-search-cancel-button]:appearance-none"
              {...invalidProps('ph-search', errors.portfolioPlayerId)}
            />
          </div>
          {errors.portfolioPlayerId && (
            <p id="ph-search-error" className="text-xs text-destructive">
              {errors.portfolioPlayerId}
            </p>
          )}
          {!searching ? (
            <p className="text-xs text-muted-foreground">Solo salen los que aún no están en el mercado.</p>
          ) : candidates.length === 0 ? (
            <p className="text-sm text-muted-foreground">Nadie con ese nombre, o ya está en el mercado.</p>
          ) : (
            <>
              <ul className="-mx-2" aria-label="Jugadores de la cartera">
                {candidates.slice(0, CANDIDATES_SHOWN).map((p) => (
                  <li key={p.id}>
                    <button
                      type="button"
                      data-ph-candidate
                      onClick={() => choose(p.id)}
                      className="w-full rounded-lg px-2 py-2 text-left transition-colors hover:bg-accent"
                    >
                      <CandidateLine player={p} />
                    </button>
                  </li>
                ))}
              </ul>
              {candidates.length > CANDIDATES_SHOWN && (
                <p className="text-xs text-muted-foreground">
                  Y {candidates.length - CANDIDATES_SHOWN} más: escribe más del nombre para encontrarlo.
                </p>
              )}
            </>
          )}
        </div>
      )}

      <FormField id="ph-add-notes" label="Nota" error={errors.notes}>
        <Textarea
          id="ph-add-notes"
          value={form.notes}
          onChange={(e) => set('notes', e.target.value)}
          maxLength={NOTE_MAX}
          placeholder={NOTE_PLACEHOLDER}
          className="min-h-[60px]"
          {...invalidProps('ph-add-notes', errors.notes)}
        />
      </FormField>

      <div className="flex justify-end gap-2 pt-1">
        <Button variant="surface" onClick={onCancel} disabled={saving}>
          Cancelar
        </Button>
        <Button
          type="submit"
          variant="accent"
          disabled={portfolioUnavailable}
          status={saving ? 'loading' : 'idle'}
          loadingLabel="Guardando"
        >
          Poner en el mercado
        </Button>
      </div>
    </form>
  );
}

interface PhNoteFormProps extends MarketFormEvents {
  listing: MarketPhPlayer;
  /** Lo que haya que hacer tras guardar (recargar y volver a su panel). Se espera entero. */
  onSaved: () => Promise<void> | void;
  onCancel: () => void;
}

/** Cambiar la nota de por qué se mueve. Vacía se guarda como sin nota. */
export function PhNoteFormView({ listing, onSaved, onCancel, onDirtyChange, onSavingChange }: PhNoteFormProps) {
  const { form, set, errors, setErrors, dirty, saving, persist } = useMarketForm<PhNoteForm>(
    () => fromMarketPhPlayer(listing),
    { onDirtyChange, onSavingChange }
  );

  const save = async () => {
    const found = validatePhNoteForm(form);
    setErrors(found);
    if (Object.keys(found).length > 0) return;
    if (!dirty) {
      // Sin cambios no hay nada que escribir ni que recargar: se vuelve como con
      // «Cancelar». Recargar abría una espera en la que cerrar no estaba bloqueado, y al
      // acabar la hoja se volvía a abrir sola (Minor 2 de la revisión de la tarea 7b).
      onCancel();
      return;
    }
    await persist(() => updatePhPlayerNote(listing.id, toPhNoteWrite(form)), {
      success: 'Nota guardada',
      onSaved: () => onSaved(),
    });
  };

  return (
    <form
      data-ph-note-form
      className="mt-4 space-y-4"
      onSubmit={(e) => {
        e.preventDefault();
        void save();
      }}
    >
      <FormField id="ph-note" label="Nota" error={errors.notes}>
        <Textarea
          id="ph-note"
          value={form.notes}
          onChange={(e) => set('notes', e.target.value)}
          maxLength={NOTE_MAX}
          placeholder={NOTE_PLACEHOLDER}
          {...invalidProps('ph-note', errors.notes)}
        />
      </FormField>
      <FormActions editing saving={saving} onCancel={onCancel} />
    </form>
  );
}
