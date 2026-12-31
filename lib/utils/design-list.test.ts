import { describe, expect, it } from 'vitest';
import { deliveredLabel, designSearchTerm, getDesignName, splitByDelivery, designCountLabel, SEARCH_LIMIT } from './design-list';

const d = (id: string, status: 'BACKLOG' | 'DELIVERED', deadline_at: string) => ({ id, status, deadline_at });

describe('splitByDelivery', () => {
  it('separa pendientes y entregados, cada parte por fecha de entrega', () => {
    const { pending, delivered } = splitByDelivery([
      d('c', 'BACKLOG', '2026-12-05T18:00:00Z'),
      d('x', 'DELIVERED', '2026-12-04T10:00:00Z'),
      d('a', 'BACKLOG', '2026-12-02T09:00:00Z'),
      d('w', 'DELIVERED', '2026-12-01T10:00:00Z'),
    ]);
    expect(pending.map((p) => p.id)).toEqual(['a', 'c']);
    expect(delivered.map((p) => p.id)).toEqual(['w', 'x']);
  });

  it('no toca la lista original', () => {
    const list = [d('b', 'BACKLOG', '2026-12-05T00:00:00Z'), d('a', 'BACKLOG', '2026-12-01T00:00:00Z')];
    splitByDelivery(list);
    expect(list.map((p) => p.id)).toEqual(['b', 'a']);
  });
});

describe('deliveredLabel', () => {
  const of = (...states: ('pending' | 'approved' | 'changes' | null)[]) => deliveredLabel(states.map((review_status) => ({ review_status })));
  it('dice cuánto espera revisión y cuánto está entregado', () => {
    expect(of('pending', 'approved', null)).toBe('1 en revisión · 2 entregados');
  });
  it('lo devuelto con cambios no cuenta como entregado', () => {
    expect(of('changes', null)).toBe('1 con cambios · 1 entregado');
  });
  it('lo que no hay no se nombra', () => {
    expect(of(null)).toBe('1 entregado');
    expect(of('pending', 'pending')).toBe('2 en revisión');
  });
});

describe('designSearchTerm', () => {
  it('devuelve el texto limpio', () => {
    expect(designSearchTerm('  copa   del rey ')).toBe('copa del rey');
  });

  it('quita lo que cerraría las comillas y los comodines', () => {
    expect(designSearchTerm('a"b\\c%d_e*f')).toBe('a b c d e f');
  });

  it('deja apóstrofos, comas y paréntesis, que entre comillas no son sintaxis', () => {
    expect(designSearchTerm("D'Ejemplo")).toBe("D'Ejemplo");
    expect(designSearchTerm('Ana, Bruno (MD)')).toBe('Ana, Bruno (MD)');
  });

  it('con una letra también busca; sin nada, no', () => {
    expect(designSearchTerm('9')).toBe('9');
    expect(designSearchTerm('   ')).toBeNull();
    expect(designSearchTerm(' % ')).toBeNull();
  });
});

describe('getDesignName', () => {
  it('nombra el diseño por el jugador', () => {
    expect(getDesignName({ player: 'Jugador Ejemplo', title: 'COPA DEL REY' })).toBe('Jugador Ejemplo');
  });

  it('sin jugador, o con el jugador en blanco, usa el título', () => {
    expect(getDesignName({ player: '', title: 'Cartel de pretemporada' })).toBe('Cartel de pretemporada');
    expect(getDesignName({ player: '   ', title: 'Cartel de pretemporada' })).toBe('Cartel de pretemporada');
    expect(getDesignName({ player: null, title: 'Cartel de pretemporada' })).toBe('Cartel de pretemporada');
    expect(getDesignName({ title: 'Cartel de pretemporada' })).toBe('Cartel de pretemporada');
  });
});

describe('designCountLabel', () => {
  it('cuenta diseños, o resultados si se busca', () => {
    expect(designCountLabel(1, false)).toBe('1 diseño');
    expect(designCountLabel(12, false)).toBe('12 diseños');
    expect(designCountLabel(1, true)).toBe('1 resultado');
    expect(designCountLabel(0, true)).toBe('0 resultados');
  });
  it('una búsqueda que llega al tope lo dice', () => {
    expect(designCountLabel(SEARCH_LIMIT, true)).toBe(`Los ${SEARCH_LIMIT} más recientes`);
    expect(designCountLabel(SEARCH_LIMIT, false)).toBe(`${SEARCH_LIMIT} diseños`);
  });
});
