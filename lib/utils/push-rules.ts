import type { Access } from './access';
import type { InstallMode } from './install-mode';
import type {
  NotificationChannelPrefs,
  NotificationEvent,
  NotificationPreferences,
} from './notification-preferences';

/**
 * Las reglas de los avisos al móvil, sin tocar navegador ni base (decididas con
 * Mario el 2026-12-15; fase 2 de docs/plan-salida-a-produccion.md):
 *
 * - Quién recibe qué sale de los permisos, nunca del nombre del rol.
 * - Con un móvil que funcione, el correo sobra. Sin él, el correo vuelve solo.
 * - La base repite la regla del móvil que funciona en `notify_user_email` y en
 *   `confirm_push_receipt` (migración 061): si cambian los días, cambian allí también.
 */

/** Un aparato que lleva más que esto sin abrir la app no cuenta: el móvil viejo en un cajón. */
export const LIVE_DEVICE_DAYS = 30;
export const INVITE_SNOOZE_DAYS = 7;
export const INVITE_MAX_SNOOZES = 3;
const DAY_MS = 86_400_000;

const EVENTS: readonly NotificationEvent[] = ['assignment', 'review', 'upcomingDeadlines'];

/**
 * Qué avisos le pueden llegar a esta cuenta. Un rol mixto recibe lo de los dos lados.
 * Los de revisión, solo a quien ve Revisión.
 */
export function noticesFor(access: Pick<Access, 'can' | 'review'>): NotificationEvent[] {
  const designer = access.can('recibir_asignaciones');
  const review = access.review && (designer || access.can('aprobar_disenos'));
  return EVENTS.filter((e) => (e === 'review' ? review : designer));
}

/** Los de revisión no salen por correo (la base se los salta): no se le puede prometer a quien solo recibe esos. */
export function hasEmail(notices: readonly NotificationEvent[]): boolean {
  return notices.some((e) => e !== 'review');
}

export function isLiveDevice(lastSeenAt: string, now: number): boolean {
  return now - Date.parse(lastSeenAt) <= LIVE_DEVICE_DAYS * DAY_MS;
}

/**
 * Cómo está este aparato al abrir la app:
 * - `active`: funciona. `off`: nunca se activó, o se apagó a propósito.
 * - `renew`: estaba activado y algo se rompió; se arregla solo.
 * - `ask`: igual, pero el permiso se ha reiniciado y pedirlo exige un toque.
 * - `release`: los avisos son de otra persona que usó este aparato; se sueltan.
 * - `blocked`: quitó el permiso en los ajustes del teléfono.
 */
export type DeviceCheck = 'active' | 'off' | 'renew' | 'ask' | 'release' | 'blocked';
/** Además, lo que ve la pantalla: `checking` mientras mira, `error` si no ha podido. */
export type DeviceState = DeviceCheck | 'checking' | 'error';

export function deviceCheck({
  permission,
  subscribed,
  keyMatches,
  registeredToMe,
  wantedByMe,
}: {
  permission: NotificationPermission;
  subscribed: boolean;
  keyMatches: boolean;
  registeredToMe: boolean;
  /** Esta persona los activó aquí y no los ha apagado (marca guardada en el aparato). */
  wantedByMe: boolean;
}): DeviceCheck {
  if (permission === 'denied') return 'blocked';
  if (permission === 'default') return wantedByMe ? 'ask' : 'off';
  if (subscribed && registeredToMe) return keyMatches ? 'active' : 'renew';
  if (wantedByMe) return 'renew';
  return subscribed ? 'release' : 'off';
}

const all = (value: boolean): NotificationChannelPrefs => ({
  assignment: value,
  review: value,
  upcomingDeadlines: value,
});

/**
 * El primer móvil enciende todos sus avisos y deja el correo solo de respaldo. Los
 * siguientes no tocan nada, ni tampoco volver a activar uno que se había parado.
 */
