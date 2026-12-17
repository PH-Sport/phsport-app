import { describe, expect, it, vi } from 'vitest';
import { formatDeadline, getUrgency } from './deadline';
import { buildDesignerWeek, mergeDesigns } from './designer-week';
import type { Design } from '@/lib/types/design';

// Las pruebas corren en hora universal (vitest.config.ts), pero aquí se mira qué día es
// «hoy» y eso lo decide el reloj de quien mira: el de España. Va antes de crear fechas.
vi.stubEnv('TZ', 'Europe/Madrid');

type Item = Pick<Design, 'id' | 'status' | 'deadline_at' | 'review_status' | 'updated_at'>;

/** Martes 15 de diciembre de 2026, a las 10:00 de España. Su semana: del 14 al 20. */
const MARTES = new Date('2026-12-15T10:00:00+01:00');
const LUNES_14 = new Date(2026, 11, 14);

let serie = 0;
const pending = (deadline: string, extra: Partial<Item> = {}): Item => ({
  id: `d-${++serie}`,
  status: 'BACKLOG',
  deadline_at: new Date(deadline).toISOString(),
  review_status: null,
  ...extra,
});
const delivered = (deadline: string, extra: Partial<Item> = {}): Item =>
  pending(deadline, { status: 'DELIVERED', ...extra });

const build = (designs: Item[], opts: { now?: Date; week?: Date; review?: boolean } = {}) => {
  const now = opts.now ?? MARTES;
  return buildDesignerWeek({ designs, now, week: opts.week ?? now, review: opts.review ?? false });
};
const shown = (view: ReturnType<typeof build>) => [
  ...view.groups.flatMap((g) => g.designs),
  ...view.returned,
  ...view.week.pending,
  ...view.week.delivered,
];

it('la prueba corre con la hora de España', () => {
  expect(MARTES.getHours()).toBe(10);
});

describe('buildDesignerWeek: lo próximo a vencer', () => {
  it('lo atrasado va primero, y después cada día con su nombre', () => {
    const view = build([
      pending('2026-12-16T17:00+01:00', { id: 'manana-tarde' }),
      pending('2026-12-15T18:00+01:00', { id: 'hoy' }),
      pending('2026-12-14T21:00+01:00', { id: 'ayer' }),
      pending('2026-12-16T11:00+01:00', { id: 'manana' }),
    ]);
    expect(view.groups.map((g) => [g.label, g.overdue, g.designs.map((d) => d.id)])).toEqual([
      ['Atrasado', true, ['ayer']],
      ['Hoy · mar 15 dic', false, ['hoy']],
      ['Mañana · mié 16 dic', false, ['manana', 'manana-tarde']],
    ]);
  });

  it('lo de hoy que ya ha vencido está atrasado, no en «Hoy»', () => {
    const view = build([pending('2026-12-15T09:00+01:00')]);
    expect(view.groups.map((g) => g.label)).toEqual(['Atrasado']);
  });

  it('las 48 h llegan a pasado mañana: sale con su día y el resto del día, no', () => {
    const view = build([
      pending('2026-12-17T09:59+01:00', { id: 'dentro' }),
      pending('2026-12-17T10:00+01:00', { id: 'fuera' }),
    ]);
    expect(view.groups.map((g) => [g.label, g.designs.map((d) => d.id)])).toEqual([['Jue 17 dic', ['dentro']]]);
    expect(view.week.pending.map((d) => d.id)).toEqual(['fuera']);
  });

  it('lo atrasado de semanas pasadas sale siempre, se mire la semana que se mire', () => {
    const viejo = pending('2026-11-03T18:00+01:00', { id: 'viejo' });
    for (const week of [LUNES_14, new Date(2026, 10, 2), new Date(2027, 0, 4)]) {
      const view = build([viejo], { week });
      expect(view.groups[0].designs.map((d) => d.id)).toEqual(['viejo']);
      expect(view.week.pending).toEqual([]);
    }
  });

  it('el domingo, lo del lunes sale arriba aunque sea de la semana que viene', () => {
    const domingo = new Date('2026-12-20T20:00:00+01:00');
    const view = build([pending('2026-12-21T12:00+01:00')], { now: domingo });
    expect(view.groups.map((g) => g.label)).toEqual(['Mañana · lun 21 dic']);
    expect(view.figures.week).toBe(0);
    expect(view.figures.soon).toBe(1);
    // El aviso «N más a partir del…» sale de aquí: lo que ya está arriba no se anuncia otra vez.
    expect(view.later).toEqual([]);
  });

  it('un plazo a medianoche es del día que empieza, como en el resto de la app', () => {
    const deadline = '2026-12-16T00:00+01:00';
    const view = build([pending(deadline)]);
    expect(view.groups[0].label).toBe('Mañana · mié 16 dic');
    expect(formatDeadline(new Date(deadline), MARTES)).toBe('Mañana, 00:00');
    expect(view.figures.today).toBe(0);
  });

  it('en Nochevieja, mañana es año nuevo', () => {
    const nochevieja = new Date('2026-12-31T10:00:00+01:00');
    const view = build([pending('2027-01-01T18:00+01:00'), pending('2026-12-31T18:00+01:00')], { now: nochevieja });
    expect(view.groups.map((g) => g.label)).toEqual(['Hoy · jue 31 dic', 'Mañana · vie 1 ene']);
    expect(view.figures.week).toBe(2);
  });
});

