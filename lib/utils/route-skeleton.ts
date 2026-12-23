import { homeFor, type Access, type ViewMode } from './access';
import { canEnterRoute } from './navigation';

/** Las pantallas del panel que tienen esqueleto propio. */
export type RouteSkeletonKey =
  | 'inicio'
  | 'mi-semana'
  | 'semana'
  | 'semana-persona'
  | 'disenos'
  | 'revision'
  | 'campograma'
  | 'mercado'
  | 'ajustes'
  | 'ayuda';

/**
 * Qué esqueleto pinta el servidor en una dirección, o null si ninguno.
 *
 * Sigue las mismas reglas que la puerta de departamento y que cada pantalla: a quien
 * van a mandar a otro sitio no se le enseña ni la forma de una que no es suya. Ante
 * la duda, null, que es el hueco vacío de siempre.
 *
 * Inicio es la excepción, porque ahí abre la app instalada para todo el mundo: a quien no
 * es suyo (Agentes) se le enseña la forma de su casa, que es adonde va.
 */
export function routeSkeletonFor(
  pathname: string,
  access: Pick<Access, 'can' | 'inDepartment' | 'departments' | 'review'>,
  viewMode: ViewMode
): RouteSkeletonKey | null {
  if (!canEnterRoute(pathname, access)) {
    const home = homeFor(viewMode);
    return pathname === '/inicio' && home !== pathname ? routeSkeletonFor(home, access, viewMode) : null;
  }
  // Un segmento detrás de /semana es la persona, y detrás de /campograma/j, el jugador.
  if (/^\/semana\/[^/]+$/.test(pathname)) return viewMode === 'manager' ? 'semana-persona' : null;
  if (/^\/campograma\/j\/[^/]+$/.test(pathname)) return 'campograma';

  switch (pathname) {
    case '/inicio':
      // Quien recibe diseños no se queda en Inicio: la pantalla lo lleva a su Semana.
      return viewMode === 'designer' ? 'mi-semana' : 'inicio';
    case '/mi-semana':
      return viewMode === 'manager' ? null : 'mi-semana';
    case '/semana':
      return viewMode === 'manager' ? 'semana' : null;
    case '/campograma':
    case '/campograma/lista':
      return 'campograma';
    case '/disenos':
      return 'disenos';
    case '/revision':
      return 'revision';
    case '/mercado':
      return 'mercado';
    case '/ajustes':
      return 'ajustes';
    case '/ayuda':
      return 'ayuda';
    default:
      return null;
  }
}
