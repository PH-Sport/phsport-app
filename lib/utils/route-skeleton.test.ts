import { readdirSync, statSync } from 'fs';
import path from 'path';
import { describe, expect, it } from 'vitest';
import { deriveAccess, viewModeFor, type Permission, type ProfileRole } from './access';
import { routeSkeletonFor } from './route-skeleton';

const role = (department: ProfileRole['department'], ...permissions: Permission[]): ProfileRole => ({
  id: `${department}-${permissions.join('-')}`,
  name: 'Rol',
  department,
  permissions,
});

const GESTOR = role('creativo', 'aprobar_disenos', 'gestionar_roles');
const DISENADOR = role('creativo', 'recibir_asignaciones');
const AGENTE = role('agentes');

const see = (pathname: string, roles: ProfileRole[], dev: { is_dev?: boolean; dev_role?: ProfileRole } = {}) => {
  const profile = { kind: 'AGENCIA' as const, roles, is_dev: false, dev_role: null, ...dev };
  return routeSkeletonFor(pathname, deriveAccess(profile), viewModeFor(profile));
};

const CREATIVE = ['/inicio', '/mi-semana', '/semana', '/semana/abc', '/disenos', '/revision'];
const AGENTS = ['/campograma', '/campograma/lista', '/campograma/j/abc', '/mercado'];

describe('routeSkeletonFor', () => {
  it('no enseña a Agentes nada de creativo, ni al revés', () => {
    expect(CREATIVE.slice(1).map((p) => see(p, [AGENTE]))).toEqual(CREATIVE.slice(1).map(() => null));
    for (const r of [GESTOR, DISENADOR]) {
      expect(AGENTS.map((p) => see(p, [r]))).toEqual(AGENTS.map(() => null));
    }
  });

  it('a quien diseña le enseña su Semana y no las pantallas de quien reparte', () => {
    expect(see('/inicio', [DISENADOR])).toBe('mi-semana');
    expect(see('/mi-semana', [DISENADOR])).toBe('mi-semana');
    expect(see('/semana', [DISENADOR])).toBeNull();
    expect(see('/semana/abc', [DISENADOR])).toBeNull();
  });

  it('a quien reparte, las suyas', () => {
    expect(see('/inicio', [GESTOR])).toBe('inicio');
    expect(see('/semana', [GESTOR])).toBe('semana');
    expect(see('/semana/abc', [GESTOR])).toBe('semana-persona');
    expect(see('/mi-semana', [GESTOR])).toBeNull();
  });

  it('con dos departamentos, los dos', () => {
    expect(see('/inicio', [GESTOR, AGENTE])).toBe('inicio');
    expect(AGENTS.map((p) => see(p, [GESTOR, AGENTE]))).toEqual(['campograma', 'campograma', 'campograma', 'mercado']);
  });

  it('Revisión solo sale a la cuenta de desarrollador, y no probando un rol', () => {
    expect(see('/revision', [GESTOR])).toBeNull();
    expect(see('/revision', [], { is_dev: true })).toBe('revision');
    expect(see('/revision', [], { is_dev: true, dev_role: GESTOR })).toBeNull();
    expect(see('/inicio', [], { is_dev: true, dev_role: AGENTE })).toBe('campograma');
  });

  it('en Inicio, donde abre la app instalada, a Agentes le enseña su campo', () => {
    expect(see('/inicio', [AGENTE])).toBe('campograma');
  });

  it('una dirección que no conoce se queda sin esqueleto', () => {
    expect(see('/ajustes/debug', [GESTOR])).toBeNull();
    expect(see('/inicio/otra', [GESTOR])).toBeNull();
  });

  it('cubre todas las secciones del panel', () => {
    const dashboard = path.join(__dirname, '../../app/(dashboard)');
    const sections = readdirSync(dashboard).filter((name) => statSync(path.join(dashboard, name)).isDirectory());
    const missing = sections.filter(
      (s) => !see(`/${s}`, [GESTOR, AGENTE], { is_dev: true }) && !see(`/${s}`, [DISENADOR])
    );
    expect(sections.length).toBeGreaterThan(5);
    expect(missing).toEqual([]);
  });
});
