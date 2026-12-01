import { differenceInCalendarDays, format } from 'date-fns';
import { es } from 'date-fns/locale';

/**
 * La fecha de entrega como se lee de un vistazo: «Hoy, 18:00», «Mañana, 18:00» o
 * «Ayer, 18:00» cuando está cerca, y si no «vie 5 dic, 18:00» (con el año solo si
 * no es el de ahora). Lo usa la ficha del diseño, en la línea de estado.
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
