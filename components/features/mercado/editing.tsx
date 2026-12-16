'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { toast } from 'sonner';
import { useSWRConfig } from 'swr';
import { Button } from 'mochi-ui';
import { Label } from '@/components/ui/label';
import { MARKET_KEY } from '@/lib/hooks/use-market';
import { MarketWriteError } from '@/lib/services/market';
import { cn } from '@/lib/utils';
import { POSITION_LABEL, POSITION_ORDER, type Position } from '@/lib/utils/campograma';

/**
 * Lo que comparten los formularios y los botones de cambiar del Mercado. Solo lo
 * pinta quien tiene `editar_mercado`; la base lo vuelve a comprobar (RLS de la 058).
 */

export const SAVE_FAILED = 'No se ha podido guardar. Inténtalo de nuevo.';

export const writeErrorText = (e: unknown) => (e instanceof MarketWriteError ? e.message : SAVE_FAILED);

/** Un campo con su etiqueta y su error, como en el formulario del campograma. */
export function FormField({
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

/** Marcas de error para un campo: el lector de pantalla oye el error al llegar. */
export const invalidProps = (id: string, error: string | undefined) =>
  error ? { 'aria-invalid': true as const, 'aria-describedby': `${id}-error` } : {};

/**
 * Las once posiciones como casillas, en el orden en que se lee el campo. Casillas de
 * verdad (y no botones que se encienden): el lector de pantalla dice si están
 * marcadas y se marcan con el espacio.
 */
export function PositionChecks({
  id,
  legend,
  value,
  onChange,
  error,
  disabled = false,
  children,
}: {
  id: string;
  legend: string;
  value: Position[];
  onChange: (positions: Position[]) => void;
  error?: string;
  /** Con «Cualquier posición» marcada, las demás no cuentan. */
  disabled?: boolean;
  /** Lo que va encima de las once, como «Cualquier posición». */
  children?: React.ReactNode;
}) {
  const toggle = (p: Position, on: boolean) => onChange(on ? [...value, p] : value.filter((x) => x !== p));
  return (
    <fieldset className="space-y-2" {...invalidProps(id, error)}>
      <legend className="text-sm font-medium leading-none">{legend}</legend>
      {children}
      <div className="grid grid-cols-2 gap-x-3 gap-y-1">
        {POSITION_ORDER.map((p) => (
          <label
            key={p}
            className={cn(
              'flex min-h-10 items-center gap-2 rounded-md px-1 text-sm',
              disabled ? 'text-muted-foreground' : 'cursor-pointer hover:bg-accent'
            )}
          >
            <input
              type="checkbox"
              className="h-4 w-4 shrink-0 accent-primary"
              checked={!disabled && value.includes(p)}
              disabled={disabled}
              onChange={(e) => toggle(p, e.target.checked)}
            />
            {POSITION_LABEL[p]}
          </label>
        ))}
      </div>
      {error && (
        <p id={`${id}-error`} className="text-xs text-destructive">
          {error}
        </p>
      )}
    </fieldset>
  );
}

/** Lo escrito, sin espacios de más ni orden en las casillas: lo que de verdad cambia. */
const normalized = (f: object) =>
  JSON.stringify(
    Object.entries(f).map(([k, v]) => [k, typeof v === 'string' ? v.trim() : Array.isArray(v) ? [...v].sort() : v])
  );

/** Lo que un formulario del Mercado avisa hacia arriba, a la página que lo enseña. */
export interface MarketFormEvents {
  /** Si hay algo sin guardar: cerrar pregunta antes (P4.6 de la auditoría de cierre). */
  onDirtyChange?: (dirty: boolean) => void;
  /** Si se está guardando: mientras tanto la hoja no se cierra. */
  onSavingChange?: (saving: boolean) => void;
}

/**
 * El estado de un formulario del Mercado, como el del campograma: cómo se abrió, lo
 * escrito, los errores por campo, si hay algo sin guardar y si se está guardando. Las
 * dos últimas se avisan hacia arriba: tocar fuera no cierra, Esc o la X preguntan si
 * hay algo escrito, y mientras se guarda no cierran. Si cerraran entonces, la pregunta
 * diría «no se ha guardado» con la escritura ya en camino, y al acabar la hoja se
 * volvería a abrir con lo guardado.
 */
export function useMarketForm<F extends object>(initial: () => F, { onDirtyChange, onSavingChange }: MarketFormEvents = {}) {
  const { mutate } = useSWRConfig();
  const [initialForm] = useState<F>(initial);
  const [form, setForm] = useState<F>(initialForm);
  const [errors, setErrors] = useState<Partial<Record<keyof F, string>>>({});
  // No vuelve a falso tras guardar bien: el formulario sigue en pantalla mientras se
  // recarga el Mercado, y un segundo toque repetiría el alta.
  const [saving, setSaving] = useState(false);
  const dirty = normalized(initialForm) !== normalized(form);
  useEffect(() => {
    onDirtyChange?.(dirty);
  }, [dirty, onDirtyChange]);
  useEffect(() => {
    onSavingChange?.(saving);
  }, [saving, onSavingChange]);
  // Al irse el formulario (guardado, cancelado o cerrado) ya no hay nada pendiente.
  useEffect(() => () => onDirtyChange?.(false), [onDirtyChange]);
  useEffect(() => () => onSavingChange?.(false), [onSavingChange]);

  const set = <K extends keyof F>(key: K, value: F[K]) => {
    setForm((f) => ({ ...f, [key]: value }));
    setErrors((e) => ({ ...e, [key]: undefined }));
  };

  /**
   * Escribe, avisa y sigue con `onSaved` (recargar y enseñar lo guardado). Si falla, lo
   * escrito se queda en el formulario y el Mercado se recarga igual: el fallo puede ser
   * que otro ya lo cambió o lo borró, y así la pantalla se corrige sola en vez de
   * invitar a repetir lo que va a fallar otra vez.
   *
   * `onFailed` deja al formulario quedarse con un fallo que sabe resolver: si devuelve
   * `true`, ya se ha encargado (por ejemplo, abriendo lo que otro guardó antes) y aquí
   * no se hace nada más; sigue «guardando» hasta que el formulario se va.
   */
  const persist = async <T,>(
    write: () => Promise<T>,
    {
      success,
      onSaved,
      onFailed,
    }: {
      success: string;
      onSaved: (result: T) => Promise<void> | void;
      onFailed?: (error: unknown) => Promise<boolean> | boolean;
    }
  ) => {
    setSaving(true);
    try {
      const result = await write();
      toast.success(success);
      await onSaved(result);
    } catch (e) {
      toast.error(writeErrorText(e));
      if (onFailed && (await onFailed(e))) return;
      void mutate(MARKET_KEY);
      setSaving(false);
    }
  };

  // `initial` es cómo se abrió, y no cambia aunque el Mercado se recargue debajo: al
  // editar se manda solo lo que difiere de ahí (`changedFields`), y no se pisa lo que
  // otro guardó entretanto.
  return { form, initial: initialForm, set, errors, setErrors, dirty, saving, persist };
}

/** El pie de cualquier formulario del Mercado: cancelar y guardar. */
export function FormActions({ editing, saving, onCancel }: { editing: boolean; saving: boolean; onCancel: () => void }) {
  return (
    <div className="flex justify-end gap-2 pt-1">
      <Button variant="surface" onClick={onCancel} disabled={saving}>
        Cancelar
      </Button>
      <Button type="submit" variant="accent" status={saving ? 'loading' : 'idle'} loadingLabel="Guardando">
        {editing ? 'Guardar cambios' : 'Guardar'}
      </Button>
    </div>
  );
}

/**
 * Una escritura desde un botón (ofrecer, quitar, cubrir, borrar): una sola a la vez,
 * con aviso al acabar, y el Mercado se recarga después. Una sola a la vez porque,
 * con la red lenta, un segundo toque repetiría lo mismo (como «Recuperar» en el
 * campograma). La marca va en una referencia: el estado aún no ha cambiado si el
 * segundo toque llega antes de pintar.
 *
 * Se recarga con el `mutate` del `SWRConfig` y no con el global de SWR: la app usa una
 * caché propia (`SWRProvider`) y el global no llega a ella.
 */
export function useMarketWrite() {
  const { mutate } = useSWRConfig();
  const busyRef = useRef<string | null>(null);
  const [busy, setBusy] = useState<string | null>(null);

  const run = useCallback(
    async (
      key: string,
      write: () => Promise<string>,
      { success, onDone }: { success: string; onDone?: () => void }
    ): Promise<boolean> => {
      if (busyRef.current) return false;
      busyRef.current = key;
      setBusy(key);
      try {
        await write();
        // Antes de recargar: lo borrado no debe verse un instante como «ya no está».
        onDone?.();
        await mutate(MARKET_KEY);
        toast.success(success);
        return true;
      } catch (e) {
        toast.error(writeErrorText(e));
        // Como en los formularios (`persist`): si otro ya lo cambió, la pantalla se corrige.
        void mutate(MARKET_KEY);
        return false;
      } finally {
        busyRef.current = null;
        setBusy(null);
      }
    },
    [mutate]
  );

  return { run, busy };
}

/** Recargar el Mercado tras guardar un formulario, antes de enseñar lo guardado. */
export function useRefreshMarket() {
  const { mutate } = useSWRConfig();
  return useCallback(() => mutate(MARKET_KEY), [mutate]);
}
