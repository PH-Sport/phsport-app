'use client';

/**
 * MobileTabBar — navegación inferior para móvil (<md) + acción de crear.
 *
 * Píldora de pestañas flotante y, separado a su derecha (zona del pulgar), el
 * círculo de acción — como Apple Music (buscar), Fitness o Teléfono (teclado).
 *
 * Es el `BottomNav` de Mochi en su variante `bubble`, la «burbuja blanca» que eligió
 * Mario: la píldora es blanca, con el filo y la sombra de las tarjetas, y la pestaña
 * en la que estás es otra burbuja blanca que se levanta solo con sombra. Como blanco
 * sobre blanco no se distingue por color, la marcan el icono en el acento hondo (3:1
 * sobre blanco) y la etiqueta en negro y negrita frente al gris de las demás. El «+»
 * va en el mismo acento hondo: es lo único relleno de color en la barra. Los blancos
 * y las medidas que aprobó Mario se los pone `.tab-bar`, en `app/globals.css`.
 *
 * La burbuja se mueve sola y solo en horizontal. Con un `layoutId` de framer-motion, que
 * guarda la posición dentro del documento, cruzaba en diagonal al cambiar de pestaña
 * desde una página desplazada: no vuelvas a él.
 *
 * Crear aquí es GLOBAL: abre el diálogo desde cualquier sección y revalida
 * las listas de diseños vivas vía SWR. En escritorio nada de esto existe:
 * allí mandan la sidebar y los botones de página.
 *
 * Nota PWA: hoy se muestra en cualquier viewport móvil (probable en Vercel
 * Preview). Si se prefiere solo en la app instalada, gatear con
 * `@media (display-mode: standalone)`.
 */

import { createContext, useContext, useEffect, useMemo, useRef, useState, type ComponentProps } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useSWRConfig } from 'swr';
import { Plus } from 'lucide-react';
import { BottomNav, MorphBox } from 'mochi-ui';
import { useAuth } from '@/lib/auth/auth-context';
import { useViewAs } from '@/lib/auth/view-as-context';
import { CreateDesignDialog } from '@/components/features/designs/dialogs/create-design-dialog';
import { viewModeFor } from '@/lib/utils/access';
import { activeNavHref, showsCreative } from '@/lib/utils/navigation';
import { NEW_PLAYER_EVENT } from '@/components/features/campograma/campograma-context';
import { buildNavItems } from './app-sidebar';
import { reviewBadge } from '@/lib/utils/review';
import { useReviewCount } from '@/lib/hooks/use-review-count';

/** Lo que cada enlace necesita de la barra: Mochi solo deja elegir con qué se pinta. */
const TabContext = createContext<{ routeHref?: string; onPick: (href: string) => void }>({ onPick: () => {} });

/**
 * El enlace de cada pestaña. Fuera de `MobileTabBar` a propósito: definido dentro sería
 * un componente nuevo en cada pintado y los enlaces se montarían otra vez.
 *
 * `aria-current` sigue a la ruta y no al dedo: Mochi se lo pondría a la pestaña tocada,
 * y un lector de pantalla diría «página actual» antes de que la página llegue.
 */
function TabLink({ href, ...props }: ComponentProps<typeof Link>) {
  const { routeHref, onPick } = useContext(TabContext);
  return (
    <Link
      {...props}
      href={href}
      aria-current={href === routeHref ? 'page' : undefined}
      onClick={() => onPick(String(href))}
    />
  );
}

