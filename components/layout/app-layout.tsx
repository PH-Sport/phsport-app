'use client';

import { useEffect, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import { springs, useSprings } from 'mochi-ui/motion';
import { useAuth } from '@/lib/auth/auth-context';
import { useHydrated } from '@/lib/hooks/use-hydrated';
import { AppSidebar, SidebarProvider, useSidebar } from './app-sidebar';
import { MobileTabBar } from './mobile-tab-bar';
import { PageTitleProvider } from './page-title-context';
import { Header } from './header';
import { RouteSkeleton } from './route-skeleton';
import { ViewAsPill } from './view-as-pill';

interface AppLayoutProps {
  children: React.ReactNode;
  /** Barra lateral abierta o plegada, leída de la cookie en el servidor. */
  sidebarExpanded?: boolean;
  /** Lo que medía «Avisos» en Inicio la última vez, también de su cookie. */
  homeAlertsHeight?: number;
}

export function AppLayout({ children, sidebarExpanded, homeAlertsHeight }: AppLayoutProps) {
  const { status } = useAuth();
  const router = useRouter();
  const hydrated = useHydrated();

  useEffect(() => {
    if (status === 'UNAUTHENTICATED') router.push('/login');
  }, [status, router]);

  if (status !== 'AUTHENTICATED') {
    return (
      <div className="flex min-h-svh items-center justify-center bg-background">
        <div
          className="h-6 w-6 animate-spin rounded-full border-2 border-muted-foreground/30 border-t-foreground"
          aria-label="Cargando"
        />
      </div>
    );
  }

  return (
    <SidebarProvider defaultExpanded={sidebarExpanded}>
      {/* Abarca Header y contenido: el <h1> de la página publica aquí si ha
          pasado bajo la barra, y el Header lo lee. */}
      <PageTitleProvider>
        <a
          href="#main-content"
          className="sr-only focus:not-sr-only focus:absolute focus:left-4 focus:top-4 focus:z-50 focus:rounded-md focus:bg-primary focus:px-4 focus:py-2 focus:text-primary-foreground focus:shadow-lg focus:outline-none focus:ring-2 focus:ring-primary focus:ring-offset-2"
        >
          Saltar al contenido principal
        </a>
        <AppSidebar />
        {/* Sin franja en el ordenador, el aviso de «ver como» o de rol de prueba (solo
            la cuenta de desarrollador) flota arriba a la derecha. Va fuera de MainArea a
            propósito: se mueve con la barra, y un ancestro animado puede hacer que `fixed`
            deje de referirse a la pantalla (ver la regla de cabecera y PWA). */}
        <div className="pointer-events-none fixed right-4 top-4 z-30 hidden md:block">
          <div className="pointer-events-auto">
            <ViewAsPill />
          </div>
        </div>
        {/* El shell se renderiza en SSR; el contenido de datos (SWR persistido,
            solo-cliente) se difiere a la hidratación para evitar mismatches. Hasta
            entonces, el esqueleto de la pantalla, que sí puede salir del servidor. */}
        <MainArea>{hydrated ? children : <RouteSkeleton homeAlertsHeight={homeAlertsHeight} />}</MainArea>
        {/* Navegación móvil: tab bar inferior flotante (en escritorio no existe). */}
        <MobileTabBar />
      </PageTitleProvider>
    </SidebarProvider>
  );
}

function MainArea({ children }: { children: React.ReactNode }) {
  const { contentPadLeft, isMobile } = useSidebar();
  const area = useRef<HTMLDivElement>(null);
  const [initial] = useState({ paddingLeft: contentPadLeft });
  // El mismo muelle que la placa (`AppSidebar`): los dos bordes van juntos.
  useSprings(
    { pad: contentPadLeft },
    springs.morph,
    ({ pad }) => {
      if (area.current) area.current.style.paddingLeft = `${pad.toFixed(2)}px`;
    },
    { immediate: isMobile }
  );
  return (
    <div
      ref={area}
      style={initial}
      // El `!` no sobra: el hueco de la barra lo pone el muelle en línea, y
      // en el móvil hay que ganarle desde el primer fotograma. La app solo sabe
      // que es un móvil tras arrancar, y hasta entonces el contenido salía 248 px
      // a la derecha y entraba deslizándose (F2.16).
      className="min-h-svh max-md:!pl-0"
    >
      <Header />
      <main id="main-content">
        {children}
      </main>
    </div>
  );
}
