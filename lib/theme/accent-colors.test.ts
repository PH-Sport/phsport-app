import { describe, expect, it } from 'vitest';
import { ACCENT_COLORS, DEFAULT_ACCENT, accentThemeCss, isAccentKey } from './accent-colors';

// Contraste WCAG entre dos colores HSL «H S% L%».
function rgb(hsl: string): [number, number, number] {
  const [h, s, l] = hsl.split(' ').map((v) => parseFloat(v));
  const a = (s / 100) * Math.min(l / 100, 1 - l / 100);
  const f = (n: number) => {
    const k = (n + h / 30) % 12;
    return l / 100 - a * Math.max(-1, Math.min(k - 3, 9 - k, 1));
  };
  return [f(0), f(8), f(4)];
}
function luminance(hsl: string): number {
  const lin = (v: number) => (v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4);
  const [r, g, b] = rgb(hsl).map(lin);
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}
function contrast(a: string, b: string): number {
  const [x, y] = [luminance(a), luminance(b)].sort((m, n) => n - m);
  return (x + 0.05) / (y + 0.05);
}

// Los fondos de la app: crema en claro, carbón en oscuro (globals.css).
const BG_LIGHT = '36 24% 97%';
const BG_DARK = '220 14% 8%';

describe('colores de acento', () => {
  it('quedan cuatro, con el dorado de PH por defecto', () => {
    expect(ACCENT_COLORS.map((c) => c.key)).toEqual(['gold', 'green', 'blue', 'purple']);
    expect(DEFAULT_ACCENT).toBe('gold');
  });

  it('una clave retirada ya no vale, y la app cae en el dorado', () => {
    for (const old of ['red', 'orange', 'pink', 'teal']) expect(isAccentKey(old)).toBe(false);
  });

  it('el texto sobre cada acento se lee (4,5:1) en claro y en oscuro', () => {
    for (const c of ACCENT_COLORS) {
      for (const v of [c.light, c.dark]) {
        expect(contrast(v.primary, v.foreground), `${c.key} ${v.primary}`).toBeGreaterThanOrEqual(4.5);
      }
    }
  });

  it('el tono suelto sobre el fondo (el «fuerte» de Mochi) se lee en claro y en oscuro', () => {
    for (const c of ACCENT_COLORS) {
      expect(contrast(c.light.strong ?? c.light.primary, BG_LIGHT), `${c.key} claro`).toBeGreaterThanOrEqual(4.5);
      expect(contrast(c.dark.strong ?? c.dark.primary, BG_DARK), `${c.key} oscuro`).toBeGreaterThanOrEqual(4.5);
    }
  });

  it('cada regla le pasa a Mochi su acento, el texto de encima y el tono fuerte', () => {
    const css = accentThemeCss();
    for (const c of ACCENT_COLORS) {
      expect(css).toContain(`:root[data-accent="${c.key}"]{`);
      expect(css).toContain(`--mochi-accent:hsl(${c.light.primary})`);
      expect(css).toContain(`--mochi-on-accent:hsl(${c.dark.foreground})`);
    }
    expect(css).toContain('--mochi-accent-strong:hsl(38 80% 32%)');
  });
});