export function afterActivation(
  prefs: NotificationPreferences,
  { hadLiveDevice, restarting }: { hadLiveDevice: boolean; restarting: boolean }
): NotificationPreferences {
  if (hadLiveDevice || restarting) return prefs;
  return { ...prefs, email: all(false), push: all(true), emailBackup: true };
}

/** Al apagar el último, el correo recoge lo que se recibía en el móvil. */
export function afterLastDeviceOff(prefs: NotificationPreferences): NotificationPreferences {
  return {
    ...prefs,
    email: {
      assignment: prefs.email.assignment || prefs.push.assignment,
      review: prefs.email.review || prefs.push.review,
      upcomingDeadlines: prefs.email.upcomingDeadlines || prefs.push.upcomingDeadlines,
    },
    emailBackup: false,
  };
}

/**
 * Lo que enseña el interruptor del correo. Con el correo de respaldo y sin un móvil que
 * funcione, lo que iba al móvil sale por correo, y la pantalla dice la verdad.
 */
export function emailShown(
  prefs: NotificationPreferences,
  event: NotificationEvent,
  { hasLiveDevice }: { hasLiveDevice: boolean }
): boolean {
  return prefs.email[event] || (prefs.emailBackup && !hasLiveDevice && prefs.push[event]);
}

export function toggleEmail(
  prefs: NotificationPreferences,
  event: NotificationEvent,
  { hasLiveDevice }: { hasLiveDevice: boolean }
): NotificationPreferences {
  const next = !emailShown(prefs, event, { hasLiveDevice });
  return {
    ...prefs,
    email: { ...prefs.email, [event]: next },
    // De respaldo y sin móvil, «no quiero este correo» es «no quiero este aviso»: si se
    // quedara encendido en el móvil, el correo seguiría saliendo.
    push: prefs.emailBackup && !hasLiveDevice ? { ...prefs.push, [event]: next } : prefs.push,
  };
}

export interface InviteSnooze {
  times: number;
  /** Cuándo se pulsó «Ahora no» por última vez, en milisegundos. */
  at: number;
}

export function snoozeInvite(previous: InviteSnooze | null, now: number): InviteSnooze {
  return { times: (previous?.times ?? 0) + 1, at: now };
}

/**
 * Qué ventana sale en la pantalla de entrada, o ninguna:
 * `activate` (un toque), `install` (iPhone sin instalar), `phone` (en el ordenador,
 * llevarla al móvil), `restart` (funcionaban y se pararon), `blocked` (permiso quitado).
 *
 * Es la misma para todos, reciba avisos hoy su rol o no (Mario, 2026-12-16): vienen
 * roles y avisos nuevos, y así quien ya lo tenga activado los recibe sin hacer nada.
 *
 * En el móvil manda este aparato y en el ordenador la cuenta: quien estrena teléfono
 * tiene que verla aunque el viejo siga contando.
 */
export type InviteKind = 'activate' | 'install' | 'phone' | 'restart' | 'blocked';

export function inviteKind({
  atHome,
  phone,
  install,
  device,
  hasLiveDevice,
  snooze,
  now,
}: {
  atHome: boolean;
  phone: boolean;
  install: InstallMode;
  device: DeviceState;
  hasLiveDevice: boolean;
  snooze: InviteSnooze | null;
  now: number;
}): InviteKind | null {
  if (!atHome || device === 'checking' || device === 'error') return null;
  const rested = !snooze || now - snooze.at > INVITE_SNOOZE_DAYS * DAY_MS;
  // Los que se pararon no cuentan los «Ahora no» de antes: no es insistir, es un fallo.
  if (phone && device === 'ask') return rested ? 'restart' : null;
  if (!rested || (snooze && snooze.times >= INVITE_MAX_SNOOZES)) return null;
  if (!phone) return hasLiveDevice ? null : 'phone';
  if (install === 'ios') return 'install';
  if (device === 'blocked') return 'blocked';
  return device === 'off' ? 'activate' : null;
}