describe('buildDesignerWeek: tu semana', () => {
  it('la semana va de lunes a domingo con la hora de España', () => {
    const view = build([
      pending('2026-12-20T23:59+01:00', { id: 'domingo' }),
      pending('2026-12-21T00:00+01:00', { id: 'lunes-siguiente' }),
    ]);
    expect(view.week.pending.map((d) => d.id)).toEqual(['domingo']);
    expect(view.figures.week).toBe(1);
  });

  it('al pasar de semana salen sus diseños, y las cifras siguen siendo las de hoy', () => {
    const designs = [pending('2026-12-19T12:00+01:00'), pending('2026-12-23T12:00+01:00', { id: 'siguiente' })];
    const view = build(designs, { week: new Date(2026, 11, 21) });
    expect(view.week.pending.map((d) => d.id)).toEqual(['siguiente']);
    expect(view.figures.week).toBe(1);
  });

  it('una semana a caballo entre dos años es una sola', () => {
    const designs = [pending('2026-12-30T12:00+01:00', { id: 'a' }), pending('2027-01-03T12:00+01:00', { id: 'b' })];
    const view = build(designs, { week: new Date(2026, 11, 28) });
    expect(view.week.pending.map((d) => d.id)).toEqual(['a', 'b']);
  });

  it('cuenta cuántos pendientes de la semana están ya arriba', () => {
    const view = build([pending('2026-12-15T18:00+01:00'), pending('2026-12-14T18:00+01:00')]);
    expect(view.week.pending).toEqual([]);
    expect(view.week.above).toBe(2);
  });

  it('los entregados, solo los de la semana que se mira y por fecha', () => {
    const view = build([
      delivered('2026-12-18T12:00+01:00', { id: 'b' }),
      delivered('2026-12-14T12:00+01:00', { id: 'a' }),
      delivered('2026-12-13T12:00+01:00'),
    ]);
    expect(view.week.delivered.map((d) => d.id)).toEqual(['a', 'b']);
    expect(view.groups).toEqual([]);
  });
});

describe('buildDesignerWeek: lo devuelto con cambios', () => {
  // Subir a revisión ya cuenta como entregado, y pedir cambios no lo toca: lo devuelto
  // llega entregado. Si aquí se filtrara por pendiente, no saldría ninguno.
  const devuelto = delivered('2026-12-11T12:00+01:00', { id: 'devuelto', review_status: 'changes' });

  it('sale aunque cuente como entregado y sea de otra semana, y solo en su sitio', () => {
    const view = build([devuelto], { review: true });
    expect(view.returned.map((d) => d.id)).toEqual(['devuelto']);
    expect(view.figures.returned).toBe(1);
    // En su semana tampoco se repite, pero la semana sabe que queda algo por hacer arriba.
    const suya = build([devuelto], { review: true, week: new Date(2026, 11, 7) });
    expect(suya.week).toEqual({ pending: [], delivered: [], above: 1 });
  });

  it('si además está pendiente, no se repite en lo próximo a vencer ni en la semana', () => {
    const d = pending('2026-12-16T20:00+01:00', { review_status: 'changes' });
    const view = build([d], { review: true });
    expect(shown(view)).toEqual([d]);
    expect(view.returned).toEqual([d]);
    // Vence en 48 h y sigue pendiente: las cifras lo cuentan, como en el dibujo.
    expect(view.figures).toMatchObject({ week: 1, soon: 1, returned: 1 });
    expect(view.week.above).toBe(1);
  });

  it('por fecha, estén entregados o no', () => {
    const despues = pending('2026-12-19T21:00+01:00', { id: 'despues', review_status: 'changes' });
    expect(build([despues, devuelto], { review: true }).returned.map((d) => d.id)).toEqual(['devuelto', 'despues']);
  });

  it('con Revisión escondida es un diseño más: entregado o pendiente', () => {
    const d = pending('2026-12-16T20:00+01:00', { review_status: 'changes' });
    const view = build([devuelto, d], { week: new Date(2026, 11, 7) });
    expect(view.returned).toEqual([]);
    expect(view.figures.returned).toBe(0);
    expect(view.week.delivered).toEqual([devuelto]);
    expect(view.groups[0].designs).toEqual([d]);
  });
});

