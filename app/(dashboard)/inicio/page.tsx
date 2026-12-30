'use client';

import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import { format, startOfWeek, endOfWeek } from 'date-fns';
import { es } from 'date-fns/locale';
import { DashboardPage } from '@/components/ui/dashboard-page';
import { DashboardSkeleton } from '@/components/skeletons/dashboard-skeleton';
import { MyWeekSkeleton } from '@/components/skeletons/my-week-skeleton';
import { Surface } from '@/components/ui/surface';
import { Button } from 'mochi-ui';
import { AlertCircle, RefreshCw } from 'lucide-react';
import { toast } from '@/components/ui/toast';
import { CreateDesignButton } from '@/components/features/designs/dialogs/create-design-button';
import { useAuth } from '@/lib/auth/auth-context';
import { homeFor, viewModeFor } from '@/lib/utils/access';
import { AdminDashboard } from '@/components/features/dashboard/admin-dashboard';
import { DesignDetailSheet } from '@/components/features/designs/design-windows';
import { useDesignSheet } from '@/lib/hooks/use-design-sheet';
import { InstallNotice } from '@/components/pwa/install-prompt';
import { useDashboard } from '@/lib/hooks/use-dashboard';
import { useOutsideDesigners } from '@/lib/hooks/use-designers';
import { useUpcomingWork } from '@/lib/hooks/use-upcoming-work';
import { upcomingLabel } from '@/lib/utils/upcoming-work';
import { PulseDot } from '@/components/ui/pulse-dot';
import {
  fillGreeting,
  getDailyTemplate,
  pickRotatingTemplate,
  GREETING_MAX_CHARS_MOBILE,
} from '@/lib/utils/greeting';
import { useSettledOnce } from '@/lib/hooks/use-settled-once';
import { readHomeAlertsHeight } from '@/lib/utils/home-alerts';
import { useIsMobile } from '@/lib/hooks/use-is-mobile';

// Aplica la rotación del saludo ANTES del primer pintado en cliente (sin flash,
// también en la vuelta en caliente que se salta el skeleton). En server cae a
// useEffect (no-op) para no avisar de useLayoutEffect durante el SSR.
const useIsomorphicLayoutEffect = typeof window !== 'undefined' ? useLayoutEffect : useEffect;

// Última variante mostrada, por pestaña: sobrevive a refresco y a navegar-y-volver.
const GREETING_STORAGE_KEY = 'phsport:greeting:last';

/**
 * Inicio es de quien reparte. Quien recibe diseños lo tiene todo en su Semana (P1.4 de la
 * auditoría de cierre) y aquí no se queda, pero a esta dirección llega a menudo: es la que
 * abren la app instalada y la raíz.
 *
 * Se mira en el navegador y no en el servidor porque «ver como» (apartado Debug) solo
 * existe en el navegador. Y antes de montar la pantalla, para no pedir los diseños de
 * todo el equipo de camino.
 */
export default function InicioPage() {
  const router = useRouter();
  const { profile, access } = useAuth();
  const isDesigner = !!profile && viewModeFor(profile) === 'designer';

  useEffect(() => {
    if (isDesigner) router.replace(homeFor('designer'));
  }, [isDesigner, router]);

  return isDesigner ? <MyWeekSkeleton review={access.review} /> : <Dashboard />;
}

