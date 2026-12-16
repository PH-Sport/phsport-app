import { differenceInCalendarDays, format } from 'date-fns';
import { es } from 'date-fns/locale';

/**
 * La fecha de entrega como se lee de un vistazo: «Hoy, 18:00», «Mañana, 18:00» o
 * «Ayer, 18:00» cuando está cerca, y si no «vie 5 dic, 18:00» (con el año solo si
 * no es el de ahora). Así, sola, la enseñan las filas de las listas; detrás de
 * otra palabra, `formatDeadlineInPhrase`.
 */
export function formatDeadline(deadline: Date, now: Date = new Date()): string {
  const days = differenceInCalendarDays(deadline, now);
  const time = format(deadline, 'HH:mm');
  if (days === 0) return `Hoy, ${time}`;
  if (days === 1) return `Mañana, ${time}`;
  if (days === -1) return `Ayer, ${time}`;
  const sameYear = deadline.getFullYear() === now.getFullYear();
  return format(deadline, sameYear ? 'EEE d MMM, HH:mm' : 'EEE d MMM yyyy, HH:mm', { locale: es });
}

/**
 * La misma fecha para ir detrás de otra palabra, como en la ficha: «Entrega
 * mañana, 18:00» o «Atrasado · ayer, 21:00». «Hoy», «mañana» y «ayer» van en
 * minúscula; lo demás ya lo está («vie 5 dic»). F1.11 de la auditoría del 2026-12-02.
 */
export function formatDeadlineInPhrase(deadline: Date, now: Date = new Date()): string {
  const text = formatDeadline(deadline, now);
  return Math.abs(differenceInCalendarDays(deadline, now)) <= 1 ? text.charAt(0).toLowerCase() + text.slice(1) : text;
}

const QUARTERS = [0, 15, 30, 45];

/**
 * Los minutos que se ofrecen en la hora de entrega: los cuartos y, si la que hay cae en
 * otro (las 18:10 de un diseño viejo), también el suyo. Sin él, el campo enseñaba «00» y
 * cambiar solo el día la redondeaba sin avisar (V2).
 */
export function minuteOptions(selected: number): number[] {
  return QUARTERS.includes(selected) ? QUARTERS : [...QUARTERS, selected].sort((a, b) => a - b);
}

export type UrgencyLevel = 'overdue' | 'h24' | 'h48' | null;

/**
 * Cuánta prisa corre un diseño: atrasado, menos de 24 h, menos de 48 h o ninguna.
 * Un diseño entregado nunca la tiene. Es la regla del punto de color de las filas,
 * la ficha y los dos Inicios, y la de los avisos del Inicio de quien reparte, así
 * que vive aquí y no en el punto (estaba en `urgency-dot.tsx`, sin prueba y atada
 * a la hora del sistema; punto 4 de «Lo común» en la auditoría del 2026-12-02).
 */
export function getUrgency(deadlineAt: string, delivered: boolean, now: Date = new Date()): UrgencyLevel {
  if (delivered) return null;
  const hoursLeft = (new Date(deadlineAt).getTime() - now.getTime()) / 3_600_000;
  if (hoursLeft < 0) return 'overdue';
  if (hoursLeft < 24) return 'h24';
  if (hoursLeft < 48) return 'h48';
  return null;
}
