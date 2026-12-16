import { describe, it, expect } from 'vitest';
import type { Permission } from './access';
import { DEFAULT_NOTIFICATION_PREFERENCES, type NotificationPreferences } from './notification-preferences';
import {
  INVITE_MAX_SNOOZES,
  INVITE_SNOOZE_DAYS,
  LIVE_DEVICE_DAYS,
  afterActivation,
  afterLastDeviceOff,
  deviceCheck,
  emailShown,
  hasEmail,
  inviteKind,
  isLiveDevice,
  noticesFor,
  snoozeInvite,
  toggleEmail,
} from './push-rules';

const NOW = Date.parse('2026-12-16T10:00:00Z');
const daysAgo = (n: number) => new Date(NOW - n * 86_400_000).toISOString();
const can = (...ps: Permission[]) => ({ can: (p: Permission) => ps.includes(p), review: true });
const prefs = (email: boolean, push: boolean, emailBackup = false): NotificationPreferences => {
  const all = (v: boolean) => ({ assignment: v, review: v, upcomingDeadlines: v });
  return { email: all(email), in_app: all(true), push: all(push), emailBackup };
};

describe('noticesFor: los avisos salen de los permisos, no del rol', () => {
  it('quien recibe diseños recibe los tres', () => {
    expect(noticesFor(can('recibir_asignaciones'))).toEqual(['assignment', 'review', 'upcomingDeadlines']);
  });
  it('quien solo aprueba recibe los de revisión', () => {
    expect(noticesFor(can('aprobar_disenos'))).toEqual(['review']);
  });
  it('un rol mixto recibe lo de los dos lados, sin repetir', () => {
    expect(noticesFor(can('aprobar_disenos', 'recibir_asignaciones', 'editar_mercado'))).toEqual([
      'assignment',
      'review',
      'upcomingDeadlines',
    ]);
  });
  it('con Revisión escondida no se ofrecen los suyos', () => {
    expect(noticesFor({ ...can('recibir_asignaciones'), review: false })).toEqual(['assignment', 'upcomingDeadlines']);
    expect(noticesFor({ ...can('aprobar_disenos'), review: false })).toEqual([]);
  });
  it('un agente hoy no recibe ninguno', () => {
    expect(noticesFor(can('editar_mercado', 'gestionar_agentes'))).toEqual([]);
  });
});

describe('hasEmail: si alguno de sus avisos sale también por correo', () => {
  it('los de revisión nunca salen por correo', () => {
    expect(hasEmail(['review'])).toBe(false);
    expect(hasEmail(['assignment', 'review'])).toBe(true);
    expect(hasEmail([])).toBe(false);
  });
});

describe('isLiveDevice', () => {
  it('cuenta si ha abierto la app hace poco', () => {
    expect(isLiveDevice(daysAgo(LIVE_DEVICE_DAYS - 1), NOW)).toBe(true);
  });
  it('el móvil viejo en un cajón no cuenta', () => {
    expect(isLiveDevice(daysAgo(LIVE_DEVICE_DAYS + 1), NOW)).toBe(false);
  });
});

describe('deviceCheck: qué hacer al abrir la app', () => {
  const ok = { permission: 'granted', subscribed: true, keyMatches: true, registeredToMe: true, wantedByMe: true } as const;
  it('todo en orden: nada', () => {
    expect(deviceCheck(ok)).toBe('active');
  });
  it('clave antigua, borrada por el servidor o perdida por el navegador: se renueva', () => {
    expect(deviceCheck({ ...ok, keyMatches: false })).toBe('renew');
    expect(deviceCheck({ ...ok, registeredToMe: false })).toBe('renew');
    expect(deviceCheck({ ...ok, subscribed: false, registeredToMe: false })).toBe('renew');
  });
  it('la dirección es de otra persona que usó este móvil: se suelta', () => {
    expect(deviceCheck({ ...ok, registeredToMe: false, wantedByMe: false })).toBe('release');
  });
  it('activado antes de que existiera la marca: sigue activo', () => {
    expect(deviceCheck({ ...ok, wantedByMe: false })).toBe('active');
  });
  it('nunca se activó: apagado', () => {
    expect(
      deviceCheck({ permission: 'default', subscribed: false, keyMatches: false, registeredToMe: false, wantedByMe: false })
    ).toBe('off');
  });
  it('permiso quitado en el teléfono: bloqueado, diga lo que diga lo guardado', () => {
    expect(deviceCheck({ ...ok, permission: 'denied' })).toBe('blocked');
  });
  it('permiso reiniciado con la marca puesta: hay que volver a pedirlo con un toque', () => {
    expect(deviceCheck({ ...ok, permission: 'default', subscribed: false, registeredToMe: false })).toBe('ask');
  });
});

