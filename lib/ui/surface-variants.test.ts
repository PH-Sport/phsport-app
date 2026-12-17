import { describe, it, expect } from 'vitest';
import { surfaceClasses } from './surface-variants';

const has = (classes: string, name: string) => classes.split(/\s+/).includes(name);

describe('surfaceClasses', () => {
  it('grouped lleva filo y sombra también en movil (fondo blanco, fase A de Mochi)', () => {
    const c = surfaceClasses('grouped');
    for (const name of ['bg-card', 'rounded-surface', 'border', 'border-border', 'shadow-raised']) {
      expect(has(c, name)).toBe(true);
    }
  });

  it('grouped no repite nada bajo md:, que ganaría a lo que pida quien la usa', () => {
    expect(surfaceClasses('grouped')).not.toMatch(/(^|\s)md:/);
  });

  it('plain no pinta superficie en movil y es la misma tarjeta desde md:', () => {
    const c = surfaceClasses('plain');
    expect(has(c, 'bg-transparent')).toBe(true);
    for (const name of ['bg-card', 'rounded-surface', 'border', 'border-border', 'shadow-raised']) {
      expect(has(c, name)).toBe(false);
      expect(has(c, `md:${name}`)).toBe(true);
    }
  });

  it('inset lleva solo el filo, con la esquina que fija el contenedor', () => {
    const c = surfaceClasses('inset');
    expect(has(c, 'rounded-nested')).toBe(true);
    expect(has(c, 'border')).toBe(true);
    expect(c).not.toContain('shadow');
    expect(c).not.toContain('bg-');
    // No vuelve a fijar la variable: lo de dentro sigue con la de la tarjeta o la ventana.
    expect(c).not.toContain('--mochi-nested-radius');
  });

  it('las tarjetas fijan la esquina de los botones y recuadros de dentro', () => {
    expect(surfaceClasses('grouped')).toContain('[--mochi-nested-radius:var(--mochi-radius-xl-control)]');
    expect(surfaceClasses('plain')).toContain('md:[--mochi-nested-radius:var(--mochi-radius-xl-control)]');
  });
});
