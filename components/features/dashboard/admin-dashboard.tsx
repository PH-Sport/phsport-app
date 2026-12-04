'use client';

import { useMemo } from 'react';
import { format, isToday, isTomorrow, formatDistanceToNowStrict } from 'date-fns';
import { es } from 'date-fns/locale';
import { motion } from 'framer-motion';
import { Users, ArrowRight } from 'lucide-react';
import Link from 'next/link';
import { SPRINGS } from '@/components/ui/animations';
import { Collapse } from '@/components/ui/collapse';
import { Surface } from '@/components/ui/surface';
import { RowSeparator } from '@/components/ui/row';
import { UrgencyDot, getUrgency } from '@/components/ui/urgency-dot';
import { cn } from '@/lib/utils';
import { UserAvatar } from '@/components/ui/user-avatar';
import type { Design } from '@/lib/types/design';
import { useDesigners } from '@/lib/hooks/use-designers';
import { sumWeight } from '@/lib/services/designs/weekly-load';
import { isOverloaded, loadPercent } from '@/lib/utils/workload';

interface AdminDashboardProps {
  items: Design[];
  onAssign: () => void;
  assigning: boolean;
  /** Abre el detalle del diseño al tocar una fila de "Vencimientos". */
  onDesignClick: (id: string) => void;
}

interface DesignerLoad {
  id: string;
  /** Nombre completo (para iniciales del avatar). */
  name: string;
  /** Nombre corto para mostrar (alias || nombre). */
  displayName: string;
  avatar_url?: string | null;
  active: number;
  delivered: number;
  /** Carga de lo pendiente frente a su capacidad, en %: la regla de Semana. */
  loadPct: number;
  overloaded: boolean;
}

const UPCOMING_HOURS = 48;
const UPCOMING_LIMIT = 5;

const TONE_TEXT = {
  default: 'text-foreground',
  success: 'text-status-success',
  warning: 'text-status-warning',
} as const;

function getDeadlineLabel(deadline: Date): string {
  if (isToday(deadline)) return `Hoy, ${format(deadline, 'HH:mm')}`;
  if (isTomorrow(deadline)) return `Mañana, ${format(deadline, 'HH:mm')}`;
  return format(deadline, "d MMM 'a las' HH:mm", { locale: es });
}

function KpiPlate({
  label,
  value,
  tone = 'default',
}: {
  label: string;
  value: string | number;
  tone?: keyof typeof TONE_TEXT;
}) {
  return (
    // Columna de un bloque compartido en movil: su bg-card tapa el bg-border del
    // contenedor, y el hueco de 1px entre celdas ES el hairline. Escritorio (md:):
    // recupera su tarjeta propia, borde + fondo + sombra, como antes.
    <div className="bg-card p-sm sm:p-lg md:rounded-surface md:border md:border-border md:bg-card md:shadow-raised">
      <p className="text-eyebrow text-muted-foreground">{label}</p>
      <p className={cn('mt-2 font-mono tabular text-3xl sm:text-4xl font-semibold leading-none', TONE_TEXT[tone])}>
        {value}
      </p>
    </div>
  );
}