function Dashboard() {
  const { user, profile } = useAuth();
  const { items, isLoading, mutate, error } = useDashboard();
  // Los nombres los usa el dashboard, pero solo se monta cuando el esqueleto se ha
  // ido: pedidos desde aquí salen a la vez que los diseños en vez de después (medido:
  // arrancaban medio segundo tarde). SWR los comparte por clave, así que el dashboard
  // los encuentra ya cargados.
  const { loading: namesLoading } = useOutsideDesigners(items);
  const [assigning, setAssigning] = useState(false);

  // Detalle de diseño al tocar una fila del dashboard (mismo patrón que Equipo).
  const sheet = useDesignSheet();
  const openDetail = sheet.openDesign;

  const weekStart = startOfWeek(new Date(), { weekStartsOn: 1 });
  const weekEnd = endOfWeek(new Date(), { weekStartsOn: 1 });
  const dateRangeLabel = `${format(weekStart, 'd MMM', { locale: es })} – ${format(weekEnd, 'd MMM', { locale: es })}`;

  // Esta pantalla solo mira la semana en curso, así que lo asignado para más
  // adelante no asomaría por ningún lado. La coletilla lo dice de pasada, sin
  // añadir nada nuevo a la pantalla: si no hay cola, el rótulo es el de siempre.
  const upcomingWork = useUpcomingWork();
  const upcoming = upcomingLabel(upcomingWork);


  // Nombre corto (alias || nombre) ya resuelto por la BD; cae al email si no hay perfil aún.
  const firstName = profile?.display_name || (user?.email ? user.email.split('@')[0] : '');
  const isMobile = useIsMobile();

  // Seed determinista (server === cliente) para no romper la hidratación...
  const [template, setTemplate] = useState<string>(getDailyTemplate);

  // En móvil el título comparte franja con la campana y el avatar, así que la
  // rotación descarta los saludos que no caben. Va por ref, no por dependencias:
  // el efecto tiene que correr UNA vez por montaje. Si dependiera de estos
  // valores, el saludo volvería a cambiar cuando el perfil termina de resolver o
  // cuando se gira el móvil, que es justo lo que el efecto evita.
  const fitRef = useRef({ name: firstName, isMobile });
  fitRef.current = { name: firstName, isMobile };

  // ...y al montar en cliente rotamos a otra variante de la franja, evitando la
  // última mostrada. Se repite en cada montaje → cubre refresco y navegar-y-volver.
  useIsomorphicLayoutEffect(() => {
    let last: string | null = null;
    try {
      last = sessionStorage.getItem(GREETING_STORAGE_KEY);
    } catch {
      /* sessionStorage no disponible (incógnito estricto, etc.): rotamos igual */
    }
    const { name, isMobile: enMovil } = fitRef.current;
    const next = pickRotatingTemplate(
      last,
      new Date(),
      Math.random,
      // Sin nombre resuelto todavía medimos contra uno de largo corriente: es
      // preferible pasarse de prudente a elegir un saludo que luego no quepa.
      enMovil ? { name: name || 'Nombre', maxChars: GREETING_MAX_CHARS_MOBILE } : undefined
    );
    setTemplate(next);
    try {
      sessionStorage.setItem(GREETING_STORAGE_KEY, next);
    } catch {
      /* sin memoria entre cargas, pero la rotación sigue funcionando */
    }
  }, []);

  // El nombre se rellena de forma reactiva (auth resuelve después): no re-rola.
  const title = fillGreeting(template, firstName);

  const handleAssign = async () => {
    setAssigning(true);
    try {
      const response = await fetch('/api/designs/assign', {
        method: 'POST',
      });

      if (!response.ok) {
        const err = await response.json();
        throw new Error(err.error || 'No se han podido repartir los diseños');
      }

      const result = await response.json();
      toast.success(result.message || 'Diseños repartidos');
      mutate();
    } catch (err: unknown) {
      toast.error(err instanceof Error ? err.message : 'No se han podido repartir los diseños');
    } finally {
      setAssigning(false);
    }
  };

  // De la carga del equipo sale un aviso (la sobrecarga), y la coletilla del rótulo puede
  // partirlo en dos líneas: si llegan después de los diseños, empujan lo ya pintado. Se
  // las espera, pero no para siempre: son peticiones aparte y pueden fallar o tardar.
  const noDesigns = isLoading && items.length === 0;
  const settled = useSettledOnce(!noDesigns, namesLoading || upcomingWork.loading);
  const showSkeleton = noDesigns || !settled;
  const [alertsHeight] = useState(readHomeAlertsHeight);
  // Sin esto, un fetch caído pintaría un dashboard vacío "sano" (fallo silencioso)
  const showError = Boolean(error) && items.length === 0 && !isLoading;

  return (
    <DashboardPage
      title={title}
      subtitle={
        upcoming ? (
          <>
            Semana del {dateRangeLabel}
            {/* La frase entera no cabe en móvil y partirla dejaba una palabra
                suelta colgando, así que ahí va sola la señal: el mismo punto con
                haz que la campana usa para «tienes algo sin leer». Avisa de que
                hay trabajo detrás, no de cuánto — el detalle queda para el lector
                de pantalla y para el escritorio, donde la frase sí cabe. */}
            <PulseDot label={upcoming} className="ml-2 md:hidden" />
            <span className="hidden md:inline"> · {upcoming}</span>
          </>
        ) : (
          `Semana del ${dateRangeLabel}`
        )
      }
      // En móvil crear vive en el «+» de la tab bar inferior; este botón es de escritorio.
      actions={
        <CreateDesignButton
          onDesignCreated={() => mutate()}
          variant="surface"
          className="hidden md:block"
        />
      }
      loading={showSkeleton}
      skeleton={<DashboardSkeleton alertsHeight={alertsHeight} />}
    >
      {showError ? (
        <Surface className="flex min-h-64 items-center justify-center">
          <div className="flex flex-col items-center gap-4 text-center">
            <div className="flex h-14 w-14 items-center justify-center rounded-full bg-destructive/10">
              <AlertCircle className="h-7 w-7 text-destructive" />
            </div>
            <div className="space-y-1">
              <p className="font-medium text-foreground">No se ha podido cargar</p>
              <p className="max-w-sm text-sm text-muted-foreground">
                Revisa la conexión.
              </p>
            </div>
            <Button variant="surface" icon={<RefreshCw className="h-4 w-4" />} onClick={() => mutate()}>
              Reintentar
            </Button>
          </div>
        </Surface>
      ) : (
        <AdminDashboard
          items={items}
          onAssign={handleAssign}
          assigning={assigning}
          onDesignClick={openDetail}
        />
      )}

      <DesignDetailSheet
        designId={sheet.designId}
        open={sheet.open}
        knownDesign={items.find((d) => d.id === sheet.designId)}
        onOpenChange={sheet.onOpenChange}
        onDesignUpdated={() => mutate()}
      />

      {/* «Instala PHSPORT», una sola vez y en la pantalla de entrada (P2.3); el sitio fijo es Ajustes. */}
      <InstallNotice />
    </DashboardPage>
  );
}