export function MobileTabBar() {
  const { profile, access } = useAuth();
  const pathname = usePathname() ?? '';
  const { mutate } = useSWRConfig();
  const reviewCount = useReviewCount();

  // Destino tocado, antes de que Next termine de navegar: la pastilla no
  // espera a la ruta. Sin esto arranca tarde y el gesto se siente perezoso.
  const [pendingHref, setPendingHref] = useState<string | null>(null);

  const [createOpen, setCreateOpen] = useState(false);
  // El diálogo no se monta hasta el primer uso: evita cargar diseñadores
  // (useDesigners) en cada página para quien nunca toca el «+».
  const [createMounted, setCreateMounted] = useState(false);

  // Solo las secciones principales: Ajustes ya vive en el dropdown del perfil.
  const { devView } = useViewAs();
  const items = buildNavItems(viewModeFor(profile), access, devView);
  // Crear diseños es de creativo: a un agente el «+» le abriría un diálogo
  // que la base no le deja usar. En el campograma, el «+» da de alta un jugador,
  // y eso es de quien puede editar la cartera.
  const onCampograma = pathname === '/campograma' || pathname.startsWith('/campograma/');
  const createsPlayer = onCampograma && access.can('editar_campograma');
  // En la vista Agentes de la cuenta de desarrollador, fuera del campograma (Ajustes,
  // Ayuda), el «+» de diseños no pinta nada: esa vista no tiene diseños delante.
  const canCreateDesigns = !onCampograma && showsCreative(access) && devView !== 'agentes';

  // La ruta manda en cuanto llega; hasta entonces manda el dedo.
  const routeHref = activeNavHref(
    items.map(({ href }) => href),
    pathname
  );
  const tabs = useMemo(() => ({ routeHref, onPick: setPendingHref }), [routeHref]);

  // Cualquier cambio de ruta suelta el optimismo y devuelve el mando a la
  // realidad — tanto si llegamos al destino tocado como si acabamos en otro.
  const prevPathname = useRef(pathname);
  useEffect(() => {
    if (prevPathname.current === pathname) return;
    prevPathname.current = pathname;
    setPendingHref(null);
  }, [pathname]);

  const openCreate = () => {
    setCreateMounted(true);
    setCreateOpen(true);
  };

  // Crear es global: revalida cualquier lista de diseños viva (la de la página
  // actual incluida) sin depender del mutate local de cada página.
  const revalidateDesigns = () =>
    mutate(
      (key) =>
        (typeof key === 'string' && key.startsWith('/api/designs')) ||
        (Array.isArray(key) && key[0] === 'team-data')
    );

  return (
    <>
      {/* Fundido inferior — el otro extremo del scroll edge effect de la cabecera.
          La barra flota, así que el contenido le pasa por detrás y asomaba nítido
          y cortado a media altura en el hueco que queda hasta el borde. Esta capa
          lo desvanece contra el fondo antes de que llegue ahí.

          Va de opaco a transparente con la parada intermedia al 50%: la mitad de
          abajo (la que cubre la barra y el home indicator) tapa del todo, y solo
          el tramo de arriba difumina. Un degradado de dos paradas a esta altura
          se nota como una banda gris sobre el contenido.

          `background` y no `card`: es el fondo de la página lo que hay detrás.
          Como es un token, sirve igual en claro y en oscuro. */}
      <div
        aria-hidden
        className="pointer-events-none fixed inset-x-0 bottom-0 z-30 h-[calc(env(safe-area-inset-bottom)+6.5rem)] bg-gradient-to-t from-background via-background to-transparent md:hidden"
      />
      {/* La colocación es nuestra (`inline`): la fija de Mochi va por encima de casi todo
          (capa 900) y suma la zona segura del iPhone al margen en vez de absorberlo, así
          que la barra subiría y el fundido de arriba se quedaría corto. */}
      <div className="fixed inset-x-3 bottom-[max(0.75rem,env(safe-area-inset-bottom))] z-40 md:hidden">
        <TabContext.Provider value={tabs}>
          <BottomNav
            className="tab-bar"
            variant="bubble"
            placement="inline"
            aria-label="Navegación principal"
            as={TabLink}
            // En una pantalla que no es ninguna pestaña (Ajustes, Ayuda), ninguna.
            current={pendingHref ?? routeHref}
            items={items.map(({ href, label, icon: Icon }) => ({
              href,
              label,
              icon: <Icon aria-hidden />,
              ...(href === '/revision' && { count: reviewCount, countLabel: reviewBadge(reviewCount)?.label }),
            }))}
            action={
              // Acción separada: el CTA primario de la app. `MorphBox` y no `Button`: es la
              // misma forma, pero a la altura de la píldora (64 px; `Button` llega a 56).
              (canCreateDesigns || createsPlayer) && (
                <MorphBox
                  as="button"
                  type="button"
                  tone="accent"
                  contentKey="create"
                  width={64}
                  height={64}
                  pressScale={0.965}
                  onClick={createsPlayer ? () => window.dispatchEvent(new Event(NEW_PLAYER_EVENT)) : openCreate}
                  aria-label={createsPlayer ? 'Nuevo jugador' : 'Crear diseños'}
                >
                  <Plus className="h-6 w-6" aria-hidden />
                </MorphBox>
              )
            }
          />
        </TabContext.Provider>
      </div>

      {createMounted && (
        <CreateDesignDialog
          open={createOpen}
          onOpenChange={setCreateOpen}
          onDesignCreated={revalidateDesigns}
        />
      )}
    </>
  );
}
