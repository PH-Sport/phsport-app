import { describe, expect, it } from 'vitest';
import { springs } from 'mochi-ui/tokens';
import { framerSpring } from './mochi-motion';

describe('framerSpring', () => {
  it('convierte respuesta y amortiguación en rigidez y amortiguación con masa 1', () => {
    // response 1 s → ω = 2π; rigidez 4π², amortiguación 2·0,5·2π = 2π.
    const s = framerSpring({ response: 1, damping: 0.5 });
    expect(s.type).toBe('spring');
    expect(s.mass).toBe(1);
    expect(s.stiffness).toBeCloseTo(4 * Math.PI * Math.PI, 6);
    expect(s.damping).toBeCloseTo(2 * Math.PI, 6);
  });

  it('respeta la proporción de amortiguación de Mochi', () => {
    // La proporción c / (2·√(k·m)) tiene que volver a dar el `damping` de Mochi:
    // si no, el muelle rebotaría más (o menos) que en la librería.
    for (const spring of Object.values(springs)) {
      const s = framerSpring(spring);
      expect(s.damping / (2 * Math.sqrt(s.stiffness * s.mass))).toBeCloseTo(spring.damping, 6);
    }
  });

  it('un muelle más rápido es más rígido', () => {
    expect(framerSpring(springs.snappy).stiffness).toBeGreaterThan(framerSpring(springs.morph).stiffness);
  });
});
