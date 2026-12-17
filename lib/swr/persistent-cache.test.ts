import { describe, it, expect } from 'vitest';
import { persistableEntries } from './persistent-cache';

describe('persistableEntries', () => {
  it('la cartera no se guarda en el equipo, y el resto de la caché sí', () => {
    const map = new Map<string, unknown>([
      ['designs', [1]],
      ['portfolio', { players: [] }],
      ['portfolio-names', []],
      ['portfolio-inactive', []],
      ['portfolio-history:abc', []],
    ]);
    expect(persistableEntries(map)).toEqual([['designs', [1]]]);
  });

  it('el Mercado tampoco: trae jugadores de fuera, que pueden ser menores', () => {
    const map = new Map<string, unknown>([
      ['designs', [1]],
      ['market', { clubs: [], players: [] }],
    ]);
    expect(persistableEntries(map)).toEqual([['designs', [1]]]);
  });

  it('las invitaciones tampoco: llevan el enlace y correos de quien aún no ha entrado', () => {
    const map = new Map<string, unknown>([
      ['designs', [1]],
      ['invitations', [{ token: 't' }]],
      ['invitations/mine/u1', 'pending'],
    ]);
    expect(persistableEntries(map)).toEqual([['designs', [1]]]);
  });

  it('el número de Revisión tampoco: la barra se pinta en el servidor, que no lo sabe', () => {
    const map = new Map<string, unknown>([
      ['designs', [1]],
      ['review-count', 3],
    ]);
    expect(persistableEntries(map)).toEqual([['designs', [1]]]);
  });
});
