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
 * - una sola acción principal abajo, según el momento: «Entregar», que abre su ventana
 *   (`dialogs/deliver-dialog.tsx`), o «Revisar». Mientras Revisión no sea para el equipo
 *   (`access.review`), «Entregar» entrega sin abrir nada.
 * El «⋯» y cerrar van arriba a la derecha; lo raro (editar, Drive, otra versión,
 * volver a pendiente, eliminar) está en el «⋯».
 *
 * Todo lo que abre encima es también de Mochi (el zoom de la imagen y las preguntas),
 * porque dos capas de sistemas distintos se pelean por el foco. Editar y entregar no se
 * abren encima: la ficha se aparta y vuelve al terminar. Datos vía
 * useDesign (SWR), mutaciones optimistas con rollback.
 *
 * Se pinta de entrada con el diseño de la lista desde la que se abre (`knownDesign`), que
 * trae las mismas columnas, y se confirma por detrás. Con eso se mira, pero no se escribe:
 * toda acción espera a lo que diga la base (`confirmed`), o guardar una edición abierta
 * con datos de hace un rato pisaría lo que otra persona acaba de cambiar.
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
import { toast } from '@/components/ui/toast';
import { PageTransition } from '@/components/ui/page-transition';
import {
  DesignDetailActionSkeleton,
  DesignDetailSkeleton,
  DesignDetailSubtitleSkeleton,
} from '@/components/skeletons/design-detail-skeleton';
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
import { useAuth } from '@/lib/auth/auth-context';
import { useDesigners, useOutsideDesigners } from '@/lib/hooks/use-designers';
import { resolveDesigner } from '@/lib/utils/designer-display';
import { useDesign } from '@/lib/hooks/use-design';
import { useConfirm } from '@/lib/hooks/use-confirm';
import { patchDesignStatus, useDesignStatusChange } from '@/lib/hooks/use-design-status';
import { DESIGN_STATUS_COPY } from '@/lib/utils/design-status-copy';
import { ApiError, apiFetcher } from '@/lib/utils/api-fetcher';
import { cn } from '@/lib/utils';
import type { Design } from '@/lib/types/design';
import { getDesignContext } from '@/lib/types/design';
import { mergeDesigns } from '@/lib/utils/designer-week';
import { designStateBadge, needsDelivery, withStatus } from '@/lib/utils/review';
import { formatDeadlineInPhrase, getUrgency } from '@/lib/utils/deadline';
import { getDesignName } from '@/lib/utils/design-list';
import { UrgencyDot } from '@/components/ui/urgency-dot';
import { Surface } from '@/components/ui/surface';
import { CreateDesignDialog, DeliverDialog } from '@/components/features/designs/design-windows';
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

/** Lo que se espera a la base antes de dar una acción por imposible. */
const CONFIRM_TIMEOUT_MS = 8000;
/** Por qué se corta esa espera cuando no es por tiempo. */
const CLOSED = 'closed';

interface DesignDetailSheetProps {
  designId: string | null;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  /** El diseño tal como lo tiene la lista de debajo, si está en ella. */
  knownDesign?: Design | null;
  /** También se llama al eliminar el diseño: la pantalla de debajo vuelve a cargar. */
  onDesignUpdated?: () => void;
}