describe('correo y móvil', () => {
  it('al activar el primer móvil se encienden todos, y el correo se apaga y queda de respaldo', () => {
    expect(afterActivation(prefs(true, false), { hadLiveDevice: false, restarting: false })).toEqual(
      prefs(false, true, true)
    );
  });
  it('volver a activar un móvil que se había parado no toca lo elegido', () => {
    const chosen = prefs(true, true, true);
    chosen.push.upcomingDeadlines = false;
    expect(afterActivation(chosen, { hadLiveDevice: false, restarting: true })).toBe(chosen);
  });
  it('un segundo aparato no toca lo que ya había elegido', () => {
    const chosen = prefs(true, true);
    chosen.push.review = false;
    expect(afterActivation(chosen, { hadLiveDevice: true, restarting: false })).toBe(chosen);
  });
  it('al apagar el último móvil, el correo vuelve para lo que tenía en el móvil', () => {
    const chosen = prefs(false, true, true);
    chosen.push.upcomingDeadlines = false;
    const next = afterLastDeviceOff(chosen);
    expect(next.email).toEqual({ assignment: true, review: true, upcomingDeadlines: false });
    expect(next.emailBackup).toBe(false);
  });
  it('sin móvil, el correo se ve encendido aunque en la base siga apagado', () => {
    expect(emailShown(prefs(false, true, true), 'assignment', { hasLiveDevice: false })).toBe(true);
    expect(emailShown(prefs(false, true, true), 'assignment', { hasLiveDevice: true })).toBe(false);
    expect(emailShown(prefs(false, false, true), 'assignment', { hasLiveDevice: false })).toBe(false);
  });
  it('quien lo apagó a mano sin haber activado un móvil lo ve apagado', () => {
    expect(emailShown(prefs(false, true), 'assignment', { hasLiveDevice: false })).toBe(false);
  });
  it('y apagarlo o encenderlo así no toca el móvil', () => {
    const next = toggleEmail(prefs(true, true), 'assignment', { hasLiveDevice: false });
    expect(next.email.assignment).toBe(false);
    expect(next.push.assignment).toBe(true);
  });
  it('sin móvil, apagar el correo lo apaga de verdad', () => {
    const next = toggleEmail(prefs(false, true, true), 'assignment', { hasLiveDevice: false });
    expect(emailShown(next, 'assignment', { hasLiveDevice: false })).toBe(false);
    expect(emailShown(next, 'upcomingDeadlines', { hasLiveDevice: false })).toBe(true);
  });
  it('con móvil, el correo se puede encender además', () => {
    const next = toggleEmail(prefs(false, true), 'assignment', { hasLiveDevice: true });
    expect(next.email.assignment).toBe(true);
    expect(next.push.assignment).toBe(true);
  });
  it('no cambia lo que recibe', () => {
    const before = structuredClone(DEFAULT_NOTIFICATION_PREFERENCES);
    afterActivation(DEFAULT_NOTIFICATION_PREFERENCES, { hadLiveDevice: false, restarting: false });
    expect(DEFAULT_NOTIFICATION_PREFERENCES).toEqual(before);
  });
});

describe('inviteKind: qué ventana sale', () => {
  const base = {
    atHome: true,
    phone: true,
    install: 'installed',
    device: 'off',
    hasLiveDevice: false,
    snooze: null,
    now: NOW,
  } as const;
  it('en el móvil con la app instalada, activar', () => {
    expect(inviteKind(base)).toBe('activate');
  });
  it('móvil nuevo: sale aunque el viejo siga contando', () => {
    expect(inviteKind({ ...base, hasLiveDevice: true })).toBe('activate');
  });
  it('iPhone sin instalar: primero, instalarla', () => {
    expect(inviteKind({ ...base, install: 'ios' })).toBe('install');
  });
  it('Android sin instalar: se puede activar igual', () => {
    expect(inviteKind({ ...base, install: 'prompt' })).toBe('activate');
  });
  it('en el ordenador, llevarla al móvil; nunca si ya tiene uno', () => {
    expect(inviteKind({ ...base, phone: false, install: 'manual' })).toBe('phone');
    expect(inviteKind({ ...base, phone: false, install: 'manual', hasLiveDevice: true })).toBeNull();
  });
  it('mientras se comprueba no sale nada, tampoco en el ordenador', () => {
    expect(inviteKind({ ...base, phone: false, install: 'manual', device: 'checking' })).toBeNull();
    expect(inviteKind({ ...base, install: 'ios', device: 'checking' })).toBeNull();
    expect(inviteKind({ ...base, phone: false, install: 'manual', device: 'error' })).toBeNull();
  });
  it('permiso quitado: explica cómo volver', () => {
    expect(inviteKind({ ...base, device: 'blocked' })).toBe('blocked');
  });
  it('se pararon y hace falta un toque', () => {
    expect(inviteKind({ ...base, device: 'ask' })).toBe('restart');
  });
  it('no sale fuera de la entrada, ni si ya están activos', () => {
    expect(inviteKind({ ...base, atHome: false })).toBeNull();
    expect(inviteKind({ ...base, device: 'active' })).toBeNull();
    expect(inviteKind({ ...base, device: 'checking' })).toBeNull();
  });
  it('«Ahora no» la esconde una semana', () => {
    const snooze = snoozeInvite(null, NOW);
    expect(inviteKind({ ...base, snooze, now: NOW + 6 * 86_400_000 })).toBeNull();
    expect(inviteKind({ ...base, snooze, now: NOW + (INVITE_SNOOZE_DAYS + 1) * 86_400_000 })).toBe('activate');
  });
  it('a la tercera deja de salir', () => {
    let snooze = null;
    for (let i = 0; i < INVITE_MAX_SNOOZES; i++) snooze = snoozeInvite(snooze, NOW);
    expect(inviteKind({ ...base, snooze, now: NOW + 365 * 86_400_000 })).toBeNull();
  });
  it('si funcionaban y se pararon, avisa aunque antes dijera que no tres veces', () => {
    let snooze = null;
    for (let i = 0; i < INVITE_MAX_SNOOZES; i++) snooze = snoozeInvite(snooze, NOW - 60 * 86_400_000);
    expect(inviteKind({ ...base, device: 'ask', snooze })).toBe('restart');
  });
});
