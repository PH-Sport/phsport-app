import { createClient } from '@/lib/supabase/client';
import { isIOS, isStandalone } from '@/lib/hooks/use-install';
import { deviceCheck, type DeviceCheck } from '@/lib/utils/push-rules';
import { logger } from '@/lib/utils/logger';
import { VAPID_PUBLIC_KEY, urlBase64ToUint8Array } from './vapid';

/**
 * Los avisos en ESTE aparato: permiso, suscripción del navegador y su fila en
 * `push_subscriptions`. Las decisiones están en `lib/utils/push-rules.ts`; aquí
 * solo se pregunta y se hace.
 */

/**
 * Quién los activó aquí y con qué dirección. Sobrevive a cerrar sesión: al volver a
 * entrar, se renuevan solos. La dirección sirve para borrar la fila de este aparato
 * aunque el navegador ya la haya olvidado.
 */
const WANTED_KEY = 'phsport-push-wanted';
/** Sin service worker, `ready` no contesta nunca; y cerrar sesión no puede esperar a Apple. */
const READY_TIMEOUT_MS = 5000;
const RELEASE_TIMEOUT_MS = 2000;
const DAY_MS = 86_400_000;

interface Wanted {
  user: string;
  endpoint: string;
}

function readWanted(): Wanted | null {
  try {
    const raw = localStorage.getItem(WANTED_KEY);
    return raw ? (JSON.parse(raw) as Wanted) : null;
  } catch {
    return null;
  }
}

function writeWanted(wanted: Wanted | null) {
  try {
    if (wanted) localStorage.setItem(WANTED_KEY, JSON.stringify(wanted));
    else localStorage.removeItem(WANTED_KEY);
  } catch {
    /* sin almacenamiento: no se renovará solo, pero funciona */
  }
}

function within<T>(promise: Promise<T>, ms: number): Promise<T> {
  return Promise.race([
    promise,
    new Promise<never>((_, reject) => setTimeout(() => reject(new Error('timeout')), ms)),
  ]);
}

export function isPhone(): boolean {
  return isIOS() || /android/i.test(navigator.userAgent);
}

function isDesktopSafari(): boolean {
  return !isPhone() && /safari/i.test(navigator.userAgent) && !/chrom|android/i.test(navigator.userAgent);
}

/** El navegador sabe de avisos, la clave llegó a la versión y, en iPhone, la app está instalada. */
export function canReceivePush(): boolean {
  return (
    'serviceWorker' in navigator &&
    'PushManager' in window &&
    'Notification' in window &&
    VAPID_PUBLIC_KEY.length > 0 &&
    !(isIOS() && !isStandalone())
  );
}

function usesCurrentKey(sub: PushSubscription): boolean {
  const key = sub.options?.applicationServerKey;
  if (!key) return true; // hay navegadores que no la enseñan: sin dato, no se toca
  const ours = urlBase64ToUint8Array(VAPID_PUBLIC_KEY);
  const theirs = new Uint8Array(key);
  return ours.length === theirs.length && ours.every((b, i) => b === theirs[i]);
}

async function registration(): Promise<ServiceWorkerRegistration> {
  return within(navigator.serviceWorker.ready, READY_TIMEOUT_MS);
}

async function forget(endpoint: string): Promise<void> {
  await createClient().from('push_subscriptions').delete().eq('endpoint', endpoint);
}

/** Devuelve la dirección con la que queda registrado. */
async function register(reg: ServiceWorkerRegistration, userId: string): Promise<string> {
  const supabase = createClient();
  const save = async () => {
    const sub = await reg.pushManager.subscribe({
      userVisibleOnly: true,
      // cast: TS 5.7 tipa Uint8Array como genérico y no casa con BufferSource.
      applicationServerKey: urlBase64ToUint8Array(VAPID_PUBLIC_KEY) as BufferSource,
    });
    const keys = sub.toJSON().keys;
    const { error } = await supabase.from('push_subscriptions').upsert(
      {
        user_id: userId,
        endpoint: sub.endpoint,
        p256dh: keys?.p256dh ?? '',
        auth: keys?.auth ?? '',
        user_agent: navigator.userAgent,
        last_seen_at: new Date().toISOString(),
      },
      { onConflict: 'endpoint' }
    );
    return { sub, error };
  };

  let saved = await save();
  if (saved.error) {
    // La dirección consta a nombre de otra persona y la base no deja quitársela: se
    // tira y se pide una nueva.
    await saved.sub.unsubscribe();
    saved = await save();
    if (saved.error) throw saved.error;
  }
  const { endpoint } = saved.sub;
  writeWanted({ user: userId, endpoint });
  return endpoint;
}

