/**
 * Lógica compartida de las listas de diseños (Diseños, Semana, la página de cada
 * diseñador y Mi semana), desde la fase D del plan de Mochi (2026-12-01): todas
 * enseñan la misma fila, los pendientes primero y los entregados plegados al pie.
 */

interface Listable {
  status: 'BACKLOG' | 'DELIVERED';
  deadline_at: string;
}

const byDeadline = (a: Listable, b: Listable) =>
  new Date(a.deadline_at).getTime() - new Date(b.deadline_at).getTime();

/**
 * Separa lo que queda por hacer de lo entregado, cada parte por fecha de entrega
 * (lo que vence antes, arriba). Las listas pintan los pendientes y pliegan los
 * entregados en una línea al pie.
 */
export function splitByDelivery<T extends Listable>(designs: readonly T[]): { pending: T[]; delivered: T[] } {
  const pending: T[] = [];
  const delivered: T[] = [];
  for (const d of designs) (d.status === 'DELIVERED' ? delivered : pending).push(d);
  return { pending: pending.sort(byDeadline), delivered: delivered.sort(byDeadline) };
}

/**
 * Lo mínimo para buscar. Con una letra también se busca: el tope de abajo evita
 * traerse media base, y así escribir una sola letra nunca deja la lista sin filtrar.
 */
export const MIN_SEARCH_LENGTH = 1;

/** Cuántos resultados devuelve, como mucho, una búsqueda en todas las fechas. */
export const SEARCH_LIMIT = 60;

/**
 * El texto del buscador, listo para el filtro de la base, que lo recibe entre
 * comillas dobles. Quita solo lo que cerraría esas comillas (`"` y `\`) y los
 * comodines (`%`, `_`, `*`), y junta los espacios. Apóstrofos, comas y paréntesis
 * se quedan: entre comillas no son sintaxis, y hay apellidos con apóstrofo («D'…»).
 * Devuelve null si no queda nada que buscar.
 */
export function designSearchTerm(raw: string): string | null {
  const term = raw
    .replace(/["\\%_*]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
  return term.length >= MIN_SEARCH_LENGTH ? term : null;
}
