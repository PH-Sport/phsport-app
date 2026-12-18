'use client';

import { createContext, useContext, useState, useEffect, useMemo, useCallback } from 'react';
import { usePathname, useRouter } from 'next/navigation';
import { AuthContext, useAuth, type Profile } from '@/lib/auth/auth-context';
import type { Designer } from '@/lib/hooks/use-designers';
import { createClient } from '@/lib/supabase/client';
import { clearSwrCache } from '@/lib/swr/persistent-cache';
import {
  deriveAccess,
  homeFor,
  homeForProfile,
  isDevAccount,
  viewModeFor,
  type Department,
  type ProfileRole,
  type ViewMode,
} from '@/lib/utils/access';
import { DEV_VIEW_COOKIE, devViewFor, parseDevView, routeDepartment } from '@/lib/utils/navigation';

/** Clave de la última pantalla de cada departamento (más el departamento) en sessionStorage. */
const LAST_SCREEN_KEY = 'phsport:ultima:';

const STORAGE_KEY = 'phsport:view-as';

interface ViewAsState {
  mode: 'real' | 'designer';
  designerId: string | null;
  designerName: string | null;
  /** Roles reales de la persona simulada: la simulación enseña SU cara, no una inventada. */
  designerRoles: ProfileRole[];
}

interface ViewAsContextValue {
  /** La cuenta real es dev (is_dev en Supabase) y es de la agencia. */
  isDev: boolean;
  /** Hay una simulación activa. */
  simulating: boolean;
  simulatedDesignerId: string | null;
  simulatedDesignerName: string | null;
  enterDesignerView: (designer: Designer) => void;
  exitToManager: () => void;
  /** Rol con el que trabaja la cuenta dev (página Debug). Nulo: acceso total. */
  testRole: ProfileRole | null;
  /** Lo guarda en la base y recarga la app en la entrada de ese rol. */
  chooseTestRole: (role: ProfileRole | null) => Promise<void>;
  /**
   * Vista con la que trabaja la cuenta dev con acceso total: qué departamento
   * tiene delante. Nula para cualquier otra cuenta y probando un rol.
   */
  devView: Department | null;
  /** Cambia de vista y lleva a su pantalla de entrada. */
  chooseDevView: (view: Department) => void;
  /** Identidad REAL (para el menú de cuenta y la píldora). */
  realName: string | null;
  /** Nombre corto real (display_name) para el día a día. */
  realDisplayName: string | null;
  realEmail: string | null;
  realProfile: Profile | null;
  realViewMode: ViewMode;
  realAvatarUrl: string | null;
}

const ViewAsContext = createContext<ViewAsContextValue>({
  isDev: false,
  simulating: false,
  simulatedDesignerId: null,
  simulatedDesignerName: null,
  enterDesignerView: () => {},
  exitToManager: () => {},
  testRole: null,
  chooseTestRole: async () => {},
  devView: null,
  chooseDevView: () => {},
  realName: null,
  realDisplayName: null,
  realEmail: null,
  realProfile: null,
  realViewMode: 'designer',
  realAvatarUrl: null,
});

const REAL: ViewAsState = { mode: 'real', designerId: null, designerName: null, designerRoles: [] };

