'use client';

import { useEffect, useRef, useState, type ReactNode } from 'react';
import { addWeeks, endOfWeek, format, isSameWeek, startOfWeek } from 'date-fns';
import { es } from 'date-fns/locale';
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion';
import { Check, ChevronRight, Loader2, RefreshCw, Undo2, Upload, type LucideIcon } from 'lucide-react';
import { Button, Skeleton, Tooltip } from 'mochi-ui';
import { SPRINGS, TWEENS } from '@/components/ui/animations';
import { Surface } from '@/components/ui/surface';
import { WeekNav } from '@/components/ui/week-nav';
import { DeliveredFold, DesignRow } from '@/components/features/designs/design-row';
import { useDesignReview } from '@/lib/hooks/use-design-review';
import { useIsMobile } from '@/lib/hooks/use-is-mobile';
import { formatDeadline } from '@/lib/utils/deadline';
import { getDesignName } from '@/lib/utils/design-list';
import type { DesignerWeek as DesignerWeekData } from '@/lib/utils/designer-week';
import { changesNote } from '@/lib/utils/review';
import { cn } from '@/lib/utils';
import type { Design } from '@/lib/types/design';

/** Lo que tapan en el móvil la cabecera, que flota, y la barra de abajo (la holgura de `PageContainer`). */
const TOP_BAR_PX = 64;
const TAB_BAR_PX = 104;
/** Cuánto se queda marcada la parte a la que lleva una cifra. */
const MARK_MS = 1400;

type Part = 'upcoming' | 'returned' | 'week';

interface DesignerWeekProps {
  view: DesignerWeekData<Design>;
  /** Si ve Revisión: sale lo devuelto con cambios, y las filas dicen «Subir» y no «Entregar». */
  review: boolean;
  now: Date;
  week: Date;
  onWeekChange: (week: Date) => void;
  weekLoading: boolean;
  weekFailed: boolean;
  onRetry: () => void;
  /** Los que están guardando su cambio. */
  busy: ReadonlySet<string>;
  onOpen: (id: string) => void;
  onDeliver: (design: Design) => void;
  onBackToPending: (design: Design) => void;
}

/**
 * «Semana», la pantalla de quien diseña: junta lo que antes eran Inicio y Mi semana (P1.2
 * a P1.5 de la auditoría de cierre; dibujo aprobado por Mario el 2026-12-15). Arriba, las
 * cifras; después, lo próximo a vencer con lo atrasado primero, lo devuelto con cambios y
 * la semana con ◀ ▶. Qué diseño va en cada sitio se decide en `lib/utils/designer-week.ts`.
 *
 * Con Revisión escondida (`review`) no hay nada devuelto: son dos cifras, y lo próximo a
 * vencer ocupa todo el ancho.
 */
