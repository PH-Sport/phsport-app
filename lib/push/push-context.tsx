'use client';

import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { createClient } from '@/lib/supabase/client';
import { useAuth } from '@/lib/auth/auth-context';
import { useViewAs } from '@/lib/auth/view-as-context';
import { logger } from '@/lib/utils/logger';
import {
  dbToUi,
  uiToDb,
  type NotificationEvent,
  type NotificationPreferences,
  type NotificationPreferencesDb,
} from '@/lib/utils/notification-preferences';
import {
  afterActivation,
  afterLastDeviceOff,
  isLiveDevice,
  noticesFor,
  type DeviceState,
} from '@/lib/utils/push-rules';
import { activateThisDevice, checkThisDevice, deactivateThisDevice } from './device';

interface PushContextValue {
  /** Qué avisos le pueden llegar a esta cuenta, según sus permisos. */
  notices: NotificationEvent[];
  device: DeviceState;
  /** Ya se sabe qué aparatos tiene la cuenta. Hasta entonces no se deja tocar nada. */
  ready: boolean;
  /** La cuenta tiene algún aparato que recibe avisos, este u otro. */
  hasLiveDevice: boolean;
  /** Qué aparato es, cuando no es este («iPhone»), para decirlo en Ajustes. */
  otherDevice: string | null;
  /** `preferences` solo viene si activar ha cambiado lo elegido. */
  activate: () => Promise<{ result: 'active' | 'blocked' | 'failed'; preferences?: NotificationPreferences }>;
  deactivate: () => Promise<{ preferences?: NotificationPreferences }>;
}

const PushContext = createContext<PushContextValue>({
  notices: [],
  device: 'checking',
  ready: false,
  hasLiveDevice: false,
  otherDevice: null,
  activate: async () => ({ result: 'failed' }),
  deactivate: async () => ({}),
});

export const usePush = () => useContext(PushContext);

function deviceName(userAgent: string | null): string {
  const ua = userAgent ?? '';
  if (/iphone/i.test(ua)) return 'iPhone';
  if (/ipad/i.test(ua)) return 'iPad';
  if (/android/i.test(ua)) return 'móvil';
  return 'otro ordenador';
}

/**
 * Comprueba los avisos de este aparato una vez por arranque y guarda el resultado
 * para la ventana de entrada y para Ajustes. Viendo como otra persona no hace nada:
 * activaría los avisos a su nombre.
 */
export function PushProvider({ children }: { children: React.ReactNode }) {
  const { user, access } = useAuth();
  const { simulating } = useViewAs();
  const userId = simulating ? null : (user?.id ?? null);
  const notices = useMemo(() => (userId ? noticesFor(access) : []), [userId, access]);

  const [device, setDevice] = useState<DeviceState>('checking');
  /** Los demás aparatos vivos de la cuenta; nulo hasta saberlo. */
  const [others, setOthers] = useState<string[] | null>(null);
  const checkedFor = useRef<string | null>(null);

  const loadLive = useCallback(async (id: string) => {
    const { data, error } = await createClient()
      .from('push_subscriptions')
      .select('endpoint, user_agent, last_seen_at')
      .eq('user_id', id);
    if (error) throw error;
    const rows = (data ?? []) as { endpoint: string; user_agent: string | null; last_seen_at: string }[];
    return rows.filter((r) => isLiveDevice(r.last_seen_at, Date.now()));
  }, []);

  useEffect(() => {
    if (!userId || checkedFor.current === userId) return;
    checkedFor.current = userId;
    void (async () => {
      let state: DeviceState = 'error';
      let endpoint: string | null = null;
      try {
        ({ state, endpoint } = await checkThisDevice(userId));
      } catch (error) {
        // Sin red, o un navegador que no contesta: no se decide nada sobre este
        // aparato. Se vuelve a mirar en el próximo arranque.
        logger.warn('push check failed:', error);
      }
      try {
        const rows = await loadLive(userId);
        setOthers(rows.filter((r) => r.endpoint !== endpoint).map((r) => deviceName(r.user_agent)));
      } catch (error) {
        logger.warn('push devices not loaded:', error);
        state = 'error';
      }
      setDevice(state);
    })();
  }, [userId, loadLive]);

  const changePreferences = useCallback(
    async (id: string, change: (p: NotificationPreferences) => NotificationPreferences) => {
      const supabase = createClient();
      const { data, error } = await supabase
        .from('profiles')
        .select('notification_preferences')
        .eq('id', id)
        .single();
      if (error) throw error;
      const next = change(dbToUi((data?.notification_preferences ?? {}) as NotificationPreferencesDb));
      const { error: saveError } = await supabase
        .from('profiles')
        .update({ notification_preferences: uiToDb(next), updated_at: new Date().toISOString() })
        .eq('id', id);
      if (saveError) throw saveError;
      return next;
    },
    []
  );

  const activate = useCallback<PushContextValue['activate']>(async () => {
    if (!userId) return { result: 'failed' };
    const { result } = await activateThisDevice(userId);
    if (result !== 'active') {
      if (result === 'blocked') setDevice('blocked');
      return { result };
    }
    const hadLiveDevice = device === 'active' || !!others?.length;
    const restarting = device === 'ask';
    setDevice('active');
    if (hadLiveDevice || restarting) return { result };
    try {
      const preferences = await changePreferences(userId, (p) => afterActivation(p, { hadLiveDevice, restarting }));
      return { result, preferences };
    } catch (error) {
      // Los avisos ya funcionan; solo se queda el correo como estaba.
      logger.error('push preferences not saved:', error);
      return { result };
    }
  }, [userId, device, others, changePreferences]);

  const deactivate = useCallback<PushContextValue['deactivate']>(async () => {
    if (!userId) return {};
    await deactivateThisDevice();
    setDevice('off');
    if (others?.length) return {};
    return { preferences: await changePreferences(userId, afterLastDeviceOff) };
  }, [userId, others, changePreferences]);

  const value = useMemo<PushContextValue>(
    () => ({
      notices,
      device,
      ready: others !== null,
      hasLiveDevice: device === 'active' || !!others?.length,
      otherDevice: device === 'active' ? null : (others?.[0] ?? null),
      activate,
      deactivate,
    }),
    [notices, device, others, activate, deactivate]
  );

  return <PushContext.Provider value={value}>{children}</PushContext.Provider>;
}
