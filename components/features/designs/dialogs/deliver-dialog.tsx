'use client';

import { useEffect, useMemo, useRef, useState, type DragEvent } from 'react';
import { Upload } from 'lucide-react';
import { Button, Checkbox, Swap } from 'mochi-ui';
import { AppWindow } from '@/components/ui/app-window';
import { Collapse } from '@/components/ui/collapse';
import { toast } from '@/components/ui/toast';
import { uploadDesignVersion } from '@/lib/hooks/review-actions';
import { useIsMobile } from '@/lib/hooks/use-is-mobile';
import type { Design } from '@/lib/types/design';
import { cn } from '@/lib/utils';
import { getDesignName } from '@/lib/utils/design-list';
import { ACCEPTED_MIME_TYPES, reviewContext, uploadProblem } from '@/lib/utils/review';

/** El recuadro mide lo mismo vacío que con la imagen: al elegirla, la ventana no se mueve. */
const DROP_BOX = 'h-[210px] w-full rounded-nested';

/**
 * Entregar un diseño (Mario, 2026-12-31, con una demo). De entrada, solo la casilla
 * «Necesita revisión», sin marcar, y «Entregar»: no todos los diseños se suben. Al
 * marcarla sale encima el recuadro para subirlo, y sin imagen no se puede entregar. Lo
 * devuelto con cambios llega con ella marcada: lo normal es subir la versión corregida.
 *
 * Todo lo que se mueve es de Mochi: el hueco lo abre `Collapse` y la imagen entra con
 * `Swap`. Al marcar la casilla, se mueve: en el ordenador la ventana se vuelve a centrar, y en
 * el móvil la hoja crece un poco por detrás del hueco. Es de Mochi y se deja así a propósito,
 * hasta que Mario lo vea y decida (estado, pendiente 18, paso 4).
 */
export function DeliverDialog({
  open,
  onOpenChange,
  design,
  onDeliver,
  onUploaded,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  /** Se queda puesto mientras la ventana se cierra. */
  design: Design | null;
  /** Entregar sin revisión. Devuelve si se ha podido. */
  onDeliver: (design: Design) => Promise<boolean>;
  /** La versión ya está subida y esperando revisión. */
  onUploaded: (design: Design) => void;
}) {
  const [needsReview, setNeedsReview] = useState(false);
  const [file, setFile] = useState<File | null>(null);
  const [busy, setBusy] = useState(false);

  // Se prepara al abrir y no al cerrar, que se vería durante la salida; y en el render, para
  // que no nazca ni un fotograma con lo de la vez anterior.
  const [wasOpen, setWasOpen] = useState(false);
  if (open !== wasOpen) {
    setWasOpen(open);
    if (open) {
      setNeedsReview(design?.review_status === 'changes');
      setFile(null);
    }
  }

  // Soltar la imagen fuera del recuadro haría que el navegador la abriera y se fuera de la app.
  useEffect(() => {
    if (!open) return;
    const stop = (e: Event) => e.preventDefault();
    window.addEventListener('dragover', stop);
    window.addEventListener('drop', stop);
    return () => {
      window.removeEventListener('dragover', stop);
      window.removeEventListener('drop', stop);
    };
  }, [open]);

  const send = async () => {
    if (!design || busy) return;
    setBusy(true);
    try {
      if (needsReview) {
        if (!file) return;
        await uploadDesignVersion(design.id, file);
        toast.success('Entregado. Queda en revisión.');
        onUploaded(design);
      } else if (!(await onDeliver(design))) {
        return;
      }
      onOpenChange(false);
    } catch (err: unknown) {
      toast.error(err instanceof Error ? err.message : 'No se ha podido subir la imagen');
    } finally {
      setBusy(false);
    }
  };

  return (
    <AppWindow
      open={open}
      // A media subida no se cierra: no se sabría si ha llegado.
      onOpenChange={(next) => {
        if (next || !busy) onOpenChange(next);
      }}
      form={!!file || busy}
      width={440}
      title={design ? getDesignName(design) : 'Entregar'}
      description={(design && reviewContext(design)) || undefined}
      actions={
        <Button
          variant="accent"
          fullWidth
          disabled={needsReview && !file}
          status={busy ? 'loading' : 'idle'}
          loadingLabel={needsReview ? 'Subiendo' : 'Entregando'}
          onClick={() => void send()}
        >
          Entregar
        </Button>
      }
    >
      {design?.details && (
        <p className="mb-4 line-clamp-4 whitespace-pre-wrap break-words text-sm">{design.details}</p>
      )}
      <Collapse open={needsReview}>
        <div className="pb-2.5">
          <DropBox file={file} disabled={busy} onFile={setFile} />
        </div>
      </Collapse>
      <div className="rounded-nested bg-muted px-4 py-3.5">
        <Checkbox
          label="Necesita revisión"
          checked={needsReview}
          disabled={busy}
          onCheckedChange={setNeedsReview}
          className="w-full"
        />
      </div>
    </AppWindow>
  );
}