export function DesignerWeek({
  view,
  review,
  now,
  week,
  onWeekChange,
  weekLoading,
  weekFailed,
  onRetry,
  busy,
  onOpen,
  onDeliver,
  onBackToPending,
}: DesignerWeekProps) {
  const isMobile = useIsMobile();
  const { figures, groups, returned } = view;
  const isCurrentWeek = isSameWeek(week, now, { weekStartsOn: 1 });
  const { marked, goTo, titleRef } = useParts(isMobile);

  const goToWeek = () => {
    // La cifra habla de la semana en curso. Si todo lo suyo vence ya, está arriba, y bajar
    // hasta «Tu semana» sería para leer que hay que volver a subir.
    if (isCurrentWeek && view.week.pending.length === 0 && view.week.above > 0 && groups.length > 0) {
      goTo('upcoming');
      return;
    }
    if (!isCurrentWeek) onWeekChange(now);
    goTo('week');
  };

  const pendingRow = (design: Design, when?: string) => (
    <motion.li
      key={design.id}
      layout
      exit={{ opacity: 0, x: 24, transition: TWEENS.base }}
      transition={SPRINGS.smooth}
    >
      <DesignRow
        design={design}
        when={when}
        onOpen={onOpen}
        action={
          review ? (
            <RowButton label="Subir" icon={Upload} design={design} isMobile={isMobile} onClick={() => onOpen(design.id)} />
          ) : (
            <RowButton
              label="Entregar"
              icon={Check}
              design={design}
              isMobile={isMobile}
              loading={busy.has(design.id)}
              onClick={() => onDeliver(design)}
            />
          )
        }
      />
    </motion.li>
  );

  return (
    <div className="space-y-4">
      <div
        role="group"
        aria-label="Tu semana en cifras"
        className={cn(
          'grid divide-x divide-border rounded-3xl border border-border bg-card shadow-raised',
          review ? 'grid-cols-3' : 'grid-cols-2'
        )}
      >
        <Figure value={figures.week} label="Pendientes esta semana" onClick={goToWeek} />
        <Figure
          value={figures.soon}
          label={'Vencen en 48\u00a0h'}
          note={soonNote(figures)}
          onClick={() => goTo('upcoming')}
        />
        {review && (
          <Figure value={figures.returned} label="Devueltos con cambios" onClick={() => goTo('returned')} />
        )}
      </div>

      <div className={cn('grid grid-cols-1 items-start gap-4', review && 'xl:grid-cols-2')}>
        <Surface as="section" className={markClass(marked === 'upcoming')}>
          <PartTitle titleRef={titleRef('upcoming')}>Próximos vencimientos</PartTitle>
          {groups.length === 0 ? (
            <Empty>{'Nada en las próximas 48\u00a0h.'}</Empty>
          ) : (
            <div className="-mx-2">
              <AnimatePresence initial={false}>
                {groups.map((group) => (
                  <motion.div
                    key={group.key}
                    layout
                    exit={{ opacity: 0, x: 24, transition: TWEENS.base }}
                    transition={SPRINGS.smooth}
                  >
                    <h3
                      className={cn(
                        'px-3 pt-2 text-xs font-semibold',
                        group.overdue ? 'text-destructive' : 'text-muted-foreground'
                      )}
                    >
                      {group.label}
                    </h3>
                    <ul>
                      <AnimatePresence initial={false}>
                        {group.designs.map((design) => {
                          const deadline = new Date(design.deadline_at);
                          // El rótulo ya dice el día: en lo de hoy y mañana basta la hora, y en
                          // lo atrasado hace falta saber desde cuándo.
                          return pendingRow(
                            design,
                            group.overdue ? formatDeadline(deadline, now) : format(deadline, 'HH:mm')
                          );
                        })}
                      </AnimatePresence>
                    </ul>
                  </motion.div>
                ))}
              </AnimatePresence>
            </div>
          )}
        </Surface>

        {review && (
          <Surface as="section" className={markClass(marked === 'returned')}>
            <PartTitle titleRef={titleRef('returned')}>Te han pedido cambios</PartTitle>
            {returned.length === 0 ? (
              <Empty>Nada que corregir.</Empty>
            ) : (
              <ul className="-mx-2 mt-1">
                {returned.map((design) => (
                  <li key={design.id}>
                    <ReturnedRow design={design} isMobile={isMobile} onOpen={onOpen} />
                  </li>
                ))}
              </ul>
            )}
          </Surface>
        )}
      </div>

      <Surface as="section" className={markClass(marked === 'week')}>
        <div className="mb-1 flex flex-col gap-2 md:flex-row md:items-center md:justify-between">
          <PartTitle titleRef={titleRef('week')}>Tu semana</PartTitle>
          <WeekNav
            className="self-start"
            label={weekLabel(week)}
            isCurrent={isCurrentWeek}
            onPrev={() => onWeekChange(addWeeks(week, -1))}
            onNext={() => onWeekChange(addWeeks(week, 1))}
            onCurrent={() => onWeekChange(now)}
          />
        </div>
        <WeekList
          view={view.week}
          loading={weekLoading}
          failed={weekFailed}
          onRetry={onRetry}
          pendingRow={pendingRow}
          deliveredRow={(design) => (
            <DesignRow
              design={design}
              onOpen={onOpen}
              action={
                <BackToPendingButton
                  design={design}
                  busy={busy.has(design.id)}
                  onClick={() => onBackToPending(design)}
                />
              }
            />
          )}
        />
      </Surface>
    </div>
  );
}

/** «14 de dic - 20 de dic», igual que en la Semana de quien reparte. */
function weekLabel(week: Date): string {
  const day = (date: Date) => format(date, "d 'de' MMM", { locale: es });
  return `${day(startOfWeek(week, { weekStartsOn: 1 }))} - ${day(endOfWeek(week, { weekStartsOn: 1 }))}`;
}

function soonNote({ today, overdue }: DesignerWeekData<Design>['figures']): string | undefined {
  if (today > 0) return today === 1 ? '1 vence hoy' : `${today} vencen hoy`;
  if (overdue > 0) return overdue === 1 ? '1 atrasado' : `${overdue} atrasados`;
  return undefined;
}

