'use client';

/**
 * Detalle de un diseño, hecho desde cero con Mochi (2026-12-01, fase C de
 * `docs/mochi-reorganizacion-plan.md`). Es su ventana: hoja desde abajo en el móvil
 * y ventana centrada en el ordenador (decisión 3: se queda la ventana, no un panel).
 * De arriba abajo:
 * - el jugador como título, y la competición y el partido debajo;
 * - una línea con el estado y la entrega;
 * - la imagen en grande, si ya hay versión (se toca para verla entera);
 * - una tarjeta con el diseñador (un solo control) y los detalles;
 * - otra con la revisión;
 * - una sola acción principal abajo, según el momento. Si aún no se ha subido nada,
 *   «Entregar sin subir» va a su lado, a la vista (decisión 2: subir es lo principal).
 * El «⋯» y cerrar van arriba a la derecha; lo raro (editar, Drive, otra versión,
 * volver a pendiente, eliminar) está en el «⋯».
 *
 * Todo lo que abre encima es también de Mochi (el zoom de la imagen y las preguntas),
 * porque dos capas de sistemas distintos se pelean por el foco. Editar no se abre
 * encima: la ficha se aparta mientras se edita y vuelve al terminar. Datos vía
 * useDesign (SWR), mutaciones optimistas con rollback.
 */

import { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import {
  Badge,
  Button,
  Dialog,
  LinkButton,
  Menu,
  Select,
  type MenuEntry,
  type SelectOption,
} from 'mochi-ui';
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
  Upload,
  X,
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
import { formatDeadlineInPhrase } from '@/lib/utils/deadline';
import { getDesignName } from '@/lib/utils/design-list';
import { UrgencyDot, getUrgency } from '@/components/ui/urgency-dot';
import { CreateDesignDialog } from '@/components/features/designs/dialogs/create-design-dialog';
import {
  DesignReviewHero,
  DesignReviewSection,
  useDesignReviewActions,
} from '@/components/features/review/design-review-section';

/**
 * Hueco a la derecha del título para el «⋯» y cerrar, que van encima en la esquina:
 * la cabecera de Mochi no admite botones (pedido a la sesión de Mochi). Dos botones
 * pequeños de 36 px y su separación.
 */
const CORNER_GAP = 'block pr-[84px]';

interface DesignDetailSheetProps {
  designId: string | null;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  /** También se llama al eliminar el diseño: la pantalla de debajo vuelve a cargar. */
  onDesignUpdated?: () => void;
}

export function DesignDetailSheet({
  designId,
  open,
  onOpenChange,
  onDesignUpdated,
}: DesignDetailSheetProps) {
  const [editing, setEditing] = useState(false);
  // Al abrir, el foco va al contenido y no al primer botón: si no, «Cerrar» salía
  // con su anillo de foco cada vez, sin haber tocado el teclado.
  const contentRef = useRef<HTMLDivElement>(null);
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
  const design = loaded ?? (open ? undefined : (lastDesign ?? undefined));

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
    if (!response.ok)
      throw new Error(path === 'status' ? 'Error al actualizar estado' : 'Error al asignar');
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
        .catch((err: unknown) =>
          toast.error(err instanceof Error ? err.message : 'No se ha podido deshacer')
        );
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
        {
          optimisticData: { ...target, status: newStatus },
          rollbackOnError: true,
          revalidate: true,
        }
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
          action: undoAction('Vuelve a pendiente', () =>
            patchDesign(target.id, 'status', { status: 'BACKLOG' })
          ),
        });
      }
      return;
    }
    const confirmed = await confirm({
      title: '¿Volver a pendiente?',
      description: `¿Seguro que quieres cambiar «${getDesignName(target)}» de ${STATUS_LABELS[target.status]} a ${STATUS_LABELS[newStatus]}?`,
      confirmText: 'Sí, cambiar',
      cancelText: 'Cancelar',
      variant: 'warning',
    });
    if (!confirmed) return;
    if (await writeStatus(target, newStatus)) toast.success('Vuelve a pendiente');
  };

  // Eliminar vive aquí, en el «⋯» de la ficha, y no en cada pantalla: así es igual
  // la abras desde donde la abras (Mario, P1.6 de la auditoría de cierre,
  // 2026-12-04). Hasta entonces solo se podía desde Diseños. Puede quien puede
  // abrir la ficha: la base deja borrar a todo el departamento creativo.
  const handleDelete = async () => {
    if (!design) return;
    const target = design;
    const confirmed = await confirm({
      title: '¿Eliminar este diseño?',
      description: `«${getDesignName(target)}» se borra para todo el equipo. No se puede deshacer.`,
      confirmText: 'Eliminar',
      cancelText: 'Cancelar',
      variant: 'danger',
    });
    if (!confirmed) return;
    setUpdating(true);
    try {
      const res = await fetch(`/api/designs/${target.id}`, { method: 'DELETE' });
      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        throw new Error(data.error || 'No se ha podido eliminar el diseño');
      }
      toast.success('Diseño eliminado');
      onOpenChange(false);
      onDesignUpdated?.();
    } catch (e) {
      toast.error(e instanceof Error ? e.message : 'No se ha podido eliminar el diseño');
    } finally {
      setUpdating(false);
    }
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
        {
          optimisticData: { ...target, designer_id: designerId },
          rollbackOnError: true,
          revalidate: true,
        }
      );
      onDesignUpdated?.();
      // Se deshace devolviéndolo a quien lo tenía. A un exmiembro no se puede: la
      // API solo asigna a quien recibe asignaciones.
      const canUndo = previous === null || designers.some((d) => d.id === previous);
      toast.success(
        `Asignado a ${targetName}`,
        canUndo
          ? {
              action: undoAction('Vuelve a quien lo tenía', () =>
                patchDesign(target.id, 'assignee', { designer_id: previous })
              ),
            }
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
      icon={<Upload className="h-4 w-4" />}
      status={reviewActions.uploading ? 'loading' : 'idle'}
      loadingLabel="Subiendo"
      onClick={reviewActions.pickFile}
    >
      {reviewActions.primary === 'upload' ? 'Subir a revisión' : 'Subir versión nueva'}
    </Button>
  ) : null;

  // Decisión 2 (2026-12-01): mientras no se ha subido nada, subir es lo principal y
  // entregar sin subir va al lado, a la vista. Con versión, entregar ya no tiene
  // sentido como botón (subir lo da por entregado) y vive en el «⋯».
  const deliverAside = design?.status === 'BACKLOG' && reviewActions.primary === 'upload';
  // Subir otra versión cuando no es lo que toca (ya está en revisión o aprobada):
  // pasa poco, así que va al «⋯».
  const uploadInMenu = !!reviewActions.latest && reviewActions.primary !== 'new_version';

  const state = design ? designStateBadge(design.status, design.review_status) : null;
  const late = urgency === 'overdue';

  // Quien ya no está en el equipo sigue saliendo (sin poder elegirlo) para que la
  // ficha diga a quién estaba asignado.
  const designerOptions: SelectOption[] = designers.map((m) => ({
    value: m.id,
    label: m.displayName,
  }));
  if (design?.designer_id && dz.kind === 'former') {
    designerOptions.push({
      value: design.designer_id,
      label: `${dz.name} · exmiembro`,
      disabled: true,
    });
  }

  const menuItems: MenuEntry[] = design
    ? [
        {
          id: 'editar',
          label: 'Editar',
          icon: <Pencil className="h-4 w-4" />,
          onSelect: () => setEditing(true),
        },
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
        ...(uploadInMenu
          ? [
              {
                id: 'version',
                label: 'Subir otra versión',
                icon: <Upload className="h-4 w-4" />,
                disabled: reviewActions.uploading,
                onSelect: reviewActions.pickFile,
              },
            ]
          : []),
        ...(design.status === 'BACKLOG' && !deliverAside
          ? [
              { type: 'separator' as const },
              {
                id: 'entregar',
                label: 'Entregar sin subir',
                icon: <CheckCircle2 className="h-4 w-4" />,
                disabled: updating,
                onSelect: () => void handleStatusChange('DELIVERED'),
              },
            ]
          : []),
        ...(design.status === 'DELIVERED'
          ? [
              { type: 'separator' as const },
              {
                id: 'pendiente',
                label: 'Volver a pendiente',
                icon: <Undo2 className="h-4 w-4" />,
                disabled: updating,
                onSelect: () => void handleStatusChange('BACKLOG'),
              },
            ]
          : []),
        { type: 'separator' as const },
        {
          id: 'eliminar',
          label: 'Eliminar diseño',
          icon: <Trash2 className="h-4 w-4" />,
          destructive: true,
          disabled: updating,
          onSelect: () => void handleDelete(),
        },
      ]
    : [];

  // El jugador es el título: es por lo que el equipo busca y nombra cada diseño.
  // Sin jugador (una pieza de club, un cartel), el título del diseño.
  const heading = design ? getDesignName(design) : null;
  const subtitle = design
    ? [design.player ? design.title : null, getDesignContext(design)].filter(Boolean).join(' · ')
    : '';

  const footer =
    design && primaryButton ? (
      <div className="flex w-full items-center gap-2.5">
        {deliverAside && (
          <Button
            variant="surface"
            disabled={updating}
            onClick={() => void handleStatusChange('DELIVERED')}
          >
            Entregar sin subir
          </Button>
        )}
        <div className="min-w-0 flex-1">{primaryButton}</div>
      </div>
    ) : undefined;

  return (
    <>
      <Dialog
        // Mientras se edita, la ficha se aparta (no se apila otra ventana encima).
        open={open && !editing}
        onOpenChange={onOpenChange}
        width={480}
        title={
          <span className={CORNER_GAP}>
            {heading ??
              (error ? (notFound ? 'Diseño no encontrado' : 'Error al cargar') : 'Diseño')}
          </span>
        }
        description={subtitle ? <span className={CORNER_GAP}>{subtitle}</span> : undefined}
        actions={footer}
        initialFocus={contentRef}
      >
        <div ref={contentRef} tabIndex={-1} className="outline-none">
          {/* La esquina: «⋯» y cerrar. Se cuelga de la ventana (no del cuerpo, que se
            desplaza) y se alinea con la primera línea del título; en la hoja del
            móvil el título baja por el tirador. */}
          <div className="absolute right-[22px] top-[21px] z-10 flex items-center gap-2 [[data-presentation=sheet]_&]:right-[18px] [[data-presentation=sheet]_&]:top-[26px]">
            {design && (
              <Menu items={menuItems} label="Más acciones" placement="bottom-end">
                <Button variant="surface" size="sm" iconOnly aria-label="Más acciones">
                  <MoreHorizontal className="h-4 w-4" />
                </Button>
              </Menu>
            )}
            <Button
              variant="surface"
              size="sm"
              iconOnly
              aria-label="Cerrar"
              onClick={() => onOpenChange(false)}
            >
              <X className="h-4 w-4" />
            </Button>
          </div>

          {reviewActions.fileInput}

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
              <p className="mx-auto max-w-xs text-sm text-muted-foreground">
                {notFound
                  ? 'Este diseño puede haber sido eliminado o el enlace es incorrecto.'
                  : 'No se pudo cargar la información. Comprueba tu conexión e inténtalo de nuevo.'}
              </p>
              {!notFound && (
                <Button
                  variant="surface"
                  icon={<RefreshCw className="h-4 w-4" />}
                  onClick={() => void mutate()}
                >
                  Reintentar
                </Button>
              )}
            </div>
          ) : design && state ? (
            <div className="space-y-4">
              {/* Estado y entrega en una sola línea: una etiqueta que junta la entrega
                y la revisión, y cuándo vence. */}
              <div className="flex flex-wrap items-center gap-x-3 gap-y-1.5">
                <Badge variant={state.variant}>{state.label}</Badge>
                <span className="flex items-center gap-1.5 text-sm">
                  <UrgencyDot level={urgency} />
                  <span
                    className={cn(
                      late ? 'font-semibold text-destructive' : 'text-muted-foreground'
                    )}
                  >
                    {late ? 'Atrasado · ' : 'Entrega '}
                    {formatDeadlineInPhrase(new Date(design.deadline_at))}
                  </span>
                </span>
              </div>

              <DesignReviewHero designTitle={heading ?? design.title} actions={reviewActions} />

              {/* Lo que se cambia aquí mismo: el diseñador. Los detalles del encargo
                van debajo, en la misma tarjeta, porque son de quien lo hace. */}
              <div className="rounded-[24px] border border-border px-4">
                <div className="flex min-h-14 items-center justify-between gap-3 py-2">
                  <span className="text-sm text-muted-foreground">Diseñador</span>
                  {/* Un solo control. En el móvil abre el selector del propio teléfono. */}
                  <Select
                    size="sm"
                    label="Diseñador"
                    placeholder="Sin asignar"
                    value={design.designer_id ?? undefined}
                    options={designerOptions}
                    onValueChange={(id) => void handleAssign(id)}
                  />
                </div>
                {design.details && (
                  <div className="border-t border-border py-3">
                    <span className="text-sm text-muted-foreground">Detalles</span>
                    <p className="mt-1 whitespace-pre-wrap text-sm">{design.details}</p>
                  </div>
                )}
              </div>

              <DesignReviewSection designId={design.id} actions={reviewActions} />
            </div>
          ) : null}
        </div>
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
        // Confirmar un borrado lleva el botón rojo; lo demás, el principal de siempre.
        actions={
          <>
            <Button variant="surface" onClick={handleCancel}>
              {shownOptions?.cancelText || 'Cancelar'}
            </Button>
            <Button variant={shownOptions?.variant === 'danger' ? 'danger' : 'accent'} onClick={handleConfirm}>
              {shownOptions?.confirmText || 'Confirmar'}
            </Button>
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
