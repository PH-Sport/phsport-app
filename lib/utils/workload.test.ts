import { describe, expect, it } from 'vitest';
import { isOverloaded, loadPercent } from './workload';

describe('carga de un diseñador', () => {
  it('es la carga sobre la capacidad, en porcentaje redondeado', () => {
    expect(loadPercent(6, 10)).toBe(60);
    expect(loadPercent(1, 3)).toBe(33);
    expect(loadPercent(13, 10)).toBe(130);
  });

  it('sin capacidad no hay porcentaje ni sobrecarga', () => {
    expect(loadPercent(5, 0)).toBe(0);
    expect(isOverloaded(5, 0)).toBe(false);
  });

  it('solo pasar de la capacidad es sobrecarga; llegar justo, no', () => {
    expect(isOverloaded(10, 10)).toBe(false);
    expect(isOverloaded(11, 10)).toBe(true);
  });

  it('seis diseños de peso 1 con capacidad 10 no son sobrecarga (el caso que se contradecía)', () => {
    expect(isOverloaded(6, 10)).toBe(false);
  });
});
