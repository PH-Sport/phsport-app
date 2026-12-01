'use client';

/**
 * Detalle de un diseño. Es la ventana de Mochi (2026-12-01, paso 1 de la ficha en
 * `docs/mochi-reorganizacion-plan.md`): hoja desde abajo en el móvil y ventana
 * centrada en el ordenador. Todo lo que abre encima es también de Mochi (el zoom
 * de la imagen y las preguntas), porque dos capas de sistemas distintos se pelean
 * por el foco. Editar no se abre encima: la ficha se aparta mientras se edita y
 * vuelve al terminar. Datos vía useDesign (SWR), mutaciones optimistas con rollback.
 */

import { useEffect, useState } from 'react';
import Link from 'next/link';
import {
  Avatar,
  Badge,
  Button,
  Dialog,
  LinkButton,
  Menu,
  Select,
  type MenuEntry,
  type SelectOption,
} from 'mochi-ui';
import { format } from 'date-fns';
import { es } from 'date-fns/locale';
import { toast } from 'sonner';
import { DesignDetailSkeleton } from '@/components/skeletons/design-detail-skeleton';
import {
  Pencil,
  ExternalLink,
  AlertCircle,
  SearchX,
  RefreshCw,
  CheckCircle2,
  Undo2,
  Trash2,
  MoreHorizontal,
} from 'lucide-react';
import { useDesigners } from '@/lib/hooks/use-designers';
import { resolveDesigner } from '@/lib/utils/designer-display';
import { useDesign } from '@/lib/hooks/use-design';
import { useConfirm } from '@/lib/hooks/use-confirm';
import { ApiError } from '@/lib/utils/api-fetcher';
import { cn } from '@/lib/utils';
import type { Design, DesignStatus } from '@/lib/types/design';
import { STATUS_LABELS, getDesignContext } from '@/lib/types/design';
import { designStateBadge } from '@/lib/utils/review';
import { UrgencyDot, getUrgency } from '@/components/ui/urgency-dot';
import { CreateDesignDialog } from '@/components/features/designs/dialogs/create-design-dialog';
import {
  DesignReviewSection,
  useDesignReviewActions,
} from '@/components/features/review/design-review-section';

interface DesignDetailSheetProps {
  designId: string | null;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onDesignUpdated?: () => void;
  /** Conecta con el flujo de borrado de la página (cierra el modal y confirma allí). */
  onRequestDelete?: (design: Design) => void;
}

