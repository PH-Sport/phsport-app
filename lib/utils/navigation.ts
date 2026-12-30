/**
 * Qué pantallas son de qué departamento, y qué entradas de navegación ve cada
 * cuenta. Lógica pura: la usan la barra lateral, la tab bar y la puerta de
 * `app/(dashboard)/layout.tsx`.
 *
 * Hasta la fase 1 del campograma toda cuenta de la agencia era de creativo y
 * nada de esto hacía falta (spec 2026-10-11, «Lo que hay que cambiar»).
 */

import type { Access, Department, ProfileWithRoles } from './access';

const ROUTE_DEPARTMENTS: ReadonlyArray<readonly [string, Department]> = [
  ['/inicio', 'creativo'],
  ['/mi-semana', 'creativo'],
  ['/semana', 'creativo'],
  ['/disenos', 'creativo'],
  ['/revision', 'creativo'],
  ['/campograma', 'agentes'],
  ['/mercado', 'agentes'],
];

/** El departamento dueño de una ruta, o null si es de todos (ajustes, ayuda). */
export function routeDepartment(pathname: string): Department | null {
  const hit = ROUTE_DEPARTMENTS.find(([p]) => pathname === p || pathname.startsWith(p + '/'));
  return hit ? hit[1] : null;
}

type DepartmentAccess = Pick<Access, 'inDepartment' | 'departments'>;
type RouteAccess = DepartmentAccess & Pick<Access, 'review'>;
/** Lo que hace falta para el menú: además de lo de las rutas, si recibe diseños. */
export type NavAccess = RouteAccess & Pick<Access, 'can'>;

/**
 * Sin ningún departamento —alta a medias, o la sesión aún resolviendo— se
 * comporta como antes: ve lo de creativo y la base no le da datos. Sin esto,
 * una cuenta sin roles quedaba en blanco o rebotando hacia /inicio.
 */
export function showsCreative(access: DepartmentAccess): boolean {
  return access.departments.size === 0 || access.inDepartment('creativo');
}

export function canEnterRoute(pathname: string, access: RouteAccess): boolean {
  const department = routeDepartment(pathname);
  if (!department) return true;
  if (!access.review && (pathname === '/revision' || pathname.startsWith('/revision/'))) return false;
  if (department === 'creativo') return showsCreative(access);
  return access.inDepartment(department);
}

/**
 * El enlace propio de un jugador de la cartera (P4.7 de la auditoría de cierre,
 * 2026-12-04). Lleva su identificador y no su nombre: el enlace se reenvía por
 * WhatsApp o por correo y no debe decir de quién es, que en la cartera hay menores.
 */
export function playerLinkPath(playerId: string): string {
  return `/campograma/j/${encodeURIComponent(playerId)}`;
}

/**
 * Si la ruta es el enlace de un jugador. A quien no es de Agentes, la puerta del
 * panel no lo manda a su casa sin más: le dice que no tiene acceso a esa ficha.
 */
export function isPlayerLink(pathname: string): boolean {
  return /^\/campograma\/j\/[^/]+\/?$/.test(pathname);
}

/**
 * Campo y Lista son dos entradas, como Semana y Diseños en creativo (Mario,
 * 2026-11-10): son dos maneras de ver la cartera, y así la pantalla no lleva su
 * propio selector.
 */
export type NavKey = 'inicio' | 'semana' | 'disenos' | 'revision' | 'campo' | 'lista' | 'mercado';

const KEY_DEPARTMENT: Record<NavKey, Department> = {
  inicio: 'creativo',
  semana: 'creativo',
  disenos: 'creativo',
  revision: 'creativo',
  campo: 'agentes',
  lista: 'agentes',
  mercado: 'agentes',
};

/**
 * Con `view` (la vista de la cuenta de desarrollador), solo las de ese departamento.
 *
 * Quien recibe diseños no tiene Inicio: lo que le enseñaba está en su Semana (P1.4 de la
 * auditoría de cierre), que es también su pantalla de entrada (`homeFor`). Es la misma
 * regla que decide la cara de diseñador en `viewModeFor`.
 */
export function navKeysFor(access: NavAccess, view?: Department | null): NavKey[] {
  const keys: NavKey[] = [];
  if (showsCreative(access)) {
    if (!access.can('recibir_asignaciones')) keys.push('inicio');
    keys.push('semana', 'disenos');
    if (access.review) keys.push('revision');
  }
  if (access.inDepartment('agentes')) keys.push('campo', 'lista', 'mercado');
  return view ? keys.filter((k) => KEY_DEPARTMENT[k] === view) : keys;
}

/**
 * La vista de la cuenta de desarrollador (Mario, 2026-11-16): con acceso total lo
 * ve todo, pero trabaja en un departamento cada vez, y ver las cinco entradas
 * juntas era incómodo. Se guarda en una cookie por aparato, porque el servidor
 * también la necesita para saber a qué pantalla mandarte al entrar.
 */
export const DEV_VIEW_COOKIE = 'phsport-vista';

