'use client';

import { useEffect, useState } from 'react';
import { CircleAlert } from 'lucide-react';
import { toast } from '@/components/ui/toast';
import { Button, Select, TextField, type SelectProps } from 'mochi-ui';
import { Surface } from '@/components/ui/surface';
import { createPlayer, listPlayerNames, PortfolioWriteError, updatePlayer } from '@/lib/services/portfolio';
import { cn } from '@/lib/utils';
import {
  EMPTY_PLAYER_FORM,
  findDuplicates,
  formFromPlayer,
  hasPlayerChanges,
  isPlayerFormDirty,
  POSITION_LABEL,
  POSITIONS,
  toPlayerWrite,
  validatePlayerForm,
  type PlayerForm,
  type PlayerFormErrors,
  type PortfolioCategory,
  type PortfolioPlayer,
} from '@/lib/utils/campograma';

/** Con un valor vacío el desplegable parece sin rellenar: este es «Ninguna» en la situación. */
const NO_SITUATION = 'ninguna';

/** El desplegable de Mochi no sabe enseñar un error: aquí lleva el filo rojo y el texto debajo. */
function RequiredSelect({ error, ...props }: SelectProps & { error?: string }) {
  return (
    <div>
      <Select
        {...props}
        className={cn(error && '[&_button]:!shadow-[inset_0_0_0_1.5px_var(--mochi-danger)]')}
      />
      <p
        aria-live="polite"
        className={cn(
          'flex items-center gap-1.5 text-[13px] text-[color:var(--mochi-danger-strong)]',
          error && 'px-[22px] pt-2'
        )}
      >
        {error && <CircleAlert className="h-4 w-4 shrink-0" aria-hidden />}
        {error}
      </p>
    </div>
  );
}

interface PlayerFormProps {
  /** Nulo: alta. */
  player: PortfolioPlayer | null;
  categories: PortfolioCategory[];
  /** La categoría que se estaba viendo: la del alta, salvo que se cambie. */
  defaultCategoryId: string | undefined;
  /** Lo que haya que hacer tras guardar (recargar y abrir la ficha). Se espera entero. */
  onSaved: (id: string) => Promise<void> | void;
  onCancel: () => void;
  /** Avisa de si hay algo escrito sin guardar, para preguntar antes de cerrar (P4.6). */
  onDirtyChange?: (dirty: boolean) => void;
  /** Avisa de si se está guardando: mientras tanto no se cierra (F4.18). */
  onSavingChange?: (saving: boolean) => void;
}

/**
 * Alta y edición de un jugador (spec §5). Lo obligatorio es nombre, demarcación y
 * categoría; lo demás, vacío, se guarda como hueco y se enseña «sin confirmar».
 */
