import { readFileSync, readdirSync, statSync } from 'fs';
import path from 'path';
import { describe, expect, it } from 'vitest';

/**
 * El control de sesión del servidor (`middleware.ts`) solo corre en las rutas de su
 * lista, y la lista se escribe a mano: Next.js la exige literal, no se puede sacar
 * de otro archivo. Se ha olvidado dos veces una pantalla: el campograma (`83bd445`)
 * y Revisión (F2.1 de la auditoría del 2026-12-02), que se servía sin sesión, se
 * asomaba antes de saltar a la entrada y no renovaba la sesión caducada. Esta
 * prueba falla si una pantalla del panel se queda fuera.
 */

const ROOT = __dirname;

function matcherEntries(): string[] {
  const source = readFileSync(path.join(ROOT, 'middleware.ts'), 'utf8');
  const block = source.match(/matcher:\s*\[([\s\S]*?)\]/)?.[1] ?? '';
  // Sin comentarios: una ruta comentada no protege nada y no puede contar.
  const code = block.replace(/\/\*[\s\S]*?\*\//g, '').replace(/\/\/.*$/gm, '');
  return [...code.matchAll(/'([^']+)'/g)].map((m) => m[1]);
}

function containsPage(dir: string): boolean {
  return readdirSync(dir).some((name) => {
    const full = path.join(dir, name);
    if (statSync(full).isDirectory()) return containsPage(full);
    return name === 'page.tsx';
  });
}

const DASHBOARD = path.join(ROOT, 'app/(dashboard)');
const dashboardSections = readdirSync(DASHBOARD).filter((name) => {
  const full = path.join(DASHBOARD, name);
  return statSync(full).isDirectory() && containsPage(full);
});

describe('control de sesión del servidor', () => {
  it('encuentra las pantallas del panel', () => {
    expect(dashboardSections).toContain('inicio');
    expect(dashboardSections.length).toBeGreaterThan(5);
  });

  it('cubre todas las pantallas del panel', () => {
    const matcher = matcherEntries();
    const missing = dashboardSections.filter((s) => !matcher.includes(`/${s}/:path*`));
    expect(missing).toEqual([]);
  });

  // Sin sesión, el formulario de nueva contraseña se asomaba un instante antes de
  // saltar a la entrada (F3.14). El enlace del correo pasa antes por /auth/confirm,
  // que abre la sesión en el servidor, así que quien llega por él sí entra.
  it('cubre la página de nueva contraseña', () => {
    expect(matcherEntries()).toContain('/reset-password');
  });
});
