import { describe, it, expect } from 'vitest';
import { deriveAccess, homeForProfile, type ProfileRole } from './access';
import { activeNavHref, agentCreateOptions, canEnterRoute, createActionFor, devViewFor, isPlayerLink, navKeysFor, parseDevView, parseSidebarExpanded, playerLinkPath, routeDepartment, showsCreative, searchWithout, sidebarShortcut } from './navigation';

const role = (department: 'creativo' | 'agentes'): ProfileRole => ({
  id: department,
  name: department,
  department,
  permissions: [],
});
const accessWith = (...roles: ProfileRole[]) => deriveAccess({ kind: 'AGENCIA', roles });

describe('routeDepartment', () => {
  it('las pantallas de diseños son de creativo', () => {
    for (const p of ['/inicio', '/mi-semana', '/semana', '/semana/abc', '/disenos']) {
      expect(routeDepartment(p)).toBe('creativo');
    }
  });
  it('el campograma es de Agentes', () => {
    expect(routeDepartment('/campograma')).toBe('agentes');
  });
  it('el Mercado es de Agentes, y creativo no entra', () => {
    expect(routeDepartment('/mercado')).toBe('agentes');
    expect(canEnterRoute('/mercado', accessWith(role('creativo')))).toBe(false);
    expect(canEnterRoute('/mercado', accessWith(role('agentes')))).toBe(true);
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
  it('el enlace de un jugador es del campograma: creativo no entra', () => {
    expect(canEnterRoute(playerLinkPath('abc'), accessWith(role('creativo')))).toBe(false);
    expect(canEnterRoute(playerLinkPath('abc'), accessWith(role('agentes')))).toBe(true);
  });
});

describe('el enlace de un jugador', () => {
  it('lleva el identificador, no el nombre', () => {
    expect(playerLinkPath('7f3a2c-0000')).toBe('/campograma/j/7f3a2c-0000');
  });
  it('se reconoce, con o sin barra final', () => {
    expect(isPlayerLink('/campograma/j/7f3a2c')).toBe(true);
    expect(isPlayerLink('/campograma/j/7f3a2c/')).toBe(true);
  });
  it('no confunde otras rutas del campograma', () => {
    expect(isPlayerLink('/campograma')).toBe(false);
    expect(isPlayerLink('/campograma/lista')).toBe(false);
    expect(isPlayerLink('/campograma/j')).toBe(false);
    expect(isPlayerLink('/campograma/j/')).toBe(false);
    expect(isPlayerLink('/campograma/j/a/b')).toBe(false);
  });
});

describe('la cuenta de desarrollador probando un rol', () => {
  const probando = (department: 'creativo' | 'agentes') =>
    deriveAccess({ kind: 'AGENCIA', is_dev: true, roles: [role('creativo')], dev_role: role(department) });

  it('como Agente solo ve el campograma y no entra en creativo', () => {
    expect(navKeysFor(probando('agentes'))).toEqual(['campo', 'lista', 'mercado']);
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
  it('creativo ve sus tres entradas: Revisión aún no es para el equipo', () => {
    expect(navKeysFor(accessWith(role('creativo')))).toEqual(['inicio', 'semana', 'disenos']);
  });
  // Inicio y Mi semana se funden en una sola pantalla para quien recibe diseños (P1.4).
  describe('quien recibe diseños', () => {
    const disenador: ProfileRole = { ...role('creativo'), permissions: ['recibir_asignaciones'] };
    it('no tiene Inicio: su entrada es Semana', () => {
      expect(navKeysFor(accessWith(disenador))).toEqual(['semana', 'disenos']);
      expect(navKeysFor(deriveAccess({ kind: 'AGENCIA', roles: [disenador] }, true))).toEqual(['semana', 'disenos', 'revision']);
    });
    it('si además reparte, tampoco: la cara que ve es la de diseñador', () => {
      const gestor: ProfileRole = { ...role('creativo'), id: 'gestor', permissions: ['aprobar_disenos', 'gestionar_roles'] };
      expect(navKeysFor(accessWith(gestor, disenador))).toEqual(['semana', 'disenos']);
      expect(navKeysFor(accessWith(gestor))).toEqual(['inicio', 'semana', 'disenos']);
    });
    it('con Agentes, conserva lo de Agentes detrás', () => {
      expect(navKeysFor(accessWith(disenador, role('agentes')))).toEqual(['semana', 'disenos', 'campo', 'lista', 'mercado']);
    });
    it('la cuenta de desarrollador probando ese rol ve lo mismo', () => {
      const dev = deriveAccess({ kind: 'AGENCIA', is_dev: true, roles: [], dev_role: disenador });
      expect(navKeysFor(dev)).toEqual(['semana', 'disenos']);
    });
    it('la dirección /inicio sigue siendo suya: la pantalla le lleva a la buena', () => {
      expect(canEnterRoute('/inicio', accessWith(disenador))).toBe(true);
    });
  });
  it('un agente solo ve el campograma y el Mercado', () => {
    expect(navKeysFor(accessWith(role('agentes')))).toEqual(['campo', 'lista', 'mercado']);
  });
  it('con los dos, el campograma va al final', () => {
    expect(navKeysFor(accessWith(role('creativo'), role('agentes')))).toEqual([
      'inicio',
      'semana',
      'disenos',
      'campo',
      'lista',
      'mercado',
    ]);
  });
  it('sin roles (o con la sesión aún cargando) se ve lo de creativo, como hasta ahora', () => {
    expect(showsCreative(accessWith())).toBe(true);
    expect(navKeysFor(accessWith())).toEqual(['inicio', 'semana', 'disenos']);
  });
  it('la cuenta de desarrollador ve las siete entradas y entra en todo', () => {
    const dev = deriveAccess({ kind: 'AGENCIA', is_dev: true, roles: [role('creativo')] });
    expect(navKeysFor(dev)).toEqual(['inicio', 'semana', 'disenos', 'revision', 'campo', 'lista', 'mercado']);
    expect(canEnterRoute('/campograma', dev)).toBe(true);
  });
});

describe('Revisión, mientras no se enseña al equipo', () => {
  const creativo = { kind: 'AGENCIA' as const, roles: [role('creativo')] };
  const dev = { kind: 'AGENCIA' as const, is_dev: true, roles: [] };

  it('escondida: ni sale en el menú ni se entra por la dirección', () => {
    const a = deriveAccess(creativo, false);
    expect(navKeysFor(a)).not.toContain('revision');
    expect(canEnterRoute('/revision', a)).toBe(false);
    expect(canEnterRoute('/disenos', a)).toBe(true);
  });
  it('la cuenta de desarrollador la sigue viendo', () => {
    const a = deriveAccess(dev, false);
    expect(navKeysFor(a)).toContain('revision');
    expect(canEnterRoute('/revision', a)).toBe(true);
  });
  it('probando un rol ve lo mismo que el equipo', () => {
    const a = deriveAccess({ ...dev, dev_role: role('creativo') }, false);
    expect(navKeysFor(a)).not.toContain('revision');
    expect(canEnterRoute('/revision', a)).toBe(false);
  });
  it('abierta, la ve todo creativo y nadie más', () => {
    expect(navKeysFor(deriveAccess(creativo, true))).toEqual(['inicio', 'semana', 'disenos', 'revision']);
    expect(canEnterRoute('/revision', deriveAccess(creativo, true))).toBe(true);
    const agente = deriveAccess({ kind: 'AGENCIA', roles: [role('agentes')] }, true);
    expect(navKeysFor(agente)).not.toContain('revision');
    expect(canEnterRoute('/revision', agente)).toBe(false);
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
    expect(activeNavHref(['/semana'], '/semana/abc')).toBe('/semana');
  });
  it('sin coincidencia, nada', () => {
    expect(activeNavHref(hrefs, '/ajustes')).toBeUndefined();
  });
});

describe('createActionFor', () => {
  const responsable = accessWith({ ...role('agentes'), permissions: ['editar_campograma', 'editar_mercado'] });
  it('en todas las pestañas de Agentes, y solo a quien edita algo', () => {
    for (const p of ['/campograma', '/campograma/lista', '/mercado']) {
      expect(createActionFor(p, responsable)).toBe('agentes');
      expect(createActionFor(p, accessWith(role('agentes')))).toBeNull();
    }
  });
  it('se añade lo que deje cada permiso', () => {
    const ids = (permissions: string[]) =>
      agentCreateOptions({ can: (p) => permissions.includes(p) }).map((o) => o.id);
    expect(ids(['editar_campograma', 'editar_mercado'])).toEqual(['ph', 'outside', 'club']);
    expect(ids(['editar_campograma'])).toEqual(['ph']);
    expect(ids(['editar_mercado'])).toEqual(['outside', 'club']);
    expect(ids([])).toEqual([]);
  });
  it('a quien es solo de Agentes no le sale fuera de ellas', () => {
    expect(createActionFor('/ajustes', responsable)).toBeNull();
    expect(createActionFor('/mercadillo', responsable)).toBeNull();
  });
  it('a creativo le sale en todas sus pantallas', () => {
    for (const p of ['/inicio', '/semana', '/disenos', '/ajustes']) {
      expect(createActionFor(p, accessWith(role('creativo')))).toBe('design');
    }
  });
  it('en la vista Agentes de la cuenta de desarrollador, solo en sus pestañas', () => {
    const dev = deriveAccess({ kind: 'AGENCIA', is_dev: true, roles: [] });
    expect(createActionFor('/mercado', dev, 'agentes')).toBe('agentes');
    expect(createActionFor('/campograma', dev, 'agentes')).toBe('agentes');
    expect(createActionFor('/ajustes', dev, 'agentes')).toBeNull();
    expect(createActionFor('/inicio', dev, 'creativo')).toBe('design');
  });
});

describe('la vista de la cuenta de desarrollador', () => {
  const dev = { kind: 'AGENCIA' as const, is_dev: true, roles: [] };
  const devAccess = deriveAccess(dev);

  it('en Creativo ve solo lo de creativo, y en Agentes el campograma y el Mercado', () => {
    expect(navKeysFor(devAccess, 'creativo')).toEqual(['inicio', 'semana', 'disenos', 'revision']);
    expect(navKeysFor(devAccess, 'agentes')).toEqual(['campo', 'lista', 'mercado']);
  });
  it('sin vista, todo como antes', () => {
    expect(navKeysFor(devAccess)).toEqual(['inicio', 'semana', 'disenos', 'revision', 'campo', 'lista', 'mercado']);
  });
  it('la vista vale con acceso total y con roles en dos departamentos; no probando un rol', () => {
    expect(devViewFor(dev, 'agentes')).toBe('agentes');
    expect(devViewFor({ ...dev, dev_role: role('creativo') }, 'agentes')).toBeNull();
    expect(devViewFor({ kind: 'AGENCIA', roles: [] }, 'agentes')).toBeNull();
    expect(devViewFor(null, 'agentes')).toBeNull();
  });
  // Mario, 2026-12-18: Diego es Gestor en Marketing y Agente, y elige qué ve.
  it('quien está en dos departamentos elige; quien está en uno, no', () => {
    const both = { kind: 'AGENCIA' as const, roles: [role('creativo'), role('agentes')] };
    expect(devViewFor(both, 'agentes')).toBe('agentes');
    expect(devViewFor(both, 'creativo')).toBe('creativo');
    expect(devViewFor({ kind: 'AGENCIA', roles: [role('creativo')] }, 'agentes')).toBeNull();
    expect(devViewFor({ kind: 'AGENCIA', roles: [role('agentes')] }, 'creativo')).toBeNull();
    // Dos roles del mismo departamento no son dos departamentos.
    expect(devViewFor({ kind: 'AGENCIA', roles: [role('creativo'), role('creativo')] }, 'agentes')).toBeNull();
    expect(homeForProfile(both, 'agentes')).toBe('/campograma');
    expect(homeForProfile(both, 'creativo')).toBe('/inicio');
    // La vista no da permisos: lo que ve en cada lado sale de sus roles.
    const access = deriveAccess(both);
    expect(navKeysFor(access, 'creativo')).not.toContain('campo');
    expect(navKeysFor(access, 'agentes')).toEqual(['campo', 'lista', 'mercado']);
    expect(createActionFor('/campograma', access, 'agentes')).toBeNull();
    expect(createActionFor('/semana', access, 'agentes')).toBeNull();
  });
  it('lo guardado se lee con cuidado: si no es una vista, Creativo', () => {
    expect(parseDevView('agentes')).toBe('agentes');
    expect(parseDevView('creativo')).toBe('creativo');
    expect(parseDevView('otra cosa')).toBe('creativo');
    expect(parseDevView(undefined)).toBe('creativo');
  });
  it('entra en la pantalla de su vista', () => {
    expect(homeForProfile(dev, 'agentes')).toBe('/campograma');
    expect(homeForProfile(dev, 'creativo')).toBe('/inicio');
    expect(homeForProfile({ kind: 'AGENCIA', roles: [role('creativo')] }, 'agentes')).toBe('/inicio');
  });
});

// F1.1 de la auditoría del 2026-12-02: el `?open=` de los avisos se quedaba en la
// dirección y la ficha se volvía a abrir al recargar.
describe('searchWithout', () => {
  it('quita la clave y deja el resto', () => {
    expect(searchWithout('open=abc&q=copa', 'open')).toBe('?q=copa');
    expect(searchWithout('?q=copa&open=abc', 'open')).toBe('?q=copa');
  });

  it('sin nada más, se queda vacía', () => {
    expect(searchWithout('open=abc', 'open')).toBe('');
    expect(searchWithout('', 'open')).toBe('');
  });

  it('si la clave no está, no cambia nada', () => {
    expect(searchWithout('q=copa', 'open')).toBe('?q=copa');
  });
});

// F2.9 y F2.16 de la auditoría del 2026-12-02: la barra se pintaba abierta y se plegaba
// después. Ahora el servidor lee lo guardado antes de pintar.
describe('parseSidebarExpanded', () => {
  it('sin nada guardado, la barra va abierta', () => {
    expect(parseSidebarExpanded(undefined)).toBe(true);
  });
  it('lo guardado manda: 1 abierta, 0 plegada', () => {
    expect(parseSidebarExpanded('1')).toBe(true);
    expect(parseSidebarExpanded('0')).toBe(false);
  });
});

describe('sidebarShortcut', () => {
  it('en un Mac, ⌘B', () => {
    expect(sidebarShortcut('Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15')).toBe('⌘B');
  });
  it('en Windows y en Linux, Ctrl+B', () => {
    expect(sidebarShortcut('Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36')).toBe('Ctrl+B');
    expect(sidebarShortcut('Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36')).toBe('Ctrl+B');
  });
});
