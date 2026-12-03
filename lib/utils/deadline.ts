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
