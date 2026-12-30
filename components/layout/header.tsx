'use client';

import { usePathname } from 'next/navigation';
import { UserMenu } from './user-menu';
import { NotificationsDropdown } from './notifications-dropdown';
import { ViewAsPill } from './view-as-pill';
import { usePageTitleCollapsed } from './page-title-context';
import { useViewAs } from '@/lib/auth/view-as-context';
import { sectionLabelFor } from '@/lib/ui/section-label';
import { cn } from '@/lib/utils';

export function Header() {
  const pathname = usePathname() ?? '';
  const sectionLabel = sectionLabelFor(pathname);
  // Móvil: la barra empieza desnuda y recoge el testigo del título grande al
  // desplazar. Escritorio: nada de esto aplica — rótulo y línea, siempre, como
  // antes de la fase 1.5. De ahí las contrapartes md: de ambas transiciones.
  const collapsed = usePageTitleCollapsed();
  // «Viendo como…» o un rol de prueba: solo la cuenta de desarrollador.
  const { simulating, testRole } = useViewAs();
  const notice = simulating || testRole !== null;

  return (
    <header
      className={cn(
        'z-30 border-b pl-[env(safe-area-inset-left)] pr-[env(safe-area-inset-right)]',
        !notice && 'pt-[env(safe-area-inset-top)]',
        // Móvil: flota sobre el contenido en vez de reservarle 56px de alto. Con
        // el título grande a la vista, la mitad izquierda de esta barra está
        // vacía, así que ocupar esa franja salía caro donde menos sobra.
        //
        // Se consigue con sticky + margen negativo, NO con `fixed`. `fixed` fue
        // el primer intento y se portó mal en iPhone: el contenido se le colaba
        // por debajo mientras en Chrome se veía perfecto. La barra cuelga de
        // MainArea, que se mueve con la barra lateral; un ancestro animado
        // puede establecer containing block (le basta will-change: transform), y
        // entonces `fixed` deja de referirse al viewport — con WebKit y Blink
        // resolviéndolo distinto. `sticky` no depende de eso.
        //
        // El -mb-14 se come los 56px de la fila de controles pero NO la
        // safe-area, que el propio header sigue reservando: así el contenido
        // sube hasta el borde de la barra sin meterse bajo el notch.
        'sticky top-0 -mb-14',
        // En el ordenador no hay franja (Mario, P2.5 de la auditoría de cierre,
        // 2026-12-04): solo repetía el nombre de la sección. La campana y la foto
        // viven en la barra lateral, y el aviso de «ver como» flota arriba a la
        // derecha (`MainArea`, en app-layout.tsx).
        'md:hidden',
        // Scroll edge effect: arriba del todo va desnuda del todo — sin fondo ni
        // línea — y al desplazar recoge ambos, que es lo que mantiene legible el
        // contenido cuando le pasa por debajo.
        //
        // En móvil el fondo tapa de verdad: el título grande pasa justo por detrás
        // del rótulo de sección, y con el 90% + 4px de desenfoque de antes se leía
        // el fantasma de uno bajo el otro. En md+ el título queda mucho más abajo y
        // nunca llega a cruzarse, así que allí se conserva el cristal esmerilado.
        //
        // El 0.99 NO es un descuido. Safari 26 trata una capa posicionada con
        // fondo EXACTAMENTE opaco como relleno simple y la recorta en el borde de
        // su barra flotante; por debajo de alpha 1 pasa por el compositor y se
        // pinta entera. Ya no dependemos de ello —esto es sticky, no fixed— pero
        // ese 1% de transparencia es invisible y sale gratis, así que se queda
        // como red de seguridad. https://1ar.io/updates/safari-26-liquid-glass-web/
        'transition-colors duration-fade ease-fade md:border-border md:bg-background/90 md:backdrop-blur-sm',
        //
        // Y el 2 % de abajo tampoco. iOS 26 (app instalada) mira el elemento
        // pegado al borde superior y lee su fondo: si es transparente, aplica
        // un velo de cristal que desenfoca los primeros ~24 px (la burbuja del
        // avatar salía «borrosa»); con cualquier fondo, aunque sea al 30 %, usa
        // borde duro. Un hilo de 1 px aparte no le sirvió: mira a la cabecera.
        // Al 2 % del color de la página es invisible —el título se sigue viendo
        // a través— pero para iOS ya «tiene fondo». Medido con Mario, 2026-09-21.
        collapsed ? 'border-border bg-background/[0.99]' : 'border-transparent bg-background/[0.02]'
      )}
    >
      {/* Su aviso va en una franja propia y no junto a la campana: ahí pisaba el título
          (F2.13), que solo deja sitio a los dos botones. Esta sí ocupa su alto —el margen
          negativo de arriba descuenta solo la fila de 56 px— y lleva fondo, porque el
          título le pasa por detrás al desplazar. */}
      {notice && (
        <div className="flex justify-center bg-background/[0.99] px-3 pt-[calc(env(safe-area-inset-top)+0.5rem)]">
          <ViewAsPill />
        </div>
      )}
      {/* Móvil: 56px de alto — aire para los controles de 44px (como las apps nativas). */}
      <div className="flex h-14 items-center justify-between gap-2 px-3 md:h-12 md:gap-4 md:px-6">
        <div className="flex min-w-0 items-center gap-2 md:gap-3">
          {/* Móvil: sin hamburguesa — la navegación vive en la MobileTabBar inferior. */}
          <span
            aria-hidden={!collapsed}
            className={cn(
              'truncate text-eyebrow text-muted-foreground',
              'transition-[opacity,transform] duration-fade ease-fade md:translate-y-0 md:opacity-100',
              collapsed ? 'translate-y-0 opacity-100' : 'translate-y-1 opacity-0'
            )}
          >
            {sectionLabel}
          </span>
        </div>

        <div className="flex shrink-0 items-center gap-2">
          {/* Ni el rol ni el tema van aquí: viven en el menú de perfil. */}
          <NotificationsDropdown />
          <UserMenu />
        </div>
      </div>
    </header>
  );
}
