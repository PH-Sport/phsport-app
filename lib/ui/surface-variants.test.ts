import { describe, it, expect } from 'vitest';
import { surfaceClasses } from './surface-variants';

describe('surfaceClasses', () => {
  it('grouped lleva filo y sombra también en movil (fondo blanco, fase A de Mochi)', () => {
    const c = surfaceClasses('grouped');
    expect(c).toContain('bg-card');
    expect(c).toContain('rounded-surface');
    expect(c).toMatch(/(^|\s)border(\s|$)/);
    expect(c).toMatch(/(^|\s)shadow-raised(\s|$)/);
  });

  it('plain no pinta superficie en movil', () => {
    const c = surfaceClasses('plain');
    expect(c).toContain('bg-transparent');
    // Solo el de escritorio (md:rounded-surface): en movil, sin radio.
    expect(c).not.toMatch(/(^|\s)rounded-surface/);
  });

  it('ambas variantes restauran el escritorio actual bajo md:', () => {
    for (const v of ['grouped', 'plain'] as const) {
      const c = surfaceClasses(v);
      expect(c).toContain('md:border');
      expect(c).toContain('md:border-border');
      expect(c).toContain('md:bg-card');
      expect(c).toContain('md:rounded-surface');
      expect(c).toContain('md:shadow-raised');
    }
  });
});
