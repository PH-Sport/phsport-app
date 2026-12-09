import type { Design } from '@/lib/types/design';
import { getUrgency } from './deadline';

export interface ManagerAlerts {
  /** Pendientes que vencen en menos de 24 h (sin los ya atrasados). */
  dueWithin24h: number;
  /** Pendientes que vencen antes de 48 h, atrasados incluidos. */
  atRisk: number;
  /** Pendientes con la entrega ya pasada. */
  overdue: number;
  /** Pendientes sin diseñador: los mismos que reparte «Repartir sin asignar». */
  unassigned: number;
  delivered: number;
}

const HOURS_48_MS = 48 * 3_600_000;

/**
 * Las cifras del Inicio de quien reparte, sobre todos los diseños de la semana.
 * Antes se contaban dentro del componente: la de 24 h salía de la lista de
 * vencimientos, ya recortada a cinco (F1.4), y «sin asignar» contaba también lo
 * entregado, que el reparto no toca (F1.5). Auditoría del 2026-12-02.
 */
export function getManagerAlerts(
  items: Pick<Design, 'deadline_at' | 'status' | 'designer_id'>[],
  now: Date = new Date()
): ManagerAlerts {
  const alerts: ManagerAlerts = { dueWithin24h: 0, atRisk: 0, overdue: 0, unassigned: 0, delivered: 0 };
  for (const d of items) {
    if (d.status === 'DELIVERED') {
      alerts.delivered++;
      continue;
    }
    const urgency = getUrgency(d.deadline_at, false, now);
    if (urgency === 'h24') alerts.dueWithin24h++;
    if (urgency === 'overdue') alerts.overdue++;
    if (new Date(d.deadline_at).getTime() < now.getTime() + HOURS_48_MS) alerts.atRisk++;
    if (!d.designer_id) alerts.unassigned++;
  }
  return alerts;
}
