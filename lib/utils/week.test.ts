import { describe, expect, it } from 'vitest';
import { endOfDayInTeamZone, parseWeekParam, startOfDayInTeamZone, weekParam } from './week';

// F2.5 de la auditoría del 2026-12-02: el servidor de Vercel va en hora universal,
// y la semana se cortaba a la 01:00 o a las 02:00 de España.
describe('startOfDayInTeamZone / endOfDayInTeamZone', () => {
  it('en invierno, el día de España empieza a las 23:00 universales del anterior', () => {
    expect(startOfDayInTeamZone('2026-12-07').toISOString()).toBe('2026-12-06T23:00:00.000Z');
    expect(endOfDayInTeamZone('2026-12-13').toISOString()).toBe('2026-12-13T22:59:59.999Z');
  });

  it('en verano, a las 22:00 universales', () => {
    expect(startOfDayInTeamZone('2026-07-06').toISOString()).toBe('2026-07-05T22:00:00.000Z');
    expect(endOfDayInTeamZone('2026-07-12').toISOString()).toBe('2026-07-12T21:59:59.999Z');
  });

  it('el día del cambio a verano empieza en invierno y acaba en verano', () => {
    expect(startOfDayInTeamZone('2026-03-29').toISOString()).toBe('2026-03-28T23:00:00.000Z');
    expect(endOfDayInTeamZone('2026-03-29').toISOString()).toBe('2026-03-29T21:59:59.999Z');
  });

  it('el día del cambio a invierno empieza en verano y acaba en invierno', () => {
    expect(startOfDayInTeamZone('2026-10-25').toISOString()).toBe('2026-10-24T22:00:00.000Z');
    expect(endOfDayInTeamZone('2026-10-25').toISOString()).toBe('2026-10-25T22:59:59.999Z');
  });

  it('un diseño del lunes a las 00:30 de España cae en la semana de ese lunes', () => {
    const delivery = new Date('2026-12-06T23:30:00.000Z'); // lunes 7, 00:30 en Madrid
    expect(delivery >= startOfDayInTeamZone('2026-12-07')).toBe(true);
    expect(delivery <= endOfDayInTeamZone('2026-12-06')).toBe(false);
  });
});

// F2.6: la semana viaja en la dirección para que volver a Semana no la pierda.
describe('parseWeekParam / weekParam', () => {
  const now = new Date(2026, 11, 9, 12, 0); // miércoles 9 de diciembre

  it('lleva cualquier día a su lunes', () => {
    expect(weekParam(new Date(2026, 11, 13, 23, 0))).toBe('2026-12-07');
    expect(weekParam(new Date(2026, 11, 7, 0, 0))).toBe('2026-12-07');
  });

  it('lee la semana de la dirección', () => {
    expect(weekParam(parseWeekParam('2026-11-30', now))).toBe('2026-11-30');
    expect(weekParam(parseWeekParam('2026-12-02', now))).toBe('2026-11-30');
  });

  it('sin semana, o con una que no es fecha, la de hoy', () => {
    expect(weekParam(parseWeekParam(null, now))).toBe('2026-12-07');
    expect(weekParam(parseWeekParam('ayer', now))).toBe('2026-12-07');
    expect(weekParam(parseWeekParam('2026-13-45', now))).toBe('2026-12-07');
  });
});
