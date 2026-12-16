'use client';

/**
 * MobileTabBar — navegación inferior para móvil (<md) + acción de crear.
 *
 * Píldora de pestañas flotante y, separado a su derecha (zona del pulgar), el
 * círculo de acción — como Apple Music (buscar), Fitness o Teléfono (teclado).
 *
 * Desde el 2026-12-01 (fase B del plan de Mochi) es la «burbuja blanca» que eligió
 * Mario en el lienzo: la píldora es blanca, con el filo y la sombra de las
 * tarjetas, y la pestaña en la que estás es otra burbuja blanca que se levanta
 * solo con sombra. Como blanco sobre blanco no se distingue por color, la marcan
 * el icono en el acento hondo (3:1 sobre blanco) y la etiqueta en negro y negrita
 * frente al gris de las demás. El «+» va en el mismo acento hondo: es lo único
 * relleno de color en la barra. Mochi 0.5.0 traerá esta pieza; hasta entonces es
 * de la app.
 *
 * Crear aquí es GLOBAL: abre el diálogo desde cualquier sección y revalida
 * las listas de diseños vivas vía SWR. En escritorio nada de esto existe:
 * allí mandan la sidebar y los botones de página.
 *
 * Nota PWA: hoy se muestra en cualquier viewport móvil (probable en Vercel
 * Preview). Si se prefiere solo en la app instalada, gatear con
 * `@media (display-mode: standalone)`.
 */

import { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { motion } from 'framer-motion';
import { useSWRConfig } from 'swr';
import { Plus } from 'lucide-react';
import { SPRINGS } from '@/components/ui/animations';
import { useAuth } from '@/lib/auth/auth-context';
import { useViewAs } from '@/lib/auth/view-as-context';
import { CreateDesignDialog } from '@/components/features/designs/dialogs/create-design-dialog';
import { viewModeFor } from '@/lib/utils/access';
import { activeNavHref, showsCreative } from '@/lib/utils/navigation';
import { NEW_PLAYER_EVENT } from '@/components/features/campograma/campograma-context';
import { buildNavItems } from './app-sidebar';
import { NavCount } from './nav-count';
import { useReviewCount } from '@/lib/hooks/use-review-count';
import { cn } from '@/lib/utils';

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
  // y eso es de Agentes.
  const onCampograma = pathname === '/campograma' || pathname.startsWith('/campograma/');
  const createsPlayer = onCampograma && access.inDepartment('agentes');
  // En la vista Agentes de la cuenta de desarrollador, fuera del campograma (Ajustes,
  // Ayuda), el «+» de diseños no pinta nada: esa vista no tiene diseños delante.
  const canCreateDesigns = !onCampograma && showsCreative(access) && devView !== 'agentes';

  // La ruta manda en cuanto llega; hasta entonces manda el dedo.
  const routeHref = activeNavHref(
    items.map(({ href }) => href),
    pathname
  );
  const shownHref = pendingHref ?? routeHref;
  // Posición de la pastilla, en celdas. En una pantalla que no es ninguna pestaña
  // (Ajustes, Ayuda) no se marca ninguna: antes caía en la primera y parecía que
  // estabas en Inicio. La pastilla se apaga, pero recuerda dónde estaba para volver
  // a salir desde ahí.
  const foundIndex = items.findIndex(({ href }) => href === shownHref);
  const lastIndex = useRef(0);
  useEffect(() => {
    if (foundIndex >= 0) lastIndex.current = foundIndex;
  }, [foundIndex]);
  const activeIndex = foundIndex >= 0 ? foundIndex : lastIndex.current;
  const pillVisible = foundIndex >= 0;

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
      <div className="fixed inset-x-3 bottom-[max(0.75rem,env(safe-area-inset-bottom))] z-40 flex items-center gap-2.5 md:hidden">
        <nav
          aria-label="Navegación principal"
          className="h-16 min-w-0 flex-1 rounded-full border border-border bg-card p-1.5 shadow-overlay"
        >
          <ul
            className="relative grid h-full"
            style={{ gridTemplateColumns: `repeat(${items.length}, minmax(0, 1fr))` }}
          >
            {/* La pastilla NO se monta y desmonta entre pestañas: es una sola,
                fuera de las celdas, que se desplaza con su propio transform.
                Con layoutId, framer guardaba su posición en coordenadas de
                documento; al navegar, el scroll volvía a 0 y la pastilla
                recorría esa diferencia — de ahí la diagonal. Un transform
                propio no depende de medida alguna, así que es inmune. */}
            <motion.span
              aria-hidden
              initial={false}
              animate={{ x: `${activeIndex * 100}%`, opacity: pillVisible ? 1 : 0 }}
              transition={SPRINGS.smooth}
              // El ancho sale del número real de secciones, no de un w-1/3
              // fijo: si algún día son dos o cuatro, la pastilla sigue casando.
              style={{ width: `${100 / items.length}%` }}
              className="pointer-events-none absolute inset-y-0 left-0"
            >
              {/* En oscuro la sombra no se ve sobre el carbón: la burbuja se aclara un
                  punto para levantarse. */}
              <span className="block h-full w-full rounded-full border border-black/[0.06] bg-card shadow-bubble dark:border-white/[0.06] dark:bg-sidebar-hover dark:shadow-none" />
            </motion.span>

            {items.map(({ href, label, icon: Icon }) => {
              const active = href === routeHref;
              const shown = shownHref === href;
              return (
                <li key={href}>
                  <Link
                    href={href}
                    onClick={() => setPendingHref(href)}
                    aria-current={active ? 'page' : undefined}
                    className={cn(
                      'relative flex h-full flex-col items-center justify-center gap-0.5 rounded-full outline-none transition-colors duration-200',
                      'focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-inset',
                      shown ? 'text-foreground' : 'text-muted-foreground'
                    )}
                  >
                    <Icon
                      className={cn('relative z-10 h-5 w-5 transition-colors duration-200', shown && 'text-primary-deep')}
                      aria-hidden
                    />
                    <span
                      className={cn(
                        'relative z-10 text-[11px]',
                        shown ? 'font-semibold' : 'font-medium'
                      )}
                    >
                      {label}
                    </span>
                    {href === '/revision' && <NavCount count={reviewCount} className="absolute left-1/2 top-0 ml-2" />}
                  </Link>
                </li>
              );
            })}
          </ul>
        </nav>

        {/* Acción separada (trailing) — el CTA primario de la app. Redonda y de la
            misma altura que la píldora: pieza de la misma familia, no un círculo
            ajeno. En el acento hondo: el dorado de siempre se perdería contra el
            blanco (2,3:1). */}
        {(canCreateDesigns || createsPlayer) && (
          <button
            type="button"
            onClick={createsPlayer ? () => window.dispatchEvent(new Event(NEW_PLAYER_EVENT)) : openCreate}
            aria-label={createsPlayer ? 'Nuevo jugador' : 'Crear diseños'}
            className={cn(
              'flex h-16 w-16 shrink-0 items-center justify-center rounded-full bg-primary-deep text-primary-foreground shadow-overlay',
              'outline-none transition-transform duration-200 ease-out-expo active:scale-95',
              'focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2'
            )}
          >
            <Plus className="h-6 w-6" aria-hidden />
          </button>
        )}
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