/** Lo guardado se lee con cuidado: si no es una vista, Creativo. */
export function parseDevView(raw: string | null | undefined): Department {
  return raw === 'agentes' ? 'agentes' : 'creativo';
}

/**
 * Barra lateral del ordenador abierta o plegada: la escribe el navegador al
 * plegarla y la lee el servidor, para pintarla ya como estaba (F2.9).
 */
export const SIDEBAR_COOKIE = 'phsp-sb';

/** Sin nada guardado, abierta; con algo, solo «1» es abierta. */
export function parseSidebarExpanded(raw: string | null | undefined): boolean {
  return raw == null ? true : raw === '1';
}

/** El atajo que la pliega, con la tecla del teclado que se tiene delante. */
export function sidebarShortcut(userAgent: string): string {
  return /Mac/.test(userAgent) ? '⌘B' : 'Ctrl+B';
}

/**
 * La vista que cuenta para este perfil, o null si no le toca. La tienen la cuenta de
 * desarrollador con acceso total y quien tiene rol en dos departamentos (Mario,
 * 2026-12-18: Diego es Gestor en Marketing y Agente): la barra enseña uno cada vez.
 * Probando un rol manda el rol, y quien está en un solo departamento ve lo suyo como
 * siempre. La vista no da ni quita permisos: eso lo deciden los roles en la base.
 */
export function devViewFor(
  profile: Pick<ProfileWithRoles, 'kind' | 'is_dev' | 'dev_role' | 'roles'> | null | undefined,
  stored: Department
): Department | null {
  return usesDepartmentView(profile) ? stored : null;
}

/** Si la cuenta elige departamento: la de desarrollador con acceso total, o roles en dos. */
export function usesDepartmentView(
  profile: Pick<ProfileWithRoles, 'kind' | 'is_dev' | 'dev_role' | 'roles'> | null | undefined
): boolean {
  if (!profile || profile.kind !== 'AGENCIA') return false;
  if (profile.is_dev) return !profile.dev_role;
  return new Set(profile.roles.map((r) => r.department)).size > 1;
}

/**
 * La entrada que se enciende: la de la ruta más larga que encaje. Por prefijo a
 * secas, en /campograma/lista se encenderían Campo y Lista a la vez.
 */
export function activeNavHref(hrefs: readonly string[], pathname: string): string | undefined {
  return hrefs
    .filter((href) => pathname === href || pathname.startsWith(href + '/'))
    .sort((a, b) => b.length - a.length)[0];
}

/** Lo que crea el «+» de la barra del móvil. */
export type CreateAction = 'agentes' | 'design';

/** La clave de la dirección con la que una pantalla abre su alta al llegar: `?nuevo=club`. */
export const NEW_PARAM = 'nuevo';

export interface AgentCreateOption {
  id: 'ph' | 'outside' | 'club';
  label: string;
  /** Dónde se da de alta: los de PH, en la cartera; el resto, en el Mercado. */
  href: string;
}

/**
 * Lo que se puede añadir en Agentes, lo mismo en todas sus pestañas (Mario, 2026-12-18: un
 * solo botón). La cartera y el Mercado tienen permisos distintos: sale lo que deje cada uno.
 */
export function agentCreateOptions(access: Pick<NavAccess, 'can'>): AgentCreateOption[] {
  return [
    ...(access.can('editar_campograma')
      ? [{ id: 'ph' as const, label: 'Jugador de PH', href: `/campograma?${NEW_PARAM}=jugador` }]
      : []),
    ...(access.can('editar_mercado')
      ? [
          { id: 'outside' as const, label: 'Jugador de fuera', href: `/mercado?vista=jugadores&${NEW_PARAM}=jugador` },
          { id: 'club' as const, label: 'Club', href: `/mercado?${NEW_PARAM}=club` },
        ]
      : []),
  ];
}

const within = (pathname: string, section: string) => pathname === section || pathname.startsWith(section + '/');

/**
 * Qué crea el «+» en cada pantalla, o null si ahí no hay. En las de Agentes, lo que deje el
 * permiso de quien mira (`agentCreateOptions`). Crear diseños es de creativo, desde cualquier
 * otra pantalla: a un agente se le abriría un diálogo que la base no le deja usar. En la
 * vista Agentes de la cuenta de desarrollador no pinta nada: no tiene diseños delante.
 */
export function createActionFor(pathname: string, access: NavAccess, view?: Department | null): CreateAction | null {
  if (within(pathname, '/campograma') || within(pathname, '/mercado')) {
    return agentCreateOptions(access).length > 0 ? 'agentes' : null;
  }
  return showsCreative(access) && view !== 'agentes' ? 'design' : null;
}

/**
 * La parte `?…` de una dirección sin una de sus claves, lista para pegar detrás de
 * la ruta: `?q=copa`, o vacía si no queda nada. La usa la ficha para quitar el
 * `?open=` de los avisos al cerrarse (F1.1 de la auditoría del 2026-12-02).
 */
export function searchWithout(search: string, key: string): string {
  const params = new URLSearchParams(search);
  params.delete(key);
  const rest = params.toString();
  return rest ? `?${rest}` : '';
}