export function PlayerFormView({
  player,
  categories,
  defaultCategoryId,
  onSaved,
  onCancel,
  onDirtyChange,
  onSavingChange,
}: PlayerFormProps) {
  // Cómo se abrió: contra eso se mide si hay algo escrito que se perdería.
  const [initialForm] = useState<PlayerForm>(() =>
    player ? formFromPlayer(player) : { ...EMPTY_PLAYER_FORM, categoryId: defaultCategoryId ?? '' }
  );
  const [form, setForm] = useState<PlayerForm>(initialForm);
  const dirty = isPlayerFormDirty(player, initialForm, form);
  useEffect(() => {
    onDirtyChange?.(dirty);
  }, [dirty, onDirtyChange]);
  // Al irse el formulario (guardado, cancelado o cerrado) ya no hay nada pendiente.
  useEffect(() => () => onDirtyChange?.(false), [onDirtyChange]);
  const [errors, setErrors] = useState<PlayerFormErrors>({});
  const [saving, setSaving] = useState(false);
  useEffect(() => {
    onSavingChange?.(saving);
    return () => onSavingChange?.(false);
  }, [saving, onSavingChange]);
  /** Posibles duplicados encontrados al guardar; con ellos a la vista, se pregunta. */
  const [duplicates, setDuplicates] = useState<{ id: string; name: string }[]>([]);

  const set = <K extends keyof PlayerForm>(key: K, value: PlayerForm[K]) => {
    setForm((f) => ({ ...f, [key]: value }));
    setErrors((e) => ({ ...e, [key]: undefined }));
    setDuplicates([]);
  };

  const save = async (otherPersonConfirmed: boolean) => {
    const found = validatePlayerForm(form);
    setErrors(found);
    if (Object.keys(found).length > 0) return;
    // `saving` no vuelve a falso tras guardar: el formulario sigue en pantalla mientras
    // se recarga la cartera, y con mala cobertura un segundo toque repetiría el alta.
    setSaving(true);
    try {
      if (player && !hasPlayerChanges(player, form)) {
        await onSaved(player.id);
        return;
      }
      // Al editar solo se pregunta si cambia el nombre o el año: si no, una pareja que
      // ya se aceptó como dos personas avisaría en cada cambio de club.
      const identityChanged =
        !player || form.name.trim() !== player.name || form.birthYear.trim() !== String(player.birthYear ?? '');
      if (!otherPersonConfirmed && identityChanged) {
        const matches = findDuplicates(await listPlayerNames(), form, player?.id);
        if (matches.length > 0) {
          setDuplicates(matches);
          setSaving(false);
          return;
        }
      }
      const write = toPlayerWrite(form);
      const id = player ? await updatePlayer(player.id, write) : await createPlayer(write);
      toast.success(player ? 'Cambios guardados' : 'Jugador dado de alta');
      await onSaved(id);
    } catch (e) {
      toast.error(e instanceof PortfolioWriteError ? e.message : 'No se ha podido guardar. Inténtalo de nuevo.');
      setSaving(false);
    }
  };

  return (
    <form
      data-player-form
      className="space-y-3"
      onSubmit={(e) => {
        e.preventDefault();
        void save(false);
      }}
    >
      <TextField
        label="Nombre"
        value={form.name}
        onValueChange={(v) => set('name', v)}
        autoComplete="off"
        error={errors.name}
      />

      <RequiredSelect
        label="Demarcación"
        value={form.position}
        onValueChange={(v) => set('position', v as PlayerForm['position'])}
        options={POSITIONS.map((p) => ({ value: p, label: POSITION_LABEL[p] }))}
        error={errors.position}
      />

      <div className="grid grid-cols-[minmax(0,1fr)_7rem] items-start gap-3">
        <RequiredSelect
          label="Categoría"
          value={form.categoryId}
          onValueChange={(v) => set('categoryId', v)}
          options={categories.map((c) => ({ value: c.id, label: c.shortName }))}
          error={errors.categoryId}
        />
        <TextField
          label="Año"
          value={form.birthYear}
          onValueChange={(v) => set('birthYear', v)}
          inputMode="numeric"
          maxLength={4}
          placeholder="2003"
          error={errors.birthYear}
        />
      </div>

      <TextField
        label="Club propietario"
        value={form.ownerClub}
        onValueChange={(v) => set('ownerClub', v)}
        placeholder="Sin confirmar"
      />

      <Select
        label="Situación"
        value={form.situation || NO_SITUATION}
        onValueChange={(v) => set('situation', v === NO_SITUATION ? '' : (v as PlayerForm['situation']))}
        options={[
          { value: NO_SITUATION, label: 'Ninguna' },
          { value: 'loaned', label: 'Cedido' },
          { value: 'pending', label: 'Movimiento pendiente' },
        ]}
      />

      {form.situation === 'loaned' && (
        <TextField
          label="Cedido a"
          value={form.loanedTo}
          onValueChange={(v) => set('loanedTo', v)}
          error={errors.loanedTo}
        />
      )}

      {/* La foto no está: de momento la añade PH aparte (ver `PlayerForm`). */}
      <TextField
        label="División"
        value={form.division}
        onValueChange={(v) => set('division', v)}
        placeholder="Sin confirmar"
      />

      {duplicates.length > 0 && (
        <Surface
          variant="inset"
          padded={false}
          data-duplicate-warning
          role="alert"
          className="space-y-3 border-status-warning/40 bg-status-warning/10 p-3 text-sm"
        >
          <p>
            Ya hay {duplicates.length === 1 ? 'alguien' : `${duplicates.length} jugadores`} con ese nombre y año
            en la cartera, contando los de baja. <b className="font-semibold">¿Es otra persona?</b>
          </p>
          <div className="flex flex-wrap gap-2">
            <Button
              variant="accent"
              size="sm"
              onClick={() => void save(true)}
              status={saving ? 'loading' : 'idle'}
              loadingLabel="Guardando"
            >
              Sí, es otra persona
            </Button>
            <Button size="sm" variant="surface" onClick={() => setDuplicates([])}>
              Revisar
            </Button>
          </div>
        </Surface>
      )}

      <div className="flex justify-end gap-2 pt-1">
        <Button variant="surface" onClick={onCancel} disabled={saving}>
          Cancelar
        </Button>
        <Button
          type="submit"
          variant="accent"
          disabled={duplicates.length > 0}
          status={saving && duplicates.length === 0 ? 'loading' : 'idle'}
          loadingLabel="Guardando"
        >
          {player ? 'Guardar cambios' : 'Dar de alta'}
        </Button>
      </div>
    </form>
  );
}
