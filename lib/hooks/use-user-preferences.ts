'use client';

import { useEffect, useRef, useState } from 'react';
import { toast } from 'sonner';
import { useAuth } from '@/lib/auth/auth-context';
import { createClient } from '@/lib/supabase/client';
import { logger } from '@/lib/utils/logger';
import {
  type NotificationChannel,
  type NotificationEvent,
  type NotificationPreferences,
  type NotificationPreferencesDb,
  DEFAULT_NOTIFICATION_PREFERENCES,
  dbToUi,
  uiToDb,
} from '@/lib/utils/notification-preferences';

export type DefaultView = 'list' | 'calendar';

interface UseUserPreferencesResult {
  givenName: string;
  setGivenName: (v: string) => void;
  familyName: string;
  setFamilyName: (v: string) => void;
  alias: string;
  setAlias: (v: string) => void;
  defaultView: DefaultView;
  setDefaultView: (v: DefaultView) => void;
  preferences: NotificationPreferences;
  /** Cambia un aviso y lo guarda en el momento; si falla, vuelve atrás y lo dice. */
  togglePreference: (channel: NotificationChannel, type: NotificationEvent) => void;
  saving: boolean;
  uploading: boolean;
  /** True hasta que el perfil y las preferencias de notificación están cargados. */
  loading: boolean;
  /** Guarda nombre, apellido y alias si han cambiado. Se llama al salir del campo. */
  saveNames: () => Promise<void>;
  /** Sube el JPEG ya recortado/comprimido. Devuelve true si tuvo éxito. */
  uploadAvatar: (blob: Blob) => Promise<boolean>;
}

/** Extrae el nombre del objeto en el bucket `avatars` desde su URL pública. Null si no pertenece a ese bucket. */
function avatarObjectPath(url: string | null | undefined): string | null {
  if (!url) return null;
  const marker = '/avatars/';
  const idx = url.indexOf(marker);
  if (idx < 0) return null;
  return url.slice(idx + marker.length).split('?')[0] || null;
}

/** Traduce errores de subida a un mensaje claro para el usuario (sin errores silenciosos). */
function avatarErrorMessage(error: unknown): string {
  const msg = (error instanceof Error ? error.message : String(error ?? '')).toLowerCase();
  if (msg.includes('size') || msg.includes('payload') || msg.includes('413') || msg.includes('large')) {
    return 'La imagen es demasiado grande. Prueba con otra foto.';
  }
  if (msg.includes('mime') || msg.includes('not supported') || msg.includes('content type')) {
    return 'Formato de imagen no admitido. Usa JPG o PNG.';
  }
  if (
    msg.includes('row-level security') ||
    msg.includes('unauthorized') ||
    msg.includes('403') ||
    msg.includes('permission')
  ) {
    return 'No tienes permiso para subir el avatar. Cierra sesión, vuelve a entrar e inténtalo de nuevo.';
  }
  if (msg.includes('network') || msg.includes('fetch') || msg.includes('failed to')) {
    return 'Error de conexión al subir el avatar. Revisa tu conexión e inténtalo de nuevo.';
  }
  return 'No se pudo actualizar el avatar. Inténtalo de nuevo.';
}

