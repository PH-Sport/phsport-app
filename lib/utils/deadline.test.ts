import { describe, expect, it } from 'vitest';
import { formatDeadline, formatDeadlineInPhrase } from './deadline';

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
