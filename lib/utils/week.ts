import { format, isValid, startOfWeek } from 'date-fns';

/**
 * La semana del equipo se corta con la hora de España, la de quien diseña y
 * reparte. El servidor de Vercel va en hora universal: si se cortara con la suya,
 * la semana empezaría el lunes a la 01:00 o a las 02:00 de España y un diseño del
 * lunes a las 00:30 saldría en la semana anterior (F2.5 de la auditoría del
 * 2026-12-02).
 */
export const TEAM_TIME_ZONE = 'Europe/Madrid';

const YMD = /^(\d{4})-(\d{2})-(\d{2})$/;

/** Cuánto va la hora de `timeZone` por delante de la universal en ese instante, en ms. */
function zoneOffsetMs(instant: number, timeZone: string): number {
  const parts = new Intl.DateTimeFormat('en-US', {
    timeZone,
    hourCycle: 'h23',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
  }).formatToParts(new Date(instant));
  const get = (type: string) => Number(parts.find((p) => p.type === type)?.value);
  const wall = Date.UTC(get('year'), get('month') - 1, get('day'), get('hour'), get('minute'), get('second'));
  return wall - Math.floor(instant / 1000) * 1000;
}

/** El instante en que el reloj de `timeZone` marca esa fecha y hora. */
function zonedWallTimeToDate(
  ymd: string,
  [hours, minutes, seconds, ms]: [number, number, number, number],
  timeZone: string
): Date {
  const match = YMD.exec(ymd);
  if (!match) throw new Error(`Invalid date (expected YYYY-MM-DD): ${ymd}`);
  const wall = Date.UTC(Number(match[1]), Number(match[2]) - 1, Number(match[3]), hours, minutes, seconds, ms);
  // Primera aproximación con el desfase de ese momento y una segunda pasada por si
  // entre medias cambia la hora (el último domingo de marzo y de octubre).
  let instant = wall - zoneOffsetMs(wall, timeZone);
  instant = wall - zoneOffsetMs(instant, timeZone);
  return new Date(instant);
}

/** Las 00:00 de ese día en España. */
export function startOfDayInTeamZone(ymd: string): Date {
  return zonedWallTimeToDate(ymd, [0, 0, 0, 0], TEAM_TIME_ZONE);
}

/** El último milisegundo de ese día en España. */
export function endOfDayInTeamZone(ymd: string): Date {
  return zonedWallTimeToDate(ymd, [23, 59, 59, 999], TEAM_TIME_ZONE);
}

/** El lunes de esa semana como va en la dirección: `?semana=2026-12-07`. */
export function weekParam(date: Date): string {
  return format(startOfWeek(date, { weekStartsOn: 1 }), 'yyyy-MM-dd');
}

/**
 * La semana que pide la dirección (cualquier día vale: se lleva a su lunes) o, si
 * no hay o no es una fecha, la de hoy. Así Semana y la página de cada diseñador se
 * pasan la semana que se está mirando (F2.6).
 */
export function parseWeekParam(value: string | null, now: Date = new Date()): Date {
  const match = value ? YMD.exec(value) : null;
  if (match) {
    const [y, m, d] = [Number(match[1]), Number(match[2]), Number(match[3])];
    const parsed = new Date(y, m - 1, d);
    // `new Date(2026, 12, 45)` no falla: se desborda a otra fecha. Se descarta.
    if (isValid(parsed) && parsed.getFullYear() === y && parsed.getMonth() === m - 1 && parsed.getDate() === d) {
      return startOfWeek(parsed, { weekStartsOn: 1 });
    }
  }
  return startOfWeek(now, { weekStartsOn: 1 });
}