export function ViewAsProvider({ children }: { children: React.ReactNode }) {
  // useAuth() aquí resuelve al AuthProvider de la raíz => identidad REAL.
  const auth = useAuth();
  const realUser = auth.user;
  const realProfile = auth.profile;

  const isDev = isDevAccount(realProfile);

  const [state, setState] = useState<ViewAsState>(REAL);

  // Cargar estado persistido (solo cliente, tras montar para evitar mismatch SSR).
  useEffect(() => {
    if (typeof window === 'undefined') return;
    try {
      const raw = window.localStorage.getItem(STORAGE_KEY);
      if (!raw) return;
      const parsed = JSON.parse(raw) as Partial<ViewAsState>;
      if (parsed && (parsed.mode === 'real' || parsed.mode === 'designer')) {
        setState({ ...REAL, ...parsed, designerRoles: parsed.designerRoles ?? [] });
      }
    } catch {
      // storage corrupto: ignorar
    }
  }, []);

  // Persistir cambios — solo para cuentas dev (no ensuciar el storage del resto).
  useEffect(() => {
    if (typeof window === 'undefined' || !isDev) return;
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  }, [state, isDev]);

  const enterDesignerView = useCallback((designer: Designer) => {
    setState({
      mode: 'designer',
      designerId: designer.id,
      designerName: designer.displayName,
      designerRoles: designer.roles,
    });
  }, []);

  const exitToManager = useCallback(() => {
    setState(REAL);
  }, []);

  const testRole = isDev ? (realProfile?.dev_role ?? null) : null;

  // Vista de trabajo (navigation.ts, `DEV_VIEW_COOKIE`): la de la cuenta de desarrollador
  // y la de quien está en dos departamentos. Sigue a la pantalla: en
  // una de creativo es Creativo, en el campograma es Agentes, y eso se guarda. Solo
  // en las comunes (Ajustes, Ayuda) se usa lo guardado. Derivarla de la ruta hace
  // que el servidor y el navegador pinten lo mismo sin leer la cookie al pintar.
  const pathname = usePathname() ?? '';
  const router = useRouter();
  const [storedView, setStoredView] = useState<Department>('creativo');
  const routeView = routeDepartment(pathname);

  const saveView = useCallback((view: Department) => {
    setStoredView(view);
    document.cookie = `${DEV_VIEW_COOKIE}=${view}; path=/; max-age=31536000; samesite=lax`;
  }, []);

  useEffect(() => {
    const raw = document.cookie
      .split('; ')
      .find((c) => c.startsWith(`${DEV_VIEW_COOKIE}=`))
      ?.split('=')[1];
    setStoredView(parseDevView(raw));
  }, []);

  const devView = devViewFor(realProfile, routeView ?? storedView);

  useEffect(() => {
    if (devView && routeView && routeView !== storedView) saveView(routeView);
  }, [devView, routeView, storedView, saveView]);

  // La última pantalla de cada departamento, por pestaña del navegador: al volver a uno
  // se sigue donde se estaba (en la Lista, en la ficha de un club) y no en su entrada.
  useEffect(() => {
    if (!devView || !routeView) return;
    try {
      sessionStorage.setItem(`${LAST_SCREEN_KEY}${routeView}`, pathname + window.location.search);
    } catch {
      /* sin sessionStorage se vuelve a la entrada del departamento */
    }
  }, [devView, routeView, pathname]);

  const chooseDevView = useCallback(
    (view: Department) => {
      saveView(view);
      let last: string | null = null;
      try {
        last = sessionStorage.getItem(`${LAST_SCREEN_KEY}${view}`);
      } catch {
        /* sin sessionStorage, la entrada */
      }
      // Solo una pantalla de ese departamento: lo guardado viene de esta misma pestaña,
      // pero se comprueba igual antes de navegar a ello.
      const target = last && last.startsWith('/') && routeDepartment(last.split('?')[0]) === view ? last : null;
      router.push(target ?? homeForProfile(realProfile, view));
    },
    [saveView, router, realProfile]
  );

  const chooseTestRole = useCallback(
    async (role: ProfileRole | null) => {
      const { error } = await createClient().rpc('set_dev_role', { p_role_id: role?.id ?? null });
      if (error) throw error;
      // Recarga entera: lo guardado en caché es de la cara anterior, y la persona que
      // se estuviera viendo no tiene sentido con otro rol.
      window.localStorage.removeItem(STORAGE_KEY);
      clearSwrCache();
      window.location.href = homeFor(
        viewModeFor({ kind: 'AGENCIA', is_dev: true, roles: realProfile?.roles ?? [], dev_role: role })
      );
    },
    [realProfile?.roles]
  );

  // Solo dev puede simular; en cualquier otro caso, identidad real. Tampoco probando
  // un rol: la base le negaría los datos de esa persona y parecería un fallo.
  const simulating = isDev && !testRole && state.mode === 'designer' && !!state.designerId;

  // Identidad EFECTIVA inyectada en el AuthContext para todos los consumidores.
  // Es un disfraz de solo frontend: servidor y RLS siguen viendo la cuenta real.
  const effectiveAuth = useMemo(() => {
    if (!simulating || !realUser) return auth;
    const profile: Profile = {
      id: state.designerId!,
      given_name: state.designerName ?? 'Diseñador',
      family_name: null,
      alias: null,
      full_name: state.designerName ?? 'Diseñador',
      display_name: state.designerName ?? 'Diseñador',
      kind: 'AGENCIA',
      roles: state.designerRoles,
      avatar_url: undefined,
    };
    return {
      ...auth,
      user: { ...realUser, id: state.designerId! },
      profile,
      access: deriveAccess(profile),
    };
  }, [auth, simulating, realUser, state.designerId, state.designerName, state.designerRoles]);

  const viewAsValue = useMemo<ViewAsContextValue>(
    () => ({
      isDev,
      simulating,
      simulatedDesignerId: simulating ? state.designerId : null,
      simulatedDesignerName: simulating ? state.designerName : null,
      enterDesignerView,
      exitToManager,
      testRole,
      chooseTestRole,
      // Viendo la app como una persona, manda la cara de esa persona.
      devView: simulating ? null : devView,
      chooseDevView,
      realName: realProfile?.full_name ?? null,
      realDisplayName: realProfile?.display_name ?? null,
      realEmail: realUser?.email ?? null,
      realProfile,
      realViewMode: viewModeFor(realProfile),
      realAvatarUrl: realProfile?.avatar_url ?? null,
    }),
    [isDev, simulating, state.designerId, state.designerName, enterDesignerView, exitToManager, testRole, chooseTestRole, devView, chooseDevView, realProfile, realUser?.email]
  );

  return (
    <AuthContext.Provider value={effectiveAuth}>
      <ViewAsContext.Provider value={viewAsValue}>{children}</ViewAsContext.Provider>
    </AuthContext.Provider>
  );
}

export const useViewAs = () => useContext(ViewAsContext);
