'use client';

import { useEffect, useState } from 'react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { createPlayer, listPlayerNames, PortfolioWriteError, updatePlayer } from '@/lib/services/portfolio';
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

/** Radix no admite un valor vacío en un Select: este es «ninguna» en la situación. */
const NO_SITUATION = 'ninguna';

function FormField({
  id,
  label,
  error,
  children,
}: {
  id: string;
  label: string;
  error?: string;
  children: React.ReactNode;
}) {
  return (
    <div className="space-y-1.5">
      <Label htmlFor={id}>{label}</Label>
      {children}
      {error && (
        <p id={`${id}-error`} className="text-xs text-destructive">
          {error}
        </p>
      )}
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
    if (player && !hasPlayerChanges(player, form)) {
      await onSaved(player.id);
      return;
    }
    // `saving` no vuelve a falso tras guardar: el formulario sigue en pantalla mientras
    // se recarga la cartera, y con mala cobertura un segundo toque repetiría el alta.
    setSaving(true);
    try {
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
      toast.error(e instanceof PortfolioWriteError ? e.message : 'No se pudo guardar. Inténtalo de nuevo.');
      setSaving(false);
    }
  };

  const invalid = (key: keyof PlayerForm) =>
    errors[key] ? { 'aria-invalid': true, 'aria-describedby': `jugador-${key}-error` } : {};

  return (
    <form
      data-player-form
      className="mt-4 space-y-4"
      onSubmit={(e) => {
        e.preventDefault();
        void save(false);
      }}
    >
      <FormField id="jugador-name" label="Nombre" error={errors.name}>
        <Input
          id="jugador-name"
          value={form.name}
          onChange={(e) => set('name', e.target.value)}
          autoComplete="off"
          {...invalid('name')}
        />
      </FormField>

      <div className="grid grid-cols-2 gap-3">
        <FormField id="jugador-position" label="Demarcación" error={errors.position}>
          <Select value={form.position || undefined} onValueChange={(v) => set('position', v as PlayerForm['position'])}>
            <SelectTrigger id="jugador-position" aria-label="Demarcación" {...invalid('position')}>
              <SelectValue placeholder="Elige" />
            </SelectTrigger>
            <SelectContent>
              {POSITIONS.map((p) => (
                <SelectItem key={p} value={p}>
                  {POSITION_LABEL[p]}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </FormField>

        <FormField id="jugador-categoryId" label="Categoría" error={errors.categoryId}>
          <Select value={form.categoryId || undefined} onValueChange={(v) => set('categoryId', v)}>
            <SelectTrigger id="jugador-categoryId" aria-label="Categoría" {...invalid('categoryId')}>
              <SelectValue placeholder="Elige" />
            </SelectTrigger>
            <SelectContent>
              {categories.map((c) => (
                <SelectItem key={c.id} value={c.id}>
                  {c.shortName}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </FormField>
      </div>

      <div className="grid grid-cols-[6rem_minmax(0,1fr)] gap-3">
        <FormField id="jugador-birthYear" label="Año" error={errors.birthYear}>
          <Input
            id="jugador-birthYear"
            value={form.birthYear}
            onChange={(e) => set('birthYear', e.target.value)}
            inputMode="numeric"
            maxLength={4}
            placeholder="2003"
            {...invalid('birthYear')}
          />
        </FormField>
        <FormField id="jugador-ownerClub" label="Club propietario">
          <Input
            id="jugador-ownerClub"
            value={form.ownerClub}
            onChange={(e) => set('ownerClub', e.target.value)}
            placeholder="Sin confirmar"
          />
        </FormField>
      </div>

      <FormField id="jugador-situation" label="Situación">
        <Select
          value={form.situation || NO_SITUATION}
          onValueChange={(v) => set('situation', v === NO_SITUATION ? '' : (v as PlayerForm['situation']))}
        >
          <SelectTrigger id="jugador-situation" aria-label="Situación">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value={NO_SITUATION}>Ninguna</SelectItem>
            <SelectItem value="loaned">Cedido</SelectItem>
            <SelectItem value="pending">Movimiento pendiente</SelectItem>
          </SelectContent>
        </Select>
      </FormField>

      {form.situation === 'loaned' && (
        <FormField id="jugador-loanedTo" label="Cedido a" error={errors.loanedTo}>
          <Input
            id="jugador-loanedTo"
            value={form.loanedTo}
            onChange={(e) => set('loanedTo', e.target.value)}
            {...invalid('loanedTo')}
          />
        </FormField>
      )}

      <div className="grid grid-cols-2 gap-3">
        <FormField id="jugador-division" label="División">
          <Input
            id="jugador-division"
            value={form.division}
            onChange={(e) => set('division', e.target.value)}
            placeholder="Sin confirmar"
          />
        </FormField>
        <FormField id="jugador-photoUrl" label="Foto (enlace)" error={errors.photoUrl}>
          <Input
            id="jugador-photoUrl"
            type="url"
            value={form.photoUrl}
            onChange={(e) => set('photoUrl', e.target.value)}
            placeholder="https://…"
            {...invalid('photoUrl')}
          />
        </FormField>
      </div>

      {duplicates.length > 0 && (
        <div
          data-duplicate-warning
          role="alert"
          className="space-y-3 rounded-lg border border-status-warning/40 bg-status-warning/10 p-3 text-sm"
        >
          <p>
            Ya hay {duplicates.length === 1 ? 'alguien' : `${duplicates.length} jugadores`} con ese nombre y año
            en la cartera, contando los de baja. <b className="font-semibold">¿Es otra persona?</b>
          </p>
          <div className="flex flex-wrap gap-2">
            <Button type="button" size="sm" onClick={() => void save(true)} disabled={saving}>
              Sí, es otra persona
            </Button>
            <Button type="button" size="sm" variant="outline" onClick={() => setDuplicates([])}>
              Revisar
            </Button>
          </div>
        </div>
      )}

      <div className="flex justify-end gap-2 pt-1">
        <Button type="button" variant="ghost" onClick={onCancel} disabled={saving}>
          Cancelar
        </Button>
        <Button type="submit" disabled={saving || duplicates.length > 0}>
          {player ? 'Guardar cambios' : 'Dar de alta'}
        </Button>
      </div>
    </form>
  );
}