// ─── Ir de una cifra a su parte ──────────────────────────────

/**
 * Lleva a una parte de la pantalla: el foco, a su título (así el teclado y el lector de
 * pantalla siguen desde ahí), y se desliza solo si no se ve entera. En el ordenador casi
 * siempre se ve, y sin la marca que se enciende un momento parecería que la cifra no hace
 * nada.
 */
function useParts(isMobile: boolean) {
  const reducedMotion = useReducedMotion();
  const titles = useRef<Partial<Record<Part, HTMLHeadingElement | null>>>({});
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const [marked, setMarked] = useState<Part | null>(null);

  useEffect(() => () => {
    if (timer.current) clearTimeout(timer.current);
  }, []);

  const goTo = (part: Part) => {
    const title = titles.current[part];
    const section = title?.closest('section');
    if (!title || !section) return;
    title.focus({ preventScroll: true });
    const { top, bottom } = section.getBoundingClientRect();
    const inView = isMobile
      ? top >= TOP_BAR_PX && bottom <= window.innerHeight - TAB_BAR_PX
      : top >= 0 && bottom <= window.innerHeight;
    if (!inView) title.scrollIntoView({ behavior: reducedMotion ? 'auto' : 'smooth', block: 'start' });
    setMarked(part);
    if (timer.current) clearTimeout(timer.current);
    timer.current = setTimeout(() => setMarked(null), MARK_MS);
  };

  const titleRef = (part: Part) => (el: HTMLHeadingElement | null) => {
    titles.current[part] = el;
  };
  return { marked, goTo, titleRef };
}

const markClass = (on: boolean) =>
  cn('ring-2 ring-transparent transition-shadow duration-300', on && 'ring-foreground/25');

// ─── Piezas ──────────────────────────────────────────────────

function Figure({
  value,
  label,
  note,
  onClick,
}: {
  value: number;
  label: string;
  note?: string;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      // En fila solo desde `lg`: en una tableta, con la barra lateral abierta, a cada
      // rótulo le quedaban menos de 60 px. Las esquinas van aquí y no en un recorte del
      // bloque, que se comería el aro del foco.
      className="flex min-h-16 min-w-0 flex-col gap-x-3.5 px-3 py-3 text-left outline-none transition-colors first:rounded-l-3xl last:rounded-r-3xl hover:bg-muted/50 focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring sm:px-5 lg:flex-row lg:items-center"
    >
      <span
        className={cn(
          'min-w-6 text-2xl font-semibold tabular-nums tracking-tight lg:text-[26px]',
          value === 0 && 'text-muted-foreground'
        )}
      >
        {value}
      </span>
      <span className="flex min-w-0 flex-col lg:flex-1">
        <span className="text-[13px] font-medium leading-tight lg:text-sm">{label}</span>
        {note && (
          <span className="mt-0.5 inline-flex items-start gap-1.5 text-[13px] font-semibold leading-tight text-destructive">
            {/* Con la primera línea y no centrado: en un móvil estrecho el aviso ocupa dos. */}
            <span aria-hidden className="mt-[5px] h-1.5 w-1.5 shrink-0 rounded-full bg-destructive" />
            {note}
          </span>
        )}
      </span>
      <ChevronRight className="hidden h-4 w-4 shrink-0 text-muted-foreground lg:block" aria-hidden />
    </button>
  );
}

function PartTitle({ titleRef, children }: { titleRef: (el: HTMLHeadingElement | null) => void; children: ReactNode }) {
  return (
    <h2
      ref={titleRef}
      tabIndex={-1}
      // El margen deja su tarjeta justo debajo de la cabecera del móvil, que flota encima.
      className="w-fit scroll-mt-[calc(env(safe-area-inset-top)+5.5rem)] rounded-md text-base font-semibold outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 md:scroll-mt-14"
    >
      {children}
    </h2>
  );
}

function Empty({ children }: { children: ReactNode }) {
  return <p className="pb-1 pt-2.5 text-sm text-muted-foreground">{children}</p>;
}

/**
 * La acción de una fila. En el móvil, solo el icono: con la palabra escrita, al nombre del
 * jugador le quedaban 57 px y no se leía de quién era cada pieza (F1.7 de la auditoría del
 * 2026-12-02).
 */