describe('buildDesignerWeek: cifras', () => {
  it('pendientes de esta semana, los que vencen en 48 h y cuántos son hoy', () => {
    const view = build([
      pending('2026-12-14T21:00+01:00'),
      pending('2026-12-15T18:00+01:00'),
      pending('2026-12-16T18:00+01:00'),
      pending('2026-12-20T18:00+01:00'),
      pending('2026-12-08T18:00+01:00'),
      pending('2026-12-28T18:00+01:00'),
      delivered('2026-12-15T18:00+01:00'),
    ]);
    expect(view.figures).toEqual({ week: 4, soon: 2, today: 1, overdue: 2, returned: 0 });
  });

  it('sin nada, todo a cero y sin grupos', () => {
    const view = build([]);
    expect(view.figures).toEqual({ week: 0, soon: 0, today: 0, overdue: 0, returned: 0 });
    expect(view.groups).toEqual([]);
    expect(view.week).toEqual({ pending: [], delivered: [], above: 0 });
  });
});

describe('nada se queda sin salir ni sale dos veces', () => {
  // Un instante cada cinco horas, desde hace cuatro semanas hasta dentro de tres, y en cada
  // uno las ocho mezclas de entrega y revisión.
  const statuses = ['BACKLOG', 'DELIVERED'] as const;
  const reviews = [null, 'pending', 'changes', 'approved'] as const;
  const START = new Date('2026-11-16T00:00:00+01:00').getTime();
  const designs: Item[] = Array.from({ length: 1880 }, (_, i) => ({
    id: `m-${i}`,
    deadline_at: new Date(START + Math.floor(i / 8) * 5 * 3_600_000).toISOString(),
    status: statuses[i % 2],
    review_status: reviews[Math.floor(i / 2) % 4],
  }));

  for (const review of [false, true]) {
    for (const [name, now] of [
      ['un martes', MARTES],
      ['un sábado por la noche', new Date('2026-12-19T23:30:00+01:00')],
      ['un lunes nada más empezar', new Date('2026-12-14T00:00:00+01:00')],
    ] as const) {
      it(`${name}, con Revisión ${review ? 'a la vista' : 'escondida'}`, () => {
        const view = build(designs, { now, review });
        const ids = shown(view).map((d) => d.id);
        expect(new Set(ids).size).toBe(ids.length);

        const visible = new Set(ids);
        const weekStart = new Date('2026-12-14T00:00:00+01:00').getTime();
        const weekEnd = new Date('2026-12-21T00:00:00+01:00').getTime();
        const mustShow = designs.filter((d) => {
          const at = new Date(d.deadline_at).getTime();
          if (review && d.review_status === 'changes') return true;
          const thisWeek = at >= weekStart && at < weekEnd;
          return d.status === 'DELIVERED' ? thisWeek : thisWeek || getUrgency(d.deadline_at, false, now) !== null;
        });
        expect(mustShow.filter((d) => !visible.has(d.id))).toEqual([]);
        // Y nada de más: lo que falta es de otras semanas.
        expect(ids.length).toBe(mustShow.length);
      });
    }
  }
});

describe('mergeDesigns', () => {
  it('junta las listas sin repetir', () => {
    const a = pending('2026-12-15T18:00+01:00', { id: 'a' });
    const b = pending('2026-12-16T18:00+01:00', { id: 'b' });
    expect(mergeDesigns([a], [a, b]).map((d) => d.id)).toEqual(['a', 'b']);
  });

  it('si una lista llega antes que otra, manda la copia más reciente', () => {
    const before = pending('2026-12-15T18:00+01:00', { id: 'a', updated_at: '2026-12-15T09:00:00Z' });
    const after = { ...before, status: 'DELIVERED' as const, updated_at: '2026-12-15T09:05:00Z' };
    expect(mergeDesigns([before], [after])).toEqual([after]);
    expect(mergeDesigns([after], [before])).toEqual([after]);
  });
});
