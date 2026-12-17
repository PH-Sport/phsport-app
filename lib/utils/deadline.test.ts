import { describe, expect, it } from 'vitest';
import { formatDeadline, formatDeadlineInPhrase, getUrgency, minuteOptions } from './deadline';

// Fechas en hora local: la función formatea en la zona de quien mira.
const now = new Date(2026, 11, 3, 10, 0); // jueves 3 de diciembre de 2026, 10:00

describe('formatDeadline', () => {
  it('dice «Hoy», «Mañana» y «Ayer» cuando está cerca', () => {
    expect(formatDeadline(new Date(2026, 11, 3, 18, 0), now)).toBe('Hoy, 18:00');
    expect(formatDeadline(new Date(2026, 11, 4, 9, 30), now)).toBe('Mañana, 09:30');
    expect(formatDeadline(new Date(2026, 11, 2, 21, 0), now)).toBe('Ayer, 21:00');
  });

  it('cuenta días de calendario, no horas: mañana a primera hora es «Mañana»', () => {
    expect(formatDeadline(new Date(2026, 11, 4, 0, 30), new Date(2026, 11, 3, 23, 50))).toBe('Mañana, 00:30');
  });

  it('más lejos, el día de la semana y la fecha, sin año si es el actual', () => {
    expect(formatDeadline(new Date(2026, 11, 5, 18, 0), now)).toBe('sáb 5 dic, 18:00');
  });

  it('con el año cuando cae en otro', () => {
    expect(formatDeadline(new Date(2027, 0, 8, 12, 0), now)).toBe('vie 8 ene 2027, 12:00');
  });
});

describe('formatDeadlineInPhrase', () => {
  it('detrás de otra palabra, «hoy», «mañana» y «ayer» van en minúscula', () => {
    expect(formatDeadlineInPhrase(new Date(2026, 11, 3, 18, 0), now)).toBe('hoy, 18:00');
    expect(formatDeadlineInPhrase(new Date(2026, 11, 4, 9, 30), now)).toBe('mañana, 09:30');
    expect(formatDeadlineInPhrase(new Date(2026, 11, 2, 21, 0), now)).toBe('ayer, 21:00');
  });

  it('las fechas lejanas quedan igual', () => {
    expect(formatDeadlineInPhrase(new Date(2026, 11, 5, 18, 0), now)).toBe('sáb 5 dic, 18:00');
  });
});

describe('getUrgency', () => {
  const iso = (hoursFromNow: number) => new Date(now.getTime() + hoursFromNow * 3_600_000).toISOString();

  it('atrasado en cuanto pasa la hora de entrega', () => {
    expect(getUrgency(iso(-0.1), false, now)).toBe('overdue');
  });

  it('rojo por debajo de 24 h y ámbar por debajo de 48 h', () => {
    expect(getUrgency(iso(0), false, now)).toBe('h24');
    expect(getUrgency(iso(23.9), false, now)).toBe('h24');
    expect(getUrgency(iso(24), false, now)).toBe('h48');
    expect(getUrgency(iso(47.9), false, now)).toBe('h48');
  });

  it('sin prisa a partir de 48 h', () => {
    expect(getUrgency(iso(48), false, now)).toBeNull();
  });

  it('un diseño entregado nunca tiene prisa, aunque su fecha ya pasara', () => {
    expect(getUrgency(iso(-5), true, now)).toBeNull();
    expect(getUrgency(iso(3), true, now)).toBeNull();
  });
});

describe('minuteOptions', () => {
  it('ofrece los cuartos', () => {
    expect(minuteOptions(0)).toEqual([0, 15, 30, 45]);
    expect(minuteOptions(45)).toEqual([0, 15, 30, 45]);
  });

  it('si la hora que hay no cae en un cuarto, también la suya, en su sitio (V2)', () => {
    expect(minuteOptions(10)).toEqual([0, 10, 15, 30, 45]);
    expect(minuteOptions(59)).toEqual([0, 15, 30, 45, 59]);
  });
});