export function DesignDetailSheet({
  designId,
  open,
  onOpenChange,
  onDesignUpdated,
  onRequestDelete,
}: DesignDetailSheetProps) {
  const [editing, setEditing] = useState(false);
  const [updating, setUpdating] = useState(false);

  const { design: loaded, error, isLoading, mutate } = useDesign(designId, open);
  const { designers } = useDesigners();
  const { confirm, isOpen, options, handleConfirm, handleCancel } = useConfirm();

  // Las pantallas sueltan el diseño al cerrar, antes de que la ventana de Mochi
  // acabe de irse: sin esto se vaciaría a media salida. Se queda el último.
  const [lastDesign, setLastDesign] = useState<Design | null>(null);
  useEffect(() => {
    if (loaded) setLastDesign(loaded);
  }, [loaded]);
  const design = loaded ?? (open ? undefined : lastDesign ?? undefined);

  // La ventana de Mochi 0.4.0 mide la pantalla una vez, al montarse, y solo vuelve a
  // medir con el evento `resize`. Si se monta con la página a medio pintar, se queda
  // con un ancho que no es: en el móvil salía de 450 px en una pantalla de 390 y se
  // cortaba por la derecha (pasaba al entrar por `/disenos?open=…` tras haber visto
  // Diseños). Al abrir, se le pide que vuelva a medir. Avisado a la sesión de Mochi
  // (2026-12-01): cuando lo arregle allí, esto sobra.
  useEffect(() => {
    if (!open) return;
    const frame = requestAnimationFrame(() => window.dispatchEvent(new Event('resize')));
    return () => cancelAnimationFrame(frame);
  }, [open]);

  // La pregunta también se va con animación: guarda su texto mientras se cierra.
  const [shownOptions, setShownOptions] = useState(options);
  useEffect(() => {
    if (options) setShownOptions(options);
  }, [options]);

  const dz: ReturnType<typeof resolveDesigner> = design
    ? resolveDesigner(design, designers)
    : { kind: 'none' };
  const notFound = error instanceof ApiError && error.status === 404;
  const urgency = design ? getUrgency(design.deadline_at, design.status === 'DELIVERED') : null;

  const handleEditComplete = () => {
    mutate();
    onDesignUpdated?.();
  };

  // Criterio 2 del plan (paso 3 de la ficha, 2026-12-01): solo se pregunta lo que no
  // se deshace en un toque. Entregar y reasignar se hacen al momento y el aviso trae
  // «Deshacer»; volver a pendiente sigue preguntando.
  const patchDesign = async (id: string, path: 'status' | 'assignee', body: object) => {
    const response = await fetch(`/api/designs/${id}/${path}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
    });
    if (!response.ok) throw new Error(path === 'status' ? 'Error al actualizar estado' : 'Error al asignar');
  };

  // «Deshacer» va contra el diseño de entonces, no contra el que esté abierto al
  // pulsarlo: por eso escribe directamente y después refresca ficha y listas.
  const undoAction = (done: string, run: () => Promise<void>) => ({
    label: 'Deshacer',
    onClick: () => {
      run()
        .then(() => {
          mutate();
          onDesignUpdated?.();
          toast.success(done);
        })
        .catch((err: unknown) => toast.error(err instanceof Error ? err.message : 'No se ha podido deshacer'));
    },
  });

  const writeStatus = async (target: Design, newStatus: DesignStatus) => {
    setUpdating(true);
    try {
      await mutate(
        async () => {
          await patchDesign(target.id, 'status', { status: newStatus });
          return { ...target, status: newStatus };
        },
        { optimisticData: { ...target, status: newStatus }, rollbackOnError: true, revalidate: true }
      );
      onDesignUpdated?.();
      return true;
    } catch (err: unknown) {
      toast.error(err instanceof Error ? err.message : 'Error al actualizar estado');
      return false;
    } finally {
      setUpdating(false);
    }
  };

  const handleStatusChange = async (newStatus: DesignStatus) => {
    if (!design) return;
    const target = design;
    if (newStatus === 'DELIVERED') {
      if (await writeStatus(target, 'DELIVERED')) {
        toast.success('Entregado', {
          action: undoAction('Vuelve a pendiente', () => patchDesign(target.id, 'status', { status: 'BACKLOG' })),
        });
      }
      return;
    }
    const confirmed = await confirm({
      title: '¿Volver a pendiente?',
      description: `¿Seguro que quieres cambiar «${target.title}» de ${STATUS_LABELS[target.status]} a ${STATUS_LABELS[newStatus]}?`,
      confirmText: 'Sí, cambiar',
      cancelText: 'Cancelar',
      variant: 'warning',
    });
    if (!confirmed) return;
    if (await writeStatus(target, newStatus)) toast.success('Vuelve a pendiente');
  };

  const handleAssign = async (designerId: string) => {
    if (!design || design.designer_id === designerId) return;
    const target = design;
    const previous = target.designer_id ?? null;
    const targetName = designers.find((u) => u.id === designerId)?.displayName ?? 'otra persona';
    try {
      await mutate(
        async () => {
          await patchDesign(target.id, 'assignee', { designer_id: designerId });
          return { ...target, designer_id: designerId };
        },
        { optimisticData: { ...target, designer_id: designerId }, rollbackOnError: true, revalidate: true }
      );
      onDesignUpdated?.();
      // Se deshace devolviéndolo a quien lo tenía. A un exmiembro no se puede: la
      // API solo asigna a quien recibe asignaciones.
      const canUndo = previous === null || designers.some((d) => d.id === previous);
      toast.success(
        `Asignado a ${targetName}`,
        canUndo
          ? { action: undoAction('Vuelve a quien lo tenía', () => patchDesign(target.id, 'assignee', { designer_id: previous })) }
          : undefined
      );
    } catch (err: unknown) {
      toast.error(err instanceof Error ? err.message : 'Error al asignar');
    }
  };

  // La revisión: su acción principal va al pie, junto al «⋯» (paso 3 de la ficha).
  const reviewActions = useDesignReviewActions({
    designId: design?.id ?? null,
    designerId: design?.designer_id,
    onChanged: () => {
      // Subir lo da por entregado: la ficha y la lista de fuera lo tienen que ver.
      mutate();
      onDesignUpdated?.();
    },
  });

  const primaryButton = !design ? null : reviewActions.primary === 'review' ? (
    <LinkButton as={Link} href={`/revision?d=${design.id}`} variant="accent" fullWidth>
      Revisar
    </LinkButton>
  ) : reviewActions.primary ? (
    <Button
      variant="accent"
      fullWidth
      status={reviewActions.uploading ? 'loading' : 'idle'}
      loadingLabel="Subiendo"
      onClick={reviewActions.pickFile}
    >
      {reviewActions.primary === 'upload' ? 'Subir a revisión' : 'Nueva versión'}
    </Button>
  ) : null;

  const state = design ? designStateBadge(design.status, design.review_status) : null;

  // Quien ya no está en el equipo sigue saliendo (sin poder elegirlo) para que la
  // ficha diga a quién estaba asignado.
  const designerOptions: SelectOption[] = designers.map((m) => ({ value: m.id, label: m.displayName }));
  if (design?.designer_id && dz.kind === 'former') {
    designerOptions.push({ value: design.designer_id, label: `${dz.name} · exmiembro`, disabled: true });
  }

  const menuItems: MenuEntry[] = design
    ? [
        { id: 'editar', label: 'Editar', icon: <Pencil className="h-4 w-4" />, onSelect: () => setEditing(true) },
        ...(design.folder_url
          ? [
              {
                id: 'drive',
                label: 'Abrir carpeta de Drive',
                icon: <ExternalLink className="h-4 w-4" />,
                onSelect: () => window.open(design.folder_url!, '_blank', 'noopener,noreferrer'),
              },
            ]
          : []),
        { type: 'separator' as const },
        design.status === 'BACKLOG'
          ? {
              id: 'entregar',
              label: 'Entregar sin subir',
              icon: <CheckCircle2 className="h-4 w-4" />,
              disabled: updating,
              onSelect: () => void handleStatusChange('DELIVERED'),
            }
          : {
              id: 'pendiente',
              label: 'Volver a pendiente',
              icon: <Undo2 className="h-4 w-4" />,
              disabled: updating,
              onSelect: () => void handleStatusChange('BACKLOG'),
            },
        ...(onRequestDelete
          ? [
              { type: 'separator' as const },
              {
                id: 'eliminar',
                label: 'Eliminar diseño',
                icon: <Trash2 className="h-4 w-4" />,
                destructive: true,
                onSelect: () => {
                  onOpenChange(false);
                  onRequestDelete(design);
                },
              },
            ]
          : []),
      ]
    : [];

  return (
    <>
      <Dialog
        // Mientras se edita, la ficha se aparta (no se apila otra ventana encima).
        open={open && !editing}
        onOpenChange={onOpenChange}
        width={448}
        title={
          design
            ? design.title
            : error
              ? notFound
                ? 'Diseño no encontrado'
                : 'Error al cargar'
              : 'Diseño'
        }
        description={
          design ? [design.player, getDesignContext(design)].filter(Boolean).join(' · ') || undefined : undefined
        }
        actions={
          design ? (
            // En una fila propia: el pie de Mochi parte la línea y el botón a todo el
            // ancho caía debajo del «⋯». Así el «⋯» queda a la izquierda y la acción
            // principal ocupa el resto.
            <div className="flex w-full items-center gap-2.5">
              <Menu items={menuItems} label="Más acciones" placement="top-start">
                <Button variant="surface" iconOnly aria-label="Más acciones">
                  <MoreHorizontal className="h-5 w-5" />
                </Button>
              </Menu>
              {primaryButton}
            </div>
          ) : undefined
        }
      >
        {isLoading ? (
          <DesignDetailSkeleton />
        ) : error ? (
          <div className="flex flex-col items-center justify-center gap-5 px-6 py-12 text-center">
            <div
              className={cn(
                'flex h-14 w-14 items-center justify-center rounded-full',
                notFound ? 'bg-status-warning/10' : 'bg-destructive/10'
              )}
            >
              {notFound ? (
                <SearchX className="h-7 w-7 text-status-warning" />
              ) : (
                <AlertCircle className="h-7 w-7 text-destructive" />
              )}
            </div>
            <div className="space-y-1">
              <p className="mx-auto max-w-xs text-sm text-muted-foreground">
                {notFound
                  ? 'Este diseño puede haber sido eliminado o el enlace es incorrecto.'
                  : 'No se pudo cargar la información. Comprueba tu conexión e inténtalo de nuevo.'}
              </p>
            </div>
            {!notFound && (
              <button
                onClick={() => mutate()}
                className="flex h-11 items-center gap-2 rounded-xl border border-border px-4 text-sm font-medium transition-colors hover:bg-muted/40 md:h-9"
              >
                <RefreshCw className="h-4 w-4" />
                Reintentar
              </button>
            )}
          </div>
        ) : design ? (
          <>
            {/* Cuerpo: el título y el jugador ya los pinta la cabecera de Mochi. Lo
                secundario (editar, Drive, entregar sin subir, eliminar) está en el «⋯»
                del pie (paso 2 de la ficha, 2026-12-01). */}
            <div className="space-y-5 pt-1">
              <div className="flex items-center justify-between">
                <span className="text-sm text-muted-foreground">Estado</span>
                {/* Una sola etiqueta: la entrega y la revisión juntas. */}
                <Badge variant={state.variant}>{state.label}</Badge>
              </div>

              <div className="flex items-center justify-between gap-3">
                <span className="text-sm text-muted-foreground">Diseñador</span>
                <div className="flex min-w-0 items-center gap-2">
                  {dz.kind !== 'none' && (
                    <Avatar name={dz.name} src={dz.kind === 'active' ? dz.avatarUrl : null} size="sm" alt="" />
                  )}
                  {/* En el móvil abre el selector del propio teléfono. */}
                  <Select
                    size="sm"
                    label="Diseñador"
                    placeholder="Sin asignar"
                    value={design.designer_id ?? undefined}
                    options={designerOptions}
                    onValueChange={(id) => void handleAssign(id)}
                  />
                </div>
              </div>

              {/* Entrega */}
              <div className="flex items-center justify-between">
                <span className="text-sm text-muted-foreground">Entrega</span>
                <span className="flex items-center gap-2">
                  <UrgencyDot level={urgency} />
                  <span
                    className={cn(
                      'font-mono tabular text-sm',
                      urgency === 'h24' || urgency === 'overdue'
                        ? 'font-semibold text-destructive'
                        : 'text-foreground'
                    )}
                  >
                    {format(new Date(design.deadline_at), "d MMM yyyy, HH:mm", { locale: es })}
                  </span>
                </span>
              </div>

              {/* Detalles — texto libre específico del tipo de pieza */}
              {design.details && (
                <div>
                  <span className="text-sm text-muted-foreground">Detalles</span>
                  <p className="mt-1 text-sm whitespace-pre-wrap">{design.details}</p>
                </div>
              )}

              {/* Revisión: subir la imagen, ver opiniones y descargar el original */}
              <DesignReviewSection designId={design.id} designTitle={design.title} actions={reviewActions} />
            </div>
          </>
        ) : null}
      </Dialog>

      {/* La pregunta, ventana de Mochi encima de la ficha (Mochi las apila bien). */}
      <Dialog
        open={isOpen}
        onOpenChange={(next) => {
          if (!next) handleCancel();
        }}
        role="alertdialog"
        title={shownOptions?.title ?? ''}
        description={shownOptions?.description}
        actions={
          <>
            <Button variant="surface" onClick={handleCancel}>
              {shownOptions?.cancelText || 'Cancelar'}
            </Button>
            <Button onClick={handleConfirm}>{shownOptions?.confirmText || 'Confirmar'}</Button>
          </>
        }
      />

      {design && (
        <CreateDesignDialog
          open={editing}
          onOpenChange={setEditing}
          onDesignCreated={handleEditComplete}
          design={design}
        />
      )}
    </>
  );
}
