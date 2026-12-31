/**
 * Lógica compartida de las listas de diseños (Diseños, las dos Semanas y la página
 * de cada diseñador), desde la fase D del plan de Mochi (2026-12-01): todas
 * enseñan la misma fila, los pendientes primero y los entregados plegados al pie.
 */

import type { ReviewStatus } from './review';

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

/** El pie de una lista, con lo ya hecho: «1 en revisión · 2 entregados». */
export function deliveredLabel(delivered: ReadonlyArray<{ review_status?: ReviewStatus | null }>): string {
  const count = (status: ReviewStatus) => delivered.filter((d) => d.review_status === status).length;
  const returned = count('changes');
  const inReview = count('pending');
  const done = delivered.length - returned - inReview;
  return [
    returned > 0 && `${returned} con cambios`,
    inReview > 0 && `${inReview} en revisión`,
    done > 0 && `${done} entregado${done !== 1 ? 's' : ''}`,
  ]
    .filter(Boolean)
    .join(' · ');
}

/**
 * Lo mínimo para buscar. Con una letra también se busca: el tope de abajo evita
 * traerse media base, y así escribir una sola letra nunca deja la lista sin filtrar.
 */
export const MIN_SEARCH_LENGTH = 1;

/** Cuántos resultados devuelve, como mucho, una búsqueda en todas las fechas. */
export const SEARCH_LIMIT = 60;

/** Cuántos hay en la lista, en palabras. Una búsqueda que llega al tope no sabe cuántos más hay. */
export function designCountLabel(count: number, searching: boolean): string {
  if (!searching) return `${count} diseño${count !== 1 ? 's' : ''}`;
  return count >= SEARCH_LIMIT ? `Los ${SEARCH_LIMIT} más recientes` : `${count} resultado${count !== 1 ? 's' : ''}`;
}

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

/**
 * El nombre por el que se reconoce un diseño: el jugador y, si no tiene (una
 * pieza de club, un cartel), el título. Es lo que encabeza las filas y la ficha
 * desde las fases C y D; las preguntas y el feed de Revisión dicen lo mismo,
 * porque el título suele ser la competición y en una semana puede haber diecinueve
 * «COPA DEL REY» (F1.9 y F2.8 de la auditoría del 2026-12-02).
 */
export function getDesignName(d: { player?: string | null; title: string }): string {
  return d.player?.trim() || d.title;
}