export function useUserPreferences(): UseUserPreferencesResult {
  const { user, profile, refreshSession } = useAuth();
  const supabase = createClient();
  const [saving, setSaving] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [givenName, setGivenName] = useState('');
  const [familyName, setFamilyName] = useState('');
  const [alias, setAlias] = useState('');
  const [defaultView, setDefaultView] = useState<DefaultView>('list');
  const [preferences, setPreferences] = useState<NotificationPreferences>(
    DEFAULT_NOTIFICATION_PREFERENCES
  );
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (profile) {
      setGivenName(profile.given_name || '');
      setFamilyName(profile.family_name || '');
      setAlias(profile.alias || '');
    } else if (user?.email) {
      setGivenName(user.email.split('@')[0]);
    }

    const loadPreferences = async () => {
      // Sin usuario aún (auth inicializando): seguimos en estado de carga.
      if (!user) return;

      try {
        const { data } = await supabase
          .from('profiles')
          .select('notification_preferences')
          .eq('id', user.id)
          .single();

        if (data?.notification_preferences) {
          setPreferences(dbToUi(data.notification_preferences as NotificationPreferencesDb));
        }
      } finally {
        setLoading(false);
      }
    };

    loadPreferences();

    const storedView = localStorage.getItem('defaultView');
    if (storedView) setDefaultView(storedView as DefaultView);
  }, [profile, user, supabase]);

  // Ajustes guarda cada cosa al tocarla (2026-12-01). Antes los avisos esperaban a
  // «Guardar cambios», muy abajo en el móvil, y se perdían sin aviso al salir.
  // La referencia lleva lo último marcado, para que dos toques seguidos no se pisen.
  const preferencesRef = useRef(preferences);
  useEffect(() => {
    preferencesRef.current = preferences;
  }, [preferences]);

  const flip = (prefs: NotificationPreferences, channel: NotificationChannel, type: NotificationEvent) => ({
    ...prefs,
    [channel]: { ...prefs[channel], [type]: !prefs[channel][type] },
  });

  const togglePreference = (channel: NotificationChannel, type: NotificationEvent) => {
    if (!user) return;
    const next = flip(preferencesRef.current, channel, type);
    preferencesRef.current = next;
    setPreferences(next);
    void (async () => {
      const { error } = await supabase
        .from('profiles')
        .update({ notification_preferences: uiToDb(next), updated_at: new Date().toISOString() })
        .eq('id', user.id);
      if (error) {
        logger.error('Error saving notification preference:', error);
        const reverted = flip(preferencesRef.current, channel, type);
        preferencesRef.current = reverted;
        setPreferences(reverted);
        toast.error('No se ha podido guardar el cambio del aviso');
      }
    })();
  };

  // La vista de Diseños vive en este dispositivo: se apunta al elegirla.
  const chooseDefaultView = (view: DefaultView) => {
    setDefaultView(view);
    try {
      localStorage.setItem('defaultView', view);
    } catch {
      // Sin almacenamiento (ventana privada): la elección vale hasta recargar.
    }
  };

  const uploadAvatar = async (blob: Blob): Promise<boolean> => {
    if (!user) return false;

    setUploading(true);
    // Foto anterior: la borraremos tras subir la nueva con éxito.
    const previousPath = avatarObjectPath(profile?.avatar_url);
    try {
      // El blob siempre llega como JPEG recortado/comprimido desde el diálogo.
      const filePath = `${user.id}-${Math.random().toString(36).slice(2)}.jpg`;

      const { error: uploadError } = await supabase.storage
        .from('avatars')
        .upload(filePath, blob, { contentType: 'image/jpeg', cacheControl: '3600' });

      if (uploadError) throw uploadError;

      const {
        data: { publicUrl },
      } = supabase.storage.from('avatars').getPublicUrl(filePath);

      const { error: updateError } = await supabase
        .from('profiles')
        .update({ avatar_url: publicUrl })
        .eq('id', user.id);

      if (updateError) throw updateError;

      // Borrar la foto anterior (best-effort): el usuario es dueño de su propio fichero,
      // así que la policy de borrado lo permite. Un fallo aquí no rompe la subida.
      if (previousPath && previousPath !== filePath) {
        const { error: removeError } = await supabase.storage.from('avatars').remove([previousPath]);
        if (removeError) logger.warn('No se pudo borrar el avatar anterior:', removeError);
      }

      await refreshSession();
      toast.success('Avatar actualizado correctamente');
      return true;
    } catch (error) {
      logger.error('Error updating avatar:', error);
      toast.error(avatarErrorMessage(error));
      return false;
    } finally {
      setUploading(false);
    }
  };

  const saveNames = async () => {
    if (!user) return;
    // Vaciar el nombre no se guarda: vuelve el que había. Antes se guardaba en su
    // lugar el principio del correo, y la persona pasaba a llamarse así para todo
    // el equipo (F3.8 de la auditoría del 2026-12-02).
    if (!givenName.trim()) {
      const previous = profile?.given_name || '';
      setGivenName(previous);
      if (previous) toast.error('El nombre no puede quedar vacío');
      return;
    }
    const next = {
      given_name: givenName.trim(),
      family_name: familyName.trim() || null,
      alias: alias.trim() || null,
    };
    // Salir de un campo sin tocar nada no escribe en la base.
    if (
      profile &&
      next.given_name === (profile.given_name || '') &&
      next.family_name === (profile.family_name || null) &&
      next.alias === (profile.alias || null)
    ) {
      return;
    }
    setSaving(true);

    try {
      const { error } = await supabase
        .from('profiles')
        .update({ ...next, updated_at: new Date().toISOString() })
        .eq('id', user.id);

      if (error) throw error;

      await refreshSession();
      toast.success('Nombre guardado');
    } catch (error) {
      logger.error('Error saving name:', error);
      toast.error('No se ha podido guardar el nombre');
    } finally {
      setSaving(false);
    }
  };

  return {
    givenName,
    setGivenName,
    familyName,
    setFamilyName,
    alias,
    setAlias,
    defaultView,
    setDefaultView: chooseDefaultView,
    preferences,
    togglePreference,
    saving,
    uploading,
    loading,
    saveNames,
    uploadAvatar,
  };
}
