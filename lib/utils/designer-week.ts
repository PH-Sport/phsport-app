import { addDays, differenceInCalendarDays, format, startOfWeek } from 'date-fns';
import { es } from 'date-fns/locale';
import { getUrgency } from './deadline';
import { splitByDelivery } from './design-list';
import type { ReviewStatus } from './review';
import { endOfDayInTeamZone, startOfDayInTeamZone } from './week';

/**
 * Qué sale en cada parte de «Semana», la pantalla del diseñador (P1.2 a P1.5 de la
 * auditoría de cierre): las cifras, lo próximo a vencer, lo devuelto con cambios y la
 * semana que se mira. Cada diseño sale en un solo sitio, y ninguno pendiente de esta
 * semana ni atrasado, sea de cuando sea, se queda sin salir.
 */

interface WeekDesign {
  id: string;
  status: 'BACKLOG' | 'DELIVERED';
  deadline_at: string;
  review_status?: ReviewStatus | null;
  updated_at?: string;
}

/** Lo atrasado, junto; lo que vence en 48 h, por días. */
export interface DeadlineGroup<T> {
  key: string;
  label: string;
  overdue: boolean;
  designs: T[];
}

export interface DesignerWeek<T> {
  figures: {
    /** Pendientes de la semana en curso, se mire la que se mire. */
    week: number;
    /** Pendientes que vencen en menos de 48 h, sin los atrasados. */
    soon: number;
    /** De esos, los de hoy. */
    today: number;
    overdue: number;
    returned: number;
  };
  groups: DeadlineGroup<T>[];
  returned: T[];
  /** Los pendientes que no salen arriba, de cualquier semana. */
  later: T[];
  /** La semana que se mira, sin lo que queda por hacer y ya sale arriba; `above` dice cuánto es. */
  week: { pending: T[]; delivered: T[]; above: number };
}

/**
 * Junta las listas que pide la pantalla (los pendientes, la semana que se mira…) sin
 * repetir. Se piden por separado y no llegan a la vez: si dos traen el mismo diseño,
 * vale el que se tocó más tarde.
 */
export function mergeDesigns<T extends WeekDesign>(...lists: ReadonlyArray<readonly T[]>): T[] {
  const byId = new Map<string, T>();
  for (const design of lists.flat()) {
    const known = byId.get(design.id);
    if (!known || (design.updated_at ?? '') > (known.updated_at ?? '')) byId.set(design.id, design);
  }
  return [...byId.values()];
}

/** Si entrega en la semana de ese lunes, cortada igual que la corta el servidor. */
function weekFilter(day: Date): (design: WeekDesign) => boolean {
  const monday = startOfWeek(day, { weekStartsOn: 1 });
  const from = startOfDayInTeamZone(format(monday, 'yyyy-MM-dd'));
  const to = endOfDayInTeamZone(format(addDays(monday, 6), 'yyyy-MM-dd'));
  return (design) => {
    const deadline = new Date(design.deadline_at);
    return deadline >= from && deadline <= to;
  };
}

/** «Hoy · mar 15 dic», «Mañana · mié 16 dic» o, para lo que llega a pasado mañana, «Jue 17 dic». */
function dayLabel(deadline: Date, now: Date): string {
  const day = format(deadline, 'EEE d MMM', { locale: es });
  const days = differenceInCalendarDays(deadline, now);
  if (days === 0) return `Hoy · ${day}`;
  if (days === 1) return `Mañana · ${day}`;
  return day.charAt(0).toUpperCase() + day.slice(1);
}

/**
 * @param designs los del diseñador y de nadie más, ya sin repetir (`mergeDesigns`).
 * @param week    cualquier día de la semana que se mira.
 * @param review  si ve Revisión (`access.review`). Escondida, lo devuelto no existe y
 *                cada diseño cuenta solo por su entrega.
 */
export function buildDesignerWeek<T extends WeekDesign>({
  designs,
  week,
  now,
  review,
}: {
  designs: readonly T[];
  week: Date;
  now: Date;
  review: boolean;
}): DesignerWeek<T> {
  const { pending, delivered } = splitByDelivery(designs);
  // Lo devuelto suele constar como entregado: subir a revisión ya cuenta como entrega y
  // pedir cambios no la quita. Por eso se mira en los dos lados.
  const isReturned = (d: T) => review && d.review_status === 'changes';
  const urgencyOf = (d: T) => getUrgency(d.deadline_at, false, now);

  const overdue = pending.filter((d) => urgencyOf(d) === 'overdue');
  const soon = pending.filter((d) => ['h24', 'h48'].includes(urgencyOf(d) ?? ''));

  const groups: DeadlineGroup<T>[] = [];
  const late = overdue.filter((d) => !isReturned(d));
  if (late.length > 0) groups.push({ key: 'overdue', label: 'Atrasado', overdue: true, designs: late });
  for (const design of soon) {
    if (isReturned(design)) continue;
    const deadline = new Date(design.deadline_at);
    const key = format(deadline, 'yyyy-MM-dd');
    const last = groups.at(-1);
    if (last?.key === key) last.designs.push(design);
    else groups.push({ key, label: dayLabel(deadline, now), overdue: false, designs: [design] });
  }

  const returned = designs.filter(isReturned).sort((a, b) => +new Date(a.deadline_at) - +new Date(b.deadline_at));
  const inWeek = weekFilter(week);
  const later = pending.filter((d) => urgencyOf(d) === null && !isReturned(d));
  const rest = later.filter(inWeek);
  const toDo = [...pending, ...returned.filter((d) => d.status === 'DELIVERED')].filter(inWeek);

  return {
    figures: {
      week: pending.filter(weekFilter(now)).length,
      soon: soon.length,
      today: soon.filter((d) => differenceInCalendarDays(new Date(d.deadline_at), now) === 0).length,
      overdue: overdue.length,
      returned: returned.length,
    },
    groups,
    returned,
    later,
    week: {
      pending: rest,
      delivered: delivered.filter((d) => inWeek(d) && !isReturned(d)),
      above: toDo.length - rest.length,
    },
  };
}
