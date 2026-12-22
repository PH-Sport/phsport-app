import { useEffect, useId, useState, useCallback, useRef } from 'react';
import { createClient } from '@/lib/supabase/client';
import { useAuth } from '@/lib/auth/auth-context';
import { logger } from '@/lib/utils/logger';
import { toast } from '@/components/ui/toast';
import { useSWRConfig } from 'swr';
import { REVIEW_COUNT_KEY } from '@/lib/hooks/use-review-count';
import type { RealtimeChannel } from '@supabase/supabase-js';

export interface Notification {
  id: string;
  type: 'comment' | 'assignment' | 'deadline' | 'system' | 'access_request' | 'access_granted';
  title: string;
  message: string | null;
  link?: string;
  read: boolean;
  created_at: string;
}

export function useNotifications() {
  const { user } = useAuth();
  const [notifications, setNotifications] = useState<Notification[]>([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const [loading, setLoading] = useState(true);
  const supabase = createClient();
  const { mutate } = useSWRConfig();
  const subscriptionRef = useRef<RealtimeChannel | null>(null);
  const instanceId = useId();
  // De quién es la lista que se ve. «Cargando» solo sale mientras no hay una suya: al
  // releerla por un cambio, vaciarla era un parpadeo (V7).
  const loadedFor = useRef<string | null>(null);

  const fetchNotifications = useCallback(async () => {
    if (!user) return;
    
    try {
      if (loadedFor.current !== user.id) setLoading(true);
      
      // Fetch latest 30 notifications
      const { data, error } = await supabase
        .from('notifications')
        .select('*')
        .eq('user_id', user.id)
        .order('created_at', { ascending: false })
        .limit(30);

      if (error) throw error;
      
      setNotifications(data || []);
      loadedFor.current = user.id;
      
      // Count unread
      const { count, error: countError } = await supabase
        .from('notifications')
        .select('*', { count: 'exact', head: true })
        .eq('user_id', user.id)
        .eq('read', false);
        
      if (!countError) {
        setUnreadCount(count || 0);
      }
    } catch (error) {
      logger.error('Error fetching notifications:', error);
    } finally {
      setLoading(false);
    }
  }, [user, supabase]);

  // Realtime subscription
  useEffect(() => {
    if (!user) return;

    // Fetch initial data
    fetchNotifications();

    // La campana está puesta dos veces (cabecera del móvil y barra lateral), y cada una
    // escucha por su canal: con el mismo nombre, Supabase les da el mismo, la segunda le
    // añade una escucha que el servidor no conoce y el navegador lo cierra sin decir nada.
    subscriptionRef.current = supabase
      .channel(`notifications-${instanceId}`)
      .on(
        'postgres_changes',
        {
          event: '*', // Listen to INSERT and UPDATE
          schema: 'public',
          table: 'notifications',
          filter: `user_id=eq.${user.id}`,
        },
        (_payload) => {
          // Refresh data on any change (could be optimized with optimistic updates)
          fetchNotifications();
          // Lo que llega sin sonar también cuenta en la pestaña Revisión.
          void mutate(REVIEW_COUNT_KEY);
        }
      )
      .subscribe();

    return () => {
      if (subscriptionRef.current) {
        supabase.removeChannel(subscriptionRef.current);
      }
    };
  }, [user, fetchNotifications, supabase, mutate, instanceId]);

  // Las cuatro acciones cambian la lista antes de que conteste la base. Supabase
  // no lanza cuando algo falla, devuelve el error; antes nadie lo miraba y un aviso
  // borrado sin conexión desaparecía sin decir nada y volvía al recargar (F2.11 de
  // la auditoría del 2026-12-02). Si falla, se avisa y la lista vuelve a lo que
  // tiene la base.
  const run = async (attempt: () => PromiseLike<{ error: unknown }>, failMessage: string) => {
    let failure: unknown = null;
    try {
      ({ error: failure } = await attempt());
    } catch (error) {
      failure = error;
    }
    if (!failure) return;
    logger.error(failMessage, failure);
    toast.error(failMessage);
    void fetchNotifications();
  };

  const markAsRead = async (notificationId: string) => {
    // Optimistic update
    setNotifications(prev => 
      prev.map(n => n.id === notificationId ? { ...n, read: true } : n)
    );
    setUnreadCount(prev => Math.max(0, prev - 1));

    await run(
      () => supabase.from('notifications').update({ read: true }).eq('id', notificationId),
      'No se ha podido marcar el aviso como leído'
    );
  };

  const markAllAsRead = async () => {
    // Optimistic update
    setNotifications(prev => prev.map(n => ({ ...n, read: true })));
    setUnreadCount(0);

    await run(
      () => supabase.from('notifications').update({ read: true }).eq('user_id', user!.id).eq('read', false),
      'No se han podido marcar los avisos como leídos'
    );
  };

  const deleteNotification = async (notificationId: string) => {
    // Optimistic update
    const wasUnread = notifications.find(n => n.id === notificationId)?.read === false;
    setNotifications(prev => prev.filter(n => n.id !== notificationId));
    if (wasUnread) {
      setUnreadCount(prev => Math.max(0, prev - 1));
    }

    await run(
      () => supabase.from('notifications').delete().eq('id', notificationId),
      'No se ha podido borrar el aviso'
    );
  };

  const deleteAllNotifications = async () => {
    // Optimistic update
    setNotifications([]);
    setUnreadCount(0);

    await run(
      () => supabase.from('notifications').delete().eq('user_id', user!.id),
      'No se han podido borrar los avisos'
    );
  };

  return {
    notifications,
    unreadCount,
    loading,
    markAsRead,
    markAllAsRead,
    deleteNotification,
    deleteAllNotifications,
  };
}
