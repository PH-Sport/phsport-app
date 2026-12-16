import { describe, it, expect } from 'vitest';
import { normalizeName } from './normalize-name';

describe('normalizeName', () => {
  it('pasa a minúsculas y quita diacríticos', () => {
    expect(normalizeName('Álex')).toBe('alex');
  });

  it('quita diacríticos de varias vocales y mayúsculas', () => {
    expect(normalizeName('José María Núñez')).toBe('jose maria nunez');
  });
});
