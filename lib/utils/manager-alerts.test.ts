import { describe, expect, it } from 'vitest';
import { getManagerAlerts } from './manager-alerts';

const now = new Date(2026, 11, 3, 10, 0);
const iso = (hoursFromNow: number) => new Date(now.getTime() + hoursFromNow * 3_600_000).toISOString();

type Item = Parameters<typeof getManagerAlerts>[0][number];
const pending = (hoursFromNow: number, designer_id: string | null = 'ana'): Item => ({
  deadline_at: iso(hoursFromNow),
  status: 'BACKLOG',
  designer_id,
});
const delivered = (hoursFromNow: number, designer_id: string | null = 'ana'): Item => ({
  deadline_at: iso(hoursFromNow),
  status: 'DELIVERED',
  designer_id,
});

describe('getManagerAlerts', () => {
  // F1.4 de la auditoría del 2026-12-02, caso a): la cuenta salía de la lista
  // de vencimientos, recortada a cinco filas.
  it('cuenta todos los que vencen en menos de 24 h, aunque pasen de cinco', () => {
    const items = Array.from({ length: 8 }, (_, i) => pending(1 + i));
    expect(getManagerAlerts(items, now).dueWithin24h).toBe(8);
  });

  // F1.4, caso b): los atrasados ocupaban las cinco filas y el aviso no salía.
  it('los atrasados no tapan a los que vencen en menos de 24 h', () => {
    const items = [...Array.from({ length: 5 }, (_, i) => pending(-1 - i)), pending(2), pending(5), pending(20)];
    const alerts = getManagerAlerts(items, now);
    expect(alerts.dueWithin24h).toBe(3);
    expect(alerts.overdue).toBe(5);
  });

  it('un entregado no vence ni está atrasado', () => {
    const alerts = getManagerAlerts([delivered(-3), delivered(2)], now);
    expect(alerts.dueWithin24h).toBe(0);
    expect(alerts.overdue).toBe(0);
    expect(alerts.delivered).toBe(2);
  });

  // F1.5: un entregado sin diseñador (de alguien que ya no está) avisaba de
  // «1 diseño sin asignar», y «Repartir» contestaba que no había nada.
  it('«sin asignar» solo cuenta pendientes, como el reparto', () => {
    expect(getManagerAlerts([delivered(-30, null)], now).unassigned).toBe(0);
    expect(getManagerAlerts([pending(30, null), delivered(-30, null)], now).unassigned).toBe(1);
  });

  it('en riesgo: lo pendiente que vence antes de 48 h, atrasados incluidos', () => {
    const items = [pending(-2), pending(10), pending(47), pending(49), delivered(5)];
    expect(getManagerAlerts(items, now).atRisk).toBe(3);
  });
});