export function AdminDashboard({ items, onAssign, assigning, onDesignClick }: AdminDashboardProps) {
  const { designers } = useDesigners();

  const nowMs = Date.now();
  const next48hMs = nowMs + 48 * 60 * 60 * 1000;

  const atRisk = items.filter(
    (d) => new Date(d.deadline_at).getTime() < next48hMs && d.status !== 'DELIVERED'
  ).length;

  // Atrasados: vencidos sin entregar (métrica con lógica real, sustituye al antiguo "Bloqueados").
  const overdueCount = items.filter(
    (d) => d.status !== 'DELIVERED' && new Date(d.deadline_at).getTime() < nowMs
  ).length;

  const unassignedCount = items.filter((d) => !d.designer_id).length;
  const deliveredCount = items.filter((d) => d.status === 'DELIVERED').length;

  const designerLoads = useMemo<DesignerLoad[]>(() => {
    return designers
      .map((designer) => {
        const designerDesigns = items.filter((d) => d.designer_id === designer.id);
        const pendingWeight = sumWeight(designerDesigns.filter((d) => d.status === 'BACKLOG'));
        return {
          id: designer.id,
          name: designer.name,
          displayName: designer.displayName,
          avatar_url: designer.avatar_url,
          active: designerDesigns.filter((d) => d.status !== 'DELIVERED').length,
          delivered: designerDesigns.filter((d) => d.status === 'DELIVERED').length,
          loadPct: loadPercent(pendingWeight, designer.weekly_capacity),
          overloaded: isOverloaded(pendingWeight, designer.weekly_capacity),
        };
      })
      .sort((a, b) => b.active - a.active);
  }, [items, designers]);

  const overloadedDesigners = designerLoads.filter((d) => d.overloaded);
  const inactiveDesigners = designerLoads.filter((d) => d.delivered === 0 && d.active === 0);

  const upcoming = useMemo(() => {
    const cutoffMs = nowMs + UPCOMING_HOURS * 60 * 60 * 1000;
    return items
      .filter((d) => new Date(d.deadline_at).getTime() <= cutoffMs && d.status !== 'DELIVERED')
      .sort((a, b) => new Date(a.deadline_at).getTime() - new Date(b.deadline_at).getTime())
      .slice(0, UPCOMING_LIMIT);
  }, [items, nowMs]);

  const criticalCount = upcoming.filter((d) => {
    const hoursLeft = (new Date(d.deadline_at).getTime() - nowMs) / (1000 * 60 * 60);
    return hoursLeft >= 0 && hoursLeft < 24;
  }).length;

  const hasAlerts =
    atRisk > 5 || overloadedDesigners.length > 0 || criticalCount > 0 || unassignedCount > 0;

  const designerNameMap = useMemo(
    () => new Map(designers.map((d) => [d.id, d.displayName])),
    [designers]
  );
  const designerAvatarMap = useMemo(
    () => new Map(designers.map((d) => [d.id, d.avatar_url ?? null])),
    [designers]
  );

  // Extraido para no recortar dos veces: el map y el indice del separador
  // necesitan la misma lista visible.
  const visibleDesignerLoads = designerLoads.slice(0, 5);

  return (
    <div className="flex flex-col gap-4">
      {/* Avisos — la única superficie de acción. Sin el «02» grande, que contaba
          tipos de aviso y no diseños (fase E del plan de Mochi, 2026-12-01), y en
          tarjeta blanca: el acento queda para la única acción, «Repartir sin
          asignar». La sobrecarga lleva a Semana, donde se reparte a mano. */}
      {/* El plegado recorta lo que sobresale: el margen negativo con su relleno deja
          sitio a la sombra de la tarjeta sin mover nada de su sitio. */}
      <Collapse open={hasAlerts} className="-mx-3 -mb-6 px-3 pb-6">
        <section className="flex flex-col gap-4 rounded-surface border border-border bg-card p-md shadow-raised sm:p-lg md:flex-row md:items-center md:justify-between">
          <div>
            <p className="text-eyebrow text-muted-foreground">Avisos</p>
            <ul className="mt-1 space-y-1 text-sm text-muted-foreground">
              {criticalCount > 0 && (
                <li>
                  <span className="font-medium text-destructive">
                    {criticalCount} diseño{criticalCount !== 1 ? 's' : ''}
                  </span>{' '}
                  {criticalCount !== 1 ? 'vencen' : 'vence'} en menos de 24 h.
                </li>
              )}
              {atRisk > 5 && (
                <li>
                  <span className="font-medium text-foreground">{atRisk} diseños</span> en riesgo de no
                  llegar a tiempo.
                </li>
              )}
              {overloadedDesigners.length > 0 && (
                <li>
                  <Link
                    href="/semana"
                    className="rounded-sm underline-offset-4 outline-none hover:underline focus-visible:ring-2 focus-visible:ring-ring"
                  >
                    <span className="font-medium text-foreground">
                      {overloadedDesigners.length} diseñador
                      {overloadedDesigners.length !== 1 ? 'es' : ''}
                    </span>{' '}
                    con sobrecarga ({overloadedDesigners.map((d) => d.displayName).join(', ')})
                    <ArrowRight className="ml-1 inline h-3.5 w-3.5 align-[-2px]" aria-hidden />
                  </Link>
                </li>
              )}
              {unassignedCount > 0 && (
                <li>
                  <span className="font-medium text-foreground">
                    {unassignedCount} diseño{unassignedCount !== 1 ? 's' : ''}
                  </span>{' '}
                  sin asignar.
                </li>
              )}
            </ul>
          </div>
          {unassignedCount > 0 && (
            <button
              onClick={onAssign}
              disabled={assigning}
              className="flex h-11 shrink-0 items-center justify-center gap-2 self-start rounded-full bg-primary px-5 text-sm font-semibold text-primary-foreground outline-none transition-colors hover:bg-primary/90 focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 disabled:opacity-60 md:h-10 md:self-auto"
            >
              <Users className="h-4 w-4" />
              {assigning ? 'Repartiendo…' : 'Repartir sin asignar'}
            </button>
          )}
        </section>
      </Collapse>

      {/* Dos cifras y no cuatro (fase E del plan de Mochi): «Activos» y «Equipo»
          repetían lo que ya dice la tarjeta de carga. Móvil: un bloque partido por
          un filo (el hueco de 1 px deja ver el bg-border del contenedor);
          escritorio: dos tarjetas sueltas. */}
      <section className="grid grid-cols-2 gap-px overflow-hidden rounded-surface border border-border bg-border shadow-raised md:gap-4 md:overflow-visible md:rounded-none md:border-0 md:bg-transparent md:shadow-none">
        <KpiPlate
          label="Entregados"
          value={deliveredCount}
          tone={deliveredCount > 0 ? 'success' : 'default'}
        />
        <KpiPlate
          label="Atrasados"
          value={overdueCount}
          tone={overdueCount > 0 ? 'warning' : 'default'}
        />
      </section>

      {/* Dos columnas: vencimientos + carga */}
      <div className="grid gap-4 lg:grid-cols-[2fr,1fr]">
        {/* Lista de filas que se tocan → caja tonal: el bloque marca dónde
            empieza y acaba lo accionable, y los hairlines separan cada unidad. */}
        <Surface as="section" variant="grouped">
          <div className="mb-3 flex items-end justify-between gap-4">
            <div>
              <p className="text-eyebrow text-muted-foreground">
                Próximas 48 horas
              </p>
              <h2 className="text-base font-semibold">Vencimientos</h2>
            </div>
            <Link
              href="/disenos"
              className="flex min-h-11 shrink-0 items-center text-xs font-medium text-muted-foreground transition-colors hover:text-primary-text md:min-h-0"
            >
              Ver todos →
            </Link>
          </div>

          {upcoming.length === 0 ? (
            <p className="py-6 text-center text-sm text-muted-foreground">
              Sin vencimientos próximos. Equipo al día.
            </p>
          ) : (
            <ul className="-mx-2">
              {upcoming.map((design, i) => {
                const deadline = new Date(design.deadline_at);
                const urgency = getUrgency(design.deadline_at, false);
                const isOverdue = urgency === 'overdue';
                const designerName = design.designer_id
                  ? designerNameMap.get(design.designer_id)
                  : null;
                const designerAvatar = design.designer_id
                  ? designerAvatarMap.get(design.designer_id)
                  : null;

                return (
                  <li key={design.id}>
                  {/* Fila-botón: el hover ya prometía interacción; ahora abre el detalle. */}
                  <button
                    type="button"
                    onClick={() => onDesignClick(design.id)}
                    className="flex min-h-14 w-full items-center gap-3 rounded-xl px-2 py-2 text-left transition-colors hover:bg-muted/40 md:min-h-0"
                  >
                    {designerName ? (
                      <UserAvatar
                        name={designerName}
                        src={designerAvatar}
                        className="h-8 w-8 shrink-0"
                        fallbackClassName="bg-muted text-foreground font-mono text-[11px] font-semibold"
                      />
                    ) : (
                      <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-status-warning/15 font-mono text-[11px] font-semibold text-status-warning">
                        ?
                      </div>
                    )}
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-sm font-medium">{design.title}</p>
                      <p className="truncate text-xs text-muted-foreground">
                        {design.player} ·{' '}
                        {designerName ? (
                          designerName
                        ) : (
                          <span className="text-status-warning">Sin asignar</span>
                        )}
                      </p>
                    </div>
                    <span className="flex shrink-0 items-center gap-2">
                      <UrgencyDot level={urgency} />
                      <span
                        className={cn(
                          'font-mono tabular text-xs',
                          urgency === 'h24' || isOverdue
                            ? 'font-semibold text-destructive'
                            : 'text-muted-foreground'
                        )}
                      >
                        {isOverdue
                          ? `Vencido · ${formatDistanceToNowStrict(deadline, { locale: es })}`
                          : getDeadlineLabel(deadline)}
                      </span>
                    </span>
                  </button>
                  {/* 52px = px-2 (8) + avatar (32) + gap-3 (12) */}
                  {i < upcoming.length - 1 && <RowSeparator inset={52} />}
                  </li>
                );
              })}
            </ul>
          )}
        </Surface>

        <Surface as="section" variant="plain">
          <p className="text-eyebrow text-muted-foreground">Carga del equipo</p>
          <h2 className="text-base font-semibold">Trabajo activo</h2>

          {designerLoads.length === 0 ? (
            <p className="mt-4 text-sm text-muted-foreground">Sin actividad esta semana.</p>
          ) : (
            <ul className="mt-4 space-y-4">
              {visibleDesignerLoads.map((designer) => {
                const { overloaded } = designer;
                return (
                  <li key={designer.id}>
                    <div className="mb-1.5 flex items-center justify-between">
                      <span className="flex items-center gap-2 text-sm font-medium">
                        <UserAvatar
                          name={designer.name}
                          src={designer.avatar_url}
                          className="h-6 w-6"
                          fallbackClassName="bg-primary/10 font-mono text-[10px] font-semibold text-primary-text"
                        />
                        {designer.displayName}
                      </span>
                      <span className="font-mono tabular text-xs text-muted-foreground">
                        {designer.active}
                        {overloaded && <span className="ml-1.5 text-status-warning">▲</span>}
                      </span>
                    </div>
                    <div className="h-1 w-full rounded-full bg-muted">
                      <motion.div
                        initial={{ width: 0 }}
                        // La barra es la carga sobre su capacidad, como en Semana: llena =
                        // al límite. Antes medía activos sobre 8 y contaba otra historia.
                        animate={{ width: `${Math.min(100, designer.loadPct)}%` }}
                        transition={SPRINGS.smooth}
                        className={cn(
                          'h-1 rounded-full',
                          overloaded ? 'bg-status-warning' : 'bg-primary/50'
                        )}
                      />
                    </div>
                    {/* Sin separador a proposito: la barra de progreso ocupa todo el
                        ancho, y un hairline justo debajo se lee como un subrayado
                        doble, no como una division entre personas. */}
                  </li>
                );
              })}
            </ul>
          )}

          {inactiveDesigners.length > 0 && (
            <div className="mt-5 border-t border-border pt-4">
              <p className="text-eyebrow text-muted-foreground">
                Sin trabajo esta semana
              </p>
              <p className="mt-1 text-sm text-muted-foreground">
                {inactiveDesigners.map((d) => d.displayName).join(', ')}
              </p>
            </div>
          )}
        </Surface>
      </div>
    </div>
  );
}
