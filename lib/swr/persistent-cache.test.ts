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
      ['market', { clubs: [], players: [], phPlayers: [] }],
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