function RowButton({
  label,
  icon: Icon,
  design,
  isMobile,
  loading = false,
  onClick,
}: {
  label: 'Entregar' | 'Subir';
  icon: LucideIcon;
  design: Design;
  isMobile: boolean;
  loading?: boolean;
  onClick: () => void;
}) {
  const icon = <Icon className="h-4 w-4" />;
  return (
    <Button
      variant="surface"
      size={isMobile ? 'md' : 'sm'}
      iconOnly={isMobile}
      aria-label={isMobile ? `${label}: ${getDesignName(design)}` : undefined}
      icon={isMobile ? undefined : icon}
      status={loading ? 'loading' : 'idle'}
      loadingLabel="Entregando"
      onClick={onClick}
    >
      {isMobile ? icon : label}
    </Button>
  );
}

/**
 * Un diseño devuelto, con lo que le han pedido. El motivo viene con su revisión, que se
 * pide por diseño (es la misma petición de la ficha, y la deja ya cargada): suelen ser uno
 * o dos. Mientras llega, o si no dieron ninguno, sale la competición, como en las demás.
 */
function ReturnedRow({ design, isMobile, onOpen }: { design: Design; isMobile: boolean; onOpen: (id: string) => void }) {
  const { review } = useDesignReview(design.id);
  return (
    <DesignRow
      design={design}
      returned
      meta={changesNote(review?.votes ?? []) ?? undefined}
      onOpen={onOpen}
      action={
        <RowButton label="Subir" icon={Upload} design={design} isMobile={isMobile} onClick={() => onOpen(design.id)} />
      }
    />
  );
}

function BackToPendingButton({ design, busy, onClick }: { design: Design; busy: boolean; onClick: () => void }) {
  return (
    <Tooltip content="Volver a pendiente">
      <button
        type="button"
        onClick={onClick}
        disabled={busy}
        aria-label={`Volver a pendiente: ${getDesignName(design)}`}
        className="flex h-11 w-11 items-center justify-center rounded-full text-muted-foreground transition-colors hover:bg-muted hover:text-foreground disabled:opacity-50 md:h-9 md:w-9"
      >
        {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <Undo2 className="h-4 w-4" />}
      </button>
    </Tooltip>
  );
}

/** Lo que queda de la semana que se mira y, plegado, lo ya entregado. */
function WeekList({
  view: { pending, delivered, above },
  loading,
  failed,
  onRetry,
  pendingRow,
  deliveredRow,
}: {
  view: DesignerWeekData<Design>['week'];
  loading: boolean;
  failed: boolean;
  onRetry: () => void;
  pendingRow: (design: Design) => ReactNode;
  deliveredRow: (design: Design) => ReactNode;
}) {
  const nothing = pending.length === 0 && delivered.length === 0;
  // Sin esto, una semana que no ha cargado diría «Sin diseños».
  if (nothing && loading) return <WeekListSkeleton />;

  return (
    <>
      {pending.length > 0 ? (
        <ul className="-mx-2">
          <AnimatePresence initial={false}>{pending.map((design) => pendingRow(design))}</AnimatePresence>
        </ul>
      ) : (
        !(nothing && failed) && (
          <Empty>
            {above > 0
              ? 'Lo pendiente de esta semana está arriba.'
              : delivered.length > 0
                ? 'Todo entregado.'
                : 'Sin diseños asignados esta semana.'}
          </Empty>
        )
      )}
      {failed && delivered.length === 0 ? (
        <div className="flex flex-wrap items-center justify-between gap-x-4">
          <Empty>No se ha podido cargar la semana. Revisa la conexión.</Empty>
          <Button variant="surface" size="sm" icon={<RefreshCw className="h-4 w-4" />} onClick={onRetry}>
            Reintentar
          </Button>
        </div>
      ) : (
        <div className="-mx-2">
          <DeliveredFold count={delivered.length}>
            <ul>
              {delivered.map((design) => (
                <li key={design.id}>{deliveredRow(design)}</li>
              ))}
            </ul>
          </DeliveredFold>
        </div>
      )}
    </>
  );
}

function WeekListSkeleton() {
  return (
    <ul className="-mx-2" aria-hidden>
      {[160, 128].map((width) => (
        <li key={width} className="flex min-h-14 items-center gap-3 px-3 py-2">
          <Skeleton shape="circle" size={8} />
          <div className="min-w-0 flex-1 space-y-2">
            <Skeleton shape="block" width={width} height={16} />
            <Skeleton shape="block" width={96} height={12} />
          </div>
          <Skeleton shape="block" width={80} height={12} />
        </li>
      ))}
    </ul>
  );
}