export interface DeviceStatus {
  state: DeviceCheck;
  /** Dirección de este aparato, si recibe avisos: distingue su fila de las de otros. */
  endpoint: string | null;
}

/**
 * Comprueba este aparato al abrir la app y arregla lo que puede sin molestar.
 *
 * En el Safari del ordenador no se pregunta si nunca se activó ahí: en ese motor, en
 * las pruebas, preguntarlo cuelga la página (pendiente 16 del estado), y esto corre en
 * todas las pantallas.
 */
export async function checkThisDevice(userId: string): Promise<DeviceStatus> {
  const wanted = readWanted();
  const mine = wanted?.user === userId ? wanted : null;
  const without = (state: DeviceCheck): DeviceStatus => ({ state, endpoint: null });
  if (!canReceivePush() || (isDesktopSafari() && !wanted)) return without('off');

  const reg = await registration();
  const sub = await reg.pushManager.getSubscription();
  const supabase = createClient();
  let registeredToMe = false;
  if (sub) {
    const { data, error } = await supabase
      .from('push_subscriptions')
      .select('id, last_seen_at')
      .eq('endpoint', sub.endpoint)
      .maybeSingle();
    if (error) throw error; // sin red no se decide nada: mejor no tocar lo que funciona
    registeredToMe = !!data;
    if (data && Date.now() - Date.parse(data.last_seen_at) > DAY_MS / 2) {
      await supabase
        .from('push_subscriptions')
        .update({ last_seen_at: new Date().toISOString() })
        .eq('id', data.id);
    }
  }

  const result = deviceCheck({
    permission: Notification.permission,
    subscribed: !!sub,
    keyMatches: sub ? usesCurrentKey(sub) : false,
    registeredToMe,
    wantedByMe: !!mine,
  });

  if (result === 'active' && sub) {
    writeWanted({ user: userId, endpoint: sub.endpoint });
    return { state: 'active', endpoint: sub.endpoint };
  }
  // Su fila ya no sirve. Sin ella, el correo sale al momento en vez de esperar 15
  // minutos a un móvil que no va a contestar.
  if (mine && result !== 'release') await forget(mine.endpoint);
  if (result === 'release') {
    await sub?.unsubscribe();
    return without('off');
  }
  if (result === 'renew') {
    try {
      // Siempre se tira la anterior: si el servidor la borró por muerta, volver a
      // pedirla sin más devuelve la misma y parecería arreglado.
      if (sub) {
        await forget(sub.endpoint);
        await sub.unsubscribe();
      }
      return { state: 'active', endpoint: await register(reg, userId) };
    } catch (error) {
      // El iPhone puede exigir un toque para volver a suscribirse: se pide con la ventana.
      logger.warn('push renew needs a tap:', error);
      return without('ask');
    }
  }
  return without(result);
}

export type Activation = { result: 'active'; endpoint: string } | { result: 'blocked' | 'failed' };

/** Desde un toque: pide el permiso y registra el aparato. */
export async function activateThisDevice(userId: string): Promise<Activation> {
  try {
    const permission = await Notification.requestPermission();
    if (permission !== 'granted') return { result: permission === 'denied' ? 'blocked' : 'failed' };
    return { result: 'active', endpoint: await register(await registration(), userId) };
  } catch (error) {
    logger.error('push activation failed:', error);
    return { result: 'failed' };
  }
}

async function dropSubscription(): Promise<void> {
  const reg = await registration();
  const sub = await reg.pushManager.getSubscription();
  if (!sub) return;
  await forget(sub.endpoint);
  await sub.unsubscribe();
}

/** Apagarlos a propósito: se olvida la marca, para que no se renueven solos. */
export async function deactivateThisDevice(): Promise<void> {
  await dropSubscription();
  writeWanted(null);
}

/** Al cerrar sesión. La marca se queda: si vuelve a entrar la misma persona, se reactivan. */
export async function releaseThisDevice(): Promise<void> {
  if (typeof window === 'undefined' || !readWanted() || !canReceivePush()) return;
  try {
    await within(dropSubscription(), RELEASE_TIMEOUT_MS);
  } catch (error) {
    logger.warn('push release on logout failed:', error);
  }
}
