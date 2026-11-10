import { describe, it, expect } from 'vitest';
import { deriveAccess, type ProfileRole } from './access';
import { activeNavHref, canEnterRoute, navKeysFor, routeDepartment, showsCreative } from './navigation';

const role = (department: 'creativo' | 'agentes'): ProfileRole => ({
  id: department,
  name: department,
  department,
  permissions: [],
});
const accessWith = (...roles: ProfileRole[]) => deriveAccess({ kind: 'AGENCIA', roles });

describe('routeDepartment', () => {
  it('las pantallas de diseños son de creativo', () => {
    for (const p of ['/inicio', '/mi-semana', '/equipo', '/equipo/abc', '/disenos']) {
      expect(routeDepartment(p)).toBe('creativo');
    }
  });
  it('el campograma es de Agentes', () => {
    expect(routeDepartment('/campograma')).toBe('agentes');
  });
  it('lo común no es de nadie', () => {
    for (const p of ['/ajustes', '/ayuda', '/']) expect(routeDepartment(p)).toBeNull();
  });
  it('no confunde un prefijo con una ruta', () => {
    expect(routeDepartment('/inicio-viejo')).toBeNull();
  });
});

describe('canEnterRoute', () => {
  it('un agente no entra en creativo y sí en el campograma y en lo común', () => {
    const a = accessWith(role('agentes'));
    expect(canEnterRoute('/disenos', a)).toBe(false);
    expect(canEnterRoute('/campograma', a)).toBe(true);
    expect(canEnterRoute('/ajustes', a)).toBe(true);
  });
  it('creativo no entra en el campograma', () => {
    expect(canEnterRoute('/campograma', accessWith(role('creativo')))).toBe(false);
  });
  it('con los dos departamentos entra en todo', () => {
    const a = accessWith(role('creativo'), role('agentes'));
    expect(canEnterRoute('/disenos', a)).toBe(true);
    expect(canEnterRoute('/campograma', a)).toBe(true);
  });
  it('una cuenta sin roles no se queda en blanco: pasa como hasta ahora', () => {
    expect(canEnterRoute('/inicio', accessWith())).toBe(true);
  });
});

describe('la cuenta de desarrollador probando un rol', () => {
  const probando = (department: 'creativo' | 'agentes') =>
    deriveAccess({ kind: 'AGENCIA', is_dev: true, roles: [role('creativo')], dev_role: role(department) });

  it('como Agente solo ve el campograma y no entra en creativo', () => {
    expect(navKeysFor(probando('agentes'))).toEqual(['campo', 'lista']);
    expect(canEnterRoute('/disenos', probando('agentes'))).toBe(false);
  });
  it('como creativo no ve el campograma', () => {
    expect(navKeysFor(probando('creativo'))).toEqual(['inicio', 'semana', 'disenos']);
    expect(canEnterRoute('/campograma', probando('creativo'))).toBe(false);
  });
});

describe('showsCreative', () => {
  it('quien solo es de Agentes no ve lo de creativo, y la cuenta de desarrollador sí', () => {
    expect(showsCreative(accessWith(role('agentes')))).toBe(false);
    expect(showsCreative(deriveAccess({ kind: 'AGENCIA', is_dev: true, roles: [] }))).toBe(true);
  });
});

describe('navKeysFor', () => {
  it('creativo ve sus tres entradas', () => {
    expect(navKeysFor(accessWith(role('creativo')))).toEqual(['inicio', 'semana', 'disenos']);
  });
  it('un agente solo ve el campograma', () => {
    expect(navKeysFor(accessWith(role('agentes')))).toEqual(['campo', 'lista']);
  });
  it('con los dos, el campograma va al final', () => {
    expect(navKeysFor(accessWith(role('creativo'), role('agentes')))).toEqual([
      'inicio',
      'semana',
      'disenos',
      'campo',
      'lista',
    ]);
  });
  it('sin roles (o con la sesión aún cargando) se ve lo de creativo, como hasta ahora', () => {
    expect(showsCreative(accessWith())).toBe(true);
    expect(navKeysFor(accessWith())).toEqual(['inicio', 'semana', 'disenos']);
  });
  it('la cuenta de desarrollador ve las cinco entradas y entra en todo', () => {
    const dev = deriveAccess({ kind: 'AGENCIA', is_dev: true, roles: [role('creativo')] });
    expect(navKeysFor(dev)).toEqual(['inicio', 'semana', 'disenos', 'campo', 'lista']);
    expect(canEnterRoute('/campograma', dev)).toBe(true);
  });
});

describe('activeNavHref', () => {
  const hrefs = ['/inicio', '/campograma', '/campograma/lista'];

  it('en la lista se enciende Lista, no también Campo', () => {
    expect(activeNavHref(hrefs, '/campograma/lista')).toBe('/campograma/lista');
  });
  it('en el campo, Campo', () => {
    expect(activeNavHref(hrefs, '/campograma')).toBe('/campograma');
  });
  it('una ruta de dentro enciende su sección', () => {
    expect(activeNavHref(['/equipo'], '/equipo/abc')).toBe('/equipo');
  });
  it('sin coincidencia, nada', () => {
    expect(activeNavHref(hrefs, '/ajustes')).toBeUndefined();
  });
});