/** El recuadro para subir: se pulsa o se arrastra la imagen encima, y al tenerla la enseña. */
function DropBox({
  file,
  disabled,
  onFile,
}: {
  file: File | null;
  disabled: boolean;
  onFile: (file: File | null) => void;
}) {
  const isMobile = useIsMobile();
  const inputRef = useRef<HTMLInputElement>(null);
  const [over, setOver] = useState(false);
  const preview = useMemo(() => (file ? URL.createObjectURL(file) : null), [file]);
  useEffect(() => () => {
    if (preview) URL.revokeObjectURL(preview);
  }, [preview]);

  const pick = (picked: File | undefined) => {
    if (!picked || disabled) return;
    const problem = uploadProblem(picked);
    if (problem) toast.error(problem);
    else onFile(picked);
  };
  const onDrop = (e: DragEvent) => {
    e.preventDefault();
    setOver(false);
    pick(e.dataTransfer.files[0]);
  };

  return (
    <div
      onDragOver={(e) => {
        e.preventDefault();
        setOver(true);
      }}
      onDragLeave={(e) => {
        // Pasar por encima de lo de dentro también cuenta como salir; solo vale salir del todo.
        if (!e.currentTarget.contains(e.relatedTarget as Node | null)) setOver(false);
      }}
      onDrop={onDrop}
    >
      <input
        ref={inputRef}
        type="file"
        accept={ACCEPTED_MIME_TYPES.join(',')}
        aria-label="Imagen del diseño"
        className="hidden"
        onChange={(e) => {
          pick(e.target.files?.[0]);
          // Vacío otra vez: si no, volver a elegir la misma después de quitarla no haría nada.
          e.target.value = '';
        }}
      />
      <Swap id={preview ?? 'empty'} align="start" className="grid-cols-1">
        {preview ? (
          <div className={cn(DROP_BOX, 'relative overflow-hidden bg-muted')}>
            {/* eslint-disable-next-line @next/next/no-img-element -- es un archivo del propio equipo, sin subir */}
            <img src={preview} alt="El diseño que vas a entregar" className="h-full w-full object-contain" />
            <Button
              variant="surface"
              size="sm"
              disabled={disabled}
              className="!absolute right-2.5 top-2.5"
              onClick={() => onFile(null)}
            >
              Quitar
            </Button>
          </div>
        ) : (
          <button
            type="button"
            disabled={disabled}
            onClick={() => inputRef.current?.click()}
            className={cn(
              DROP_BOX,
              'flex flex-col items-center justify-center gap-1 border-2 border-dashed bg-muted/60 text-center outline-none transition-colors duration-color ease-color hover:border-primary-deep focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2',
              over ? 'border-primary-deep' : 'border-muted-foreground/40'
            )}
          >
            <Upload className="mb-1.5 h-6 w-6" aria-hidden />
            <span className="font-semibold">Subir diseño</span>
            <span className="text-sm text-muted-foreground">
              {isMobile ? 'JPG, PNG o WebP' : 'Arrástralo aquí o elige un archivo'}
            </span>
          </button>
        )}
      </Swap>
    </div>
  );
}