export function DesignDetailSheet({
  designId,
  open,
  onOpenChange,
  knownDesign,
  onDesignUpdated,
}: DesignDetailSheetProps) {
  const [editing, setEditing] = useState(false);
  const [delivering, setDelivering] = useState(false);
  // Al abrir, el foco va al contenido y no al primer botón: si no, «Cerrar» salía
  // con su anillo de foco cada vez, sin haber tocado el teclado.
  const contentRef = useRef<HTMLDivElement>(null);
  const [updating, setUpdating] = useState(false);

  const { design: loaded, error, isLoading, isValidating, mutate } = useDesign(designId, open);
  const { designers } = useDesigners();
  const { access } = useAuth();
  const { confirm, isOpen, options, handleConfirm, handleCancel } = useConfirm();

  // Las pantallas sueltan el diseño al cerrar, antes de que la ventana de Mochi
  // acabe de irse: sin esto se vaciaría a media salida. Se queda el último.
  const [lastDesign, setLastDesign] = useState<Design | null>(null);
  // De lo pedido y lo de la lista, lo que se tocó más tarde; a igualdad, lo pedido. Si la
  // petición falla, la lista no cuenta: puede ser un diseño que ya no existe.
  const known = !error && knownDesign?.id === designId ? knownDesign : null;
  const [current] = mergeDesigns(loaded ? [loaded] : [], known ? [known] : []);
  useEffect(() => {
    if (open && current) setLastDesign(current);
  }, [open, current]);
  const design = open ? current : (lastDesign ?? undefined);
  const loading = isLoading && !design;

  // Lo que se ve es lo que acaba de decir la base. No basta con que haya contestado: la
  // lista de debajo puede traer algo más nuevo, y al reabrir enseguida no se vuelve a pedir.
  const isFresh = !!loaded && current === loaded && !isValidating && !error;
  const checking = useRef<AbortController | null>(null);
  // Al cerrar o pasar a otro diseño, lo que se tocó en este ya no va con nadie.
  useEffect(() => () => checking.current?.abort(CLOSED), [open, designId]);
  // El diseño sobre el que se escribe, o nada si no se ha podido comprobar. Se pide aparte,
  // con un tope de espera: una petición colgada por mala cobertura dejaba el botón muerto.
  const confirmed = async (): Promise<Design | null> => {
    if (isFresh) return loaded;
    if (!designId || checking.current) return null;
    const check = new AbortController();
    checking.current = check;
    const timer = setTimeout(() => check.abort(), CONFIRM_TIMEOUT_MS);
    setUpdating(true);
    try {
      const fresh = await apiFetcher<Design>(`/api/designs/${designId}`, check.signal);
      await mutate(fresh, { revalidate: false });
      return check.signal.reason === CLOSED ? null : fresh;
    } catch (e) {
      if (check.signal.reason === CLOSED) return null;
      // Ya no existe: que lo diga la propia ficha.
      if (e instanceof ApiError && e.status === 404) void mutate();
      else toast.error('No se ha podido conectar. Prueba otra vez.');
      return null;
    } finally {
      clearTimeout(timer);
      checking.current = null;
      setUpdating(false);
    }
  };

  // La pregunta también se va con animación: guarda su texto mientras se cierra.
  const [shownOptions, setShownOptions] = useState(options);
  useEffect(() => {
    if (options) setShownOptions(options);
  }, [options]);

  const { outside, loading: loadingNames } = useOutsideDesigners(design ? [design] : []);
  const notFound = error instanceof ApiError && error.status === 404;
  const urgency = design ? getUrgency(design.deadline_at, design.status === 'DELIVERED') : null;

  // Lo guardado entra ya, sin esperar a volver a pedirlo: si no, la ventana de editar y la
  // ficha enseñaban lo de antes mientras una se cerraba y la otra volvía (F3.17).
  const handleEditComplete = (saved?: Design) => {
    void (saved ? mutate(saved) : mutate());
    onDesignUpdated?.();
  };

  // Criterio 2 del plan (paso 3 de la ficha, 2026-12-01): solo se pregunta lo que no
  // se deshace en un toque. Reasignar se hace al momento y el aviso trae «Deshacer».
  const patchAssignee = async (id: string, designerId: string | null) => {
    const response = await fetch(`/api/designs/${id}/assignee`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ designer_id: designerId }),
    });
    if (!response.ok) throw new Error('No se ha podido asignar');
  };

  const refreshAll = () => {
    mutate();
    onDesignUpdated?.();
  };

  // «Deshacer» va contra el diseño de entonces, no contra el que esté abierto al
  // pulsarlo: por eso escribe directamente y después refresca ficha y listas.
  const undoAction = (done: string, run: () => Promise<void>) => ({
    label: DESIGN_STATUS_COPY.undo,
    onClick: () => {
      run()
        .then(() => {
          refreshAll();
          toast.success(done);
        })
        .catch(() => toast.error(DESIGN_STATUS_COPY.undoFailed));
    },
  });

  // Entregar y volver a pendiente: lo mismo que en la Semana de quien diseña. Aquí la escritura es
  // optimista: la ficha cambia al momento y vuelve atrás si falla.
  const statusActions = useDesignStatusChange({
    confirm,
    write: async (target, newStatus) => {
      setUpdating(true);
      const skipsReview = access.review && newStatus === 'DELIVERED';
      const next = skipsReview ? withStatus(target, newStatus) : { ...target, status: newStatus };
      try {
        await mutate(
          async () => {
            await patchDesignStatus(target.id, newStatus, skipsReview ? (target.review_status ?? null) : undefined);
            return next;
          },
          {
            optimisticData: next,
            rollbackOnError: true,
            revalidate: true,
          }
        );
        onDesignUpdated?.();
        void reviewActions.refresh();
      } catch (err) {
        // Puede haber cambiado entretanto: que se vea cómo está.
        refreshAll();
        void reviewActions.refresh();
        throw err;
      } finally {
        setUpdating(false);
      }
    },
    onUndone: refreshAll,
  });

  // Eliminar vive aquí, en el «⋯» de la ficha, y no en cada pantalla: así es igual
  // la abras desde donde la abras (Mario, P1.6 de la auditoría de cierre,
  // 2026-12-04). Hasta entonces solo se podía desde Diseños. Puede quien puede
  // abrir la ficha: la base deja borrar a todo el departamento creativo.
  const handleDelete = async () => {
    const target = await confirmed();
    if (!target) return;
    const accepted = await confirm({
      title: '¿Eliminar este diseño?',
      description: `«${getDesignName(target)}» se borra para todo el equipo. No se puede deshacer.`,
      confirmText: 'Eliminar',
      cancelText: 'Cancelar',
      variant: 'danger',
    });
    if (!accepted) return;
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
    const target = await confirmed();
    if (!target || target.designer_id === designerId) return;
    const previous = target.designer_id ?? null;
    const targetName = designers.find((u) => u.id === designerId)?.displayName ?? 'otra persona';
    try {
      await mutate(
        async () => {
          await patchAssignee(target.id, designerId);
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
                patchAssignee(target.id, previous)
              ),
            }
          : undefined
      );
    } catch (err: unknown) {
      toast.error(err instanceof Error ? err.message : 'No se ha podido asignar');
    }
  };

  // Si mientras tanto alguien ya lo ha entregado, o lo ha devuelto, no se repite: la ficha
  // ya enseña cómo está.
  const deliver = async () => {
    const target = await confirmed();
    if (!target) return;
    if (access.review) {
      if (needsDelivery(target)) setDelivering(true);
    } else if (target.status === 'BACKLOG') await statusActions.deliver(target);
  };
  const backToPending = async () => {
    const target = await confirmed();
    if (target?.status === 'DELIVERED') await statusActions.backToPending(target);
  };

  // La revisión: su acción principal va al pie, junto al «⋯» (paso 3 de la ficha).
  // Sin diseño no pide nada ni propone subir: así se queda con Revisión escondida.
  const reviewActions = useDesignReviewActions({
    designId: access.review ? (design?.id ?? null) : null,
    designerId: design?.designer_id,
    designStatus: design?.status,
    knownStatus: design?.review_status,
    onChanged: () => {
      // Subir lo da por entregado: la ficha y la lista de fuera lo tienen que ver.
      mutate();
      onDesignUpdated?.();
    },
  });

  const canDeliver = access.review ? reviewActions.primary === 'deliver' : design?.status === 'BACKLOG';

  const primaryButton = !design ? null : reviewActions.primary === 'review' ? (
    <LinkButton as={Link} href={`/revision?d=${design.id}`} variant="accent" fullWidth>
      Revisar
    </LinkButton>
  ) : canDeliver ? (
    <Button
      variant="accent"
      fullWidth
      icon={<CheckCircle2 className="h-4 w-4" />}
      disabled={updating}
      onClick={() => void deliver()}
    >
      Entregar
    </Button>
  ) : null;

  // Subir otra versión, o pedir revisión de algo ya entregado: pasa poco, así que va al «⋯».
  const uploadInMenu = !!reviewActions.review && design?.status === 'DELIVERED' && !canDeliver;

  const state = design ? designStateBadge(design.status, design.review_status) : null;
  const late = urgency === 'overdue';
  // Se dice aquí y no en las listas, y sin señalar a nadie: puede hacerlo cualquiera.
  const unreviewed = access.review && design?.status === 'DELIVERED' && !design.review_status;

  // Lo que dice el selector cuando no hay a quién marcar. Con la cuenta borrada queda el
  // nombre, como en la lista (F1.15).
  const holder = design ? resolveDesigner(design, designers) : null;
  const noDesignerLabel =
    holder?.kind === 'former'
      ? `${holder.name} (exmiembro)`
      : !design?.designer_id
        ? 'Sin asignar'
        : loadingNames
          ? 'Cargando…'
          : 'Sin nombre';

  // Quien ya no reparte sale solo en lo que ya tiene: al pasárselo a otra persona deja de
  // ser una opción (F1.14).
  const designerOptions: SelectOption[] = [...designers, ...outside].map((m) => ({
    value: m.id,
    label: m.displayName,
  }));

  const menuItems: MenuEntry[] = design
    ? [
        {
          id: 'editar',
          label: 'Editar',
          icon: <Pencil className="h-4 w-4" />,
          disabled: updating,
          onSelect: () => void confirmed().then((target) => target && setEditing(true)),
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
                label: reviewActions.latest ? 'Subir otra versión' : 'Subir a revisión',
                icon: <Upload className="h-4 w-4" />,
                disabled: reviewActions.uploading,
                onSelect: reviewActions.pickFile,
              },
            ]
          : []),
        // A quien le toca revisarlo también puede entregarlo, si alguien lo devolvió a pendiente.
        ...(design.status === 'BACKLOG' && reviewActions.primary === 'review'
          ? [
              { type: 'separator' as const },
              {
                id: 'entregar',
                label: 'Entregar',
                icon: <CheckCircle2 className="h-4 w-4" />,
                disabled: updating,
                onSelect: () => void deliver(),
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
                onSelect: () => void backToPending(),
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

  const showButton = Boolean(design && primaryButton);
  const footer =
    showButton || loading || reviewActions.expects?.action ? (
      <PageTransition
        entrance={false}
        className="w-full"
        loading={!showButton}
        skeleton={<DesignDetailActionSkeleton />}
      >
        {primaryButton}
      </PageTransition>
    ) : undefined;

  return (
    <>
      <Dialog
        // Mientras se edita o se entrega, la ficha se aparta (no se apila otra ventana encima).
        open={open && !editing && !delivering}
        onOpenChange={onOpenChange}
        width={480}
        title={
          <span className={CORNER_GAP}>
            {heading ??
              (error ? (notFound ? 'Diseño no encontrado' : 'No se ha podido cargar') : 'Diseño')}
          </span>
        }
        description={
          subtitle || loading ? (
            <PageTransition as="span" entrance={false} loading={!subtitle} skeleton={<DesignDetailSubtitleSkeleton />}>
              <span className={CORNER_GAP}>{subtitle}</span>
            </PageTransition>
          ) : undefined
        }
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

          <PageTransition
            entrance={false}
            loading={loading}
            skeleton={<DesignDetailSkeleton withImage={access.review} />}
          >
            {error ? (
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
                    ? 'Puede que alguien lo haya borrado.'
                    : 'Revisa la conexión.'}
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
                      {unreviewed && ' · sin revisar'}
                    </span>
                  </span>
                </div>

                <DesignReviewHero designTitle={heading ?? design.title} actions={reviewActions} />

                {/* Lo que se cambia aquí mismo: el diseñador. Los detalles del encargo
                  van debajo, en la misma tarjeta, porque son de quien lo hace. */}
                <Surface variant="inset" padded={false} className="px-4">
                  <div className="flex min-h-14 items-center justify-between gap-3 py-2">
                    <span className="text-sm text-muted-foreground">Diseñador</span>
                    {/* Un solo control. En el móvil abre el selector del propio teléfono. */}
                    <Select
                      size="sm"
                      label="Diseñador"
                      placeholder={noDesignerLabel}
                      value={design.designer_id ?? undefined}
                      disabled={updating}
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
                </Surface>

                <DesignReviewSection designId={design.id} actions={reviewActions} />
              </div>
            ) : null}
          </PageTransition>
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
      {access.review && (
        <DeliverDialog
          open={delivering}
          onOpenChange={setDelivering}
          design={design ?? null}
          onDeliver={statusActions.deliver}
          onUploaded={() => {
            void reviewActions.refresh();
            refreshAll();
          }}
        />
      )}
    </>
  );
}
