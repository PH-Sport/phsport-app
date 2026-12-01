/**
 * Cuándo un diseñador va sobrecargado. Una sola regla para toda la app: la carga
 * (la suma de pesos de lo que tiene pendiente esa semana) frente a su capacidad
 * semanal. Hasta el 2026-12-01, Inicio usaba otra («más de 5 activos») y la misma
 * persona salía sobrecargada en Inicio y no en Semana.
 */

/** La capacidad que se supone si el perfil no tiene una apuntada. */
export const DEFAULT_WEEKLY_CAPACITY = 10;

/** La carga como porcentaje de la capacidad, redondeado. Sin capacidad, 0. */
export function loadPercent(weight: number, capacity: number): number {
  return capacity > 0 ? Math.round((weight / capacity) * 100) : 0;
}

/** Sobrecargado: la carga pasa de su capacidad. Llegar justo al 100 % no lo es. */
export function isOverloaded(weight: number, capacity: number): boolean {
  return loadPercent(weight, capacity) > 100;
}
