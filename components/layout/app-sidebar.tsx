'use client';

/**
 * AppSidebar — sidebar flotante PHSPORT (lenguaje del concepto D).
 *
 * Se mueve con los muelles de Mochi: el ancho de la placa con `morph`, el contenido
 * principal con el mismo (ver MainArea en app-layout), y las etiquetas se desvanecen,
 * nunca aparecen ni desaparecen de golpe. La burbuja de la sección activa viaja como la
 * de la píldora del móvil: un borde tira y el otro llega después (`ActiveBubble`).
 *
 * Desde el 2026-12-01 (fase B del plan de Mochi) habla el mismo idioma que la
 * píldora del móvil: placa blanca con el filo y la sombra de las tarjetas, y la
 * sección en la que estás como una burbuja blanca levantada con sombra, con el
 * icono en el acento hondo y la etiqueta en negro y negrita.
 *
 * Uso:
 *   <SidebarProvider>
 *     <AppSidebar />
 *     ...resto del layout (consume `useSidebar()` para el padding reactivo)
 *   </SidebarProvider>
 */

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ComponentType,
  type ReactNode,
} from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import {
  ArrowLeftRight,
  CalendarRange,
  Goal,
  Home,
  List,
  Palette,
  PanelLeftClose,
  PanelLeftOpen,
  ScanEye,
} from 'lucide-react';
import { Tooltip } from 'mochi-ui';
import { springs, useSprings } from 'mochi-ui/motion';
import { Fade } from '@/components/ui/fade';
import { useAuth } from '@/lib/auth/auth-context';
import { viewModeFor, type Department, type ViewMode } from '@/lib/utils/access';
import { useViewAs } from '@/lib/auth/view-as-context';
import { activeNavHref, navKeysFor, SIDEBAR_COOKIE, sidebarShortcut, type NavAccess, type NavKey } from '@/lib/utils/navigation';
import { PhSportMark } from '@/components/layout/ph-sport-mark';
import { NotificationsDropdown } from '@/components/layout/notifications-dropdown';
import { UserMenu } from '@/components/layout/user-menu';
import { cn } from '@/lib/utils';
import { useReviewCount } from '@/lib/hooks/use-review-count';
import { NavCount } from './nav-count';

// ─── Constantes (px, como el concepto D) ─────────────────────
const W_EXPANDED = 224;   // placa expandida
const W_COLLAPSED = 64;   // placa colapsada (solo iconos)
const SIDE_INSET = 12;    // margen de la placa a los bordes (left/top/bottom-3)
const GAP = 12;           // hueco entre placa y contenido
const MOBILE_MAX = 767;   // breakpoint móvil

// ─── Context API ──────────────────────────────────────────────

type SidebarApi = {
  expanded: boolean;
  toggle: () => void;
  isMobile: boolean;
  /** Padding-left (px) que el contenido reserva para esquivar la placa + gap. */
  contentPadLeft: number;
};

const SidebarCtx = createContext<SidebarApi | null>(null);

export function useSidebar(): SidebarApi {
  const ctx = useContext(SidebarCtx);
  if (!ctx) throw new Error('useSidebar() debe usarse dentro de <SidebarProvider>');
  return ctx;
}

export function SidebarProvider({
  children,
  defaultExpanded = true,
}: {
  children: ReactNode;
  defaultExpanded?: boolean;
}) {
  // Abierta o plegada llega ya leída de la cookie por el servidor (el layout del
  // panel): leerla aquí, en un efecto, pintaba la barra abierta y la plegaba
  // después, y el contenido la seguía (F2.9).
  const [expanded, setExpanded] = useState(defaultExpanded);
  const [isMobile, setIsMobile] = useState(false);

  // Track viewport
  useEffect(() => {
    const mq = window.matchMedia(`(max-width: ${MOBILE_MAX}px)`);
    const sync = () => setIsMobile(mq.matches);
    sync();
    mq.addEventListener('change', sync);
    return () => mq.removeEventListener('change', sync);
  }, []);

  const toggle = useCallback(() => {
    // En móvil no hay placa que plegar: la navegación vive en la tab bar inferior.
    if (isMobile) return;
    setExpanded((prev) => {
      const next = !prev;
      document.cookie = `${SIDEBAR_COOKIE}=${next ? '1' : '0'}; path=/; max-age=${60 * 60 * 24 * 365}; samesite=lax`;
      return next;
    });
  }, [isMobile]);

  // Cmd/Ctrl + B
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'b') {
        e.preventDefault();
        toggle();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [toggle]);

  const api = useMemo<SidebarApi>(() => {
    const w = expanded ? W_EXPANDED : W_COLLAPSED;
    return {
      expanded,
      toggle,
      isMobile,
      contentPadLeft: isMobile ? 0 : w + SIDE_INSET + GAP,
    };
  }, [expanded, toggle, isMobile]);

  return <SidebarCtx.Provider value={api}>{children}</SidebarCtx.Provider>;
}

// ─── Configuración de navegación ─────────────────────────────

type NavItem = {
  href: string;
  label: string;
  icon: ComponentType<{ className?: string }>;
};

const NAV_ITEMS: Record<NavKey, (mode: ViewMode) => NavItem> = {
  inicio: () => ({ href: '/inicio', label: 'Inicio', icon: Home }),
  // El equipo (gestión) o lo propio (quien recibe diseños, que no tiene Inicio: ver `navKeysFor`).
  semana: (mode) =>
    mode === 'manager'
      ? { href: '/semana', label: 'Semana', icon: CalendarRange }
      : { href: '/mi-semana', label: 'Semana', icon: CalendarRange },
  disenos: () => ({ href: '/disenos', label: 'Diseños', icon: Palette }),
  // Feed de revisión (migración 056): lo que el equipo tiene pendiente de mirar.
  revision: () => ({ href: '/revision', label: 'Revisión', icon: ScanEye }),
  campo: () => ({ href: '/campograma', label: 'Campo', icon: Goal }),
  lista: () => ({ href: '/campograma/lista', label: 'Lista', icon: List }),
  // Necesidades de clubes, jugadores de fuera y a quién se ofrece (058), junto a la cartera.
  mercado: () => ({ href: '/mercado', label: 'Mercado', icon: ArrowLeftRight }),
};

/** Entradas de navegación por departamento. La tab bar se adapta al número. */
export function buildNavItems(
  mode: ViewMode,
  access: NavAccess,
  devView?: Department | null
): NavItem[] {
  return navKeysFor(access, devView).map((key) => NAV_ITEMS[key](mode));
}

export function isItemActive(pathname: string, href: string): boolean {
  return pathname === href || pathname.startsWith(href + '/');
}

// ─── AppSidebar (entry point) ────────────────────────────────

export function AppSidebar() {
  const { expanded } = useSidebar();
  const { profile, access } = useAuth();
  const { devView } = useViewAs();
  const pathname = usePathname() ?? '';
  const items = buildNavItems(viewModeFor(profile), access, devView);
  const reviewCount = useReviewCount();

  const plate = useRef<HTMLElement>(null);
  const width = expanded ? W_EXPANDED : W_COLLAPSED;
  // El ancho de salida lo pone el servidor; a partir de ahí lo escribe el muelle.
  const [initial] = useState({ width });
  useSprings({ width }, springs.morph, (v) => {
    if (plate.current) plate.current.style.width = `${v.width.toFixed(2)}px`;
  });

  // Solo escritorio (hidden md:flex): en móvil la navegación es la MobileTabBar.
  return (
    <aside
      ref={plate}
      style={initial}
      data-state={expanded ? 'expanded' : 'collapsed'}
      aria-label="Navegación principal"
      className={cn(
        'fixed bottom-3 left-3 top-3 z-30 hidden flex-col overflow-hidden',
        'border border-border bg-card text-sidebar-foreground',
        // 32 px: el radio de las tarjetas, y concéntrico con las filas redondas
        // (20 px de radio + los 12 px de margen de la placa).
        'rounded-surface shadow-raised md:flex'
      )}
    >
      <SidebarBody items={items} pathname={pathname} expanded={expanded} reviewCount={reviewCount} showToggle />
    </aside>
  );
}

// ─── Cuerpo compartido (mobile + desktop) ────────────────────

function SidebarBody({
  items,
  pathname,
  expanded,
  reviewCount,
  onItemClick,
  showToggle,
}: {
  items: NavItem[];
  pathname: string;
  expanded: boolean;
  reviewCount: number | undefined;
  onItemClick?: () => void;
  showToggle: boolean;
}) {
  const activeHref = activeNavHref(
    items.map((i) => i.href),
    pathname
  );
  return (
    <div className="flex h-full flex-col p-3">
      {/* Arriba solo el logo, abierta o plegada: así las secciones no bajan al plegar
          (Mario, 2026-12-18). Plegada, el logo es el botón de expandir. */}
      <SidebarBrand expanded={expanded} onLinkClick={onItemClick} />

      <nav className="relative mt-5 flex flex-1 flex-col gap-1.5" aria-label="Secciones">
        <ActiveBubble index={items.findIndex((item) => item.href === activeHref)} />
        {items.map((item) => (
          <NavRow
            key={item.href}
            item={item}
            active={item.href === activeHref}
            expanded={expanded}
            count={item.href === '/revision' ? reviewCount : undefined}
            onClick={onItemClick}
          />
        ))}
      </nav>

      {/* Abajo, «Avisos» y tu burbuja, en el mismo sitio abierta o plegada. Ajustes y Ayuda
          viven en el menú de la burbuja, como en el móvil (Mario, 2026-12-18). */}
      <div className="flex flex-col gap-1.5 border-t border-sidebar-border/60 pt-3">
        {showToggle && <NotificationsDropdown variant="sidebar" expanded={expanded} />}
        {showToggle && (
          <div className="flex items-center gap-1">
            <div className="min-w-0 flex-1">
              <UserMenu variant="sidebar" expanded={expanded} />
            </div>
            {/* Plegar, a la derecha del perfil. Plegada no cabe: se expande con el logo. */}
            {expanded && <CollapseButton />}
          </div>
        )}
      </div>
    </div>
  );
}

// ─── Marca ───────────────────────────────────────────────────

function SidebarBrand({ expanded, onLinkClick }: { expanded: boolean; onLinkClick?: () => void }) {
  const { toggle } = useSidebar();
  if (!expanded) {
    // Plegada, el logo expande la barra: al pasar el ratón (o con el foco) se vuelve el
    // icono de expandir, como en ChatGPT o Claude (Mario, 2026-12-18). Así no hace falta
    // otro botón que empuje las secciones o se meta entre la campana y la burbuja.
    return (
      <Tooltip content={`Expandir (${toggleShortcut()})`} side="right" offset={20}>
        <button
          type="button"
          onClick={toggle}
          aria-label="Expandir barra lateral"
          className="group flex h-10 w-10 items-center justify-center rounded-full text-sidebar-foreground outline-none transition-colors hover:bg-sidebar-hover focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring"
        >
          <PhSportMark decorative className="h-6 group-hover:hidden group-focus-visible:hidden" />
          <PanelLeftOpen className="hidden h-5 w-5 group-hover:block group-focus-visible:block" aria-hidden />
        </button>
      </Tooltip>
    );
  }
  return (
    <Link
      href="/inicio"
      onClick={onLinkClick}
      aria-label="PHSPORT — Inicio"
      className="flex h-10 items-center overflow-hidden rounded-full outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-inset"
    >
      <span className="flex h-10 w-10 shrink-0 items-center justify-center">
        <PhSportMark decorative className="h-6 text-sidebar-foreground" />
      </span>
      <span className="whitespace-nowrap font-heading text-sm font-semibold tracking-tight text-sidebar-foreground">
        PHSPORT
      </span>
    </Link>
  );
}

// ─── Burbuja de la sección activa ────────────────────────────

/** De una fila a la siguiente y alto de una, en rem: `h-10` y `gap-1.5` de `NavRow`. */
const ROW_STEP = 2.875;
const ROW_HEIGHT = 2.5;

const bubbleStyle = (top: number, bottom: number) => ({
  transform: `translateY(${(top * ROW_STEP).toFixed(4)}rem)`,
  height: `${((bottom - top) * ROW_STEP + ROW_HEIGHT).toFixed(4)}rem`,
});

/**
 * Va detrás de las filas y no dentro de la activa, para poder estirarse entre dos. Su sitio
 * sale del número de fila y no de medir: así ya está puesta en el HTML del servidor.
 */
function ActiveBubble({ index }: { index: number }) {
  const ref = useRef<HTMLSpanElement>(null);
  const shown = index >= 0;
  // En una pantalla que no es de la barra (Ajustes, Ayuda) se desvanece donde estaba, y al
  // volver sale ya en su sitio: no viaja desde uno que no se veía.
  const last = useRef(Math.max(0, index));
  const wasShown = useRef(shown);
  const row = shown ? index : last.current;

  const [initial] = useState({ ...bubbleStyle(row, row), opacity: shown ? 1 : 0 });
  useSprings(
    { top: row, bottom: row },
    (key, from, to) => ((key === 'bottom') === to > from ? springs.lead : springs.trail),
    ({ top, bottom }) => {
      if (ref.current) Object.assign(ref.current.style, bubbleStyle(top, bottom));
    },
    { immediate: shown && !wasShown.current }
  );
  useSprings({ o: shown ? 1 : 0 }, springs.snappy, ({ o }) => {
    if (ref.current) ref.current.style.opacity = Math.min(1, Math.max(0, o)).toFixed(3);
  });
  useEffect(() => {
    if (shown) last.current = index;
    wasShown.current = shown;
  }, [index, shown]);

  return (
    <span
      ref={ref}
      aria-hidden
      style={initial}
      className="pointer-events-none absolute inset-x-0 top-0 rounded-full border border-black/[0.06] bg-card shadow-bubble dark:border-white/[0.06] dark:bg-sidebar-hover dark:shadow-none"
    />
  );
}

// ─── Item ────────────────────────────────────────────────────

function NavRow({
  item,
  active,
  expanded,
  count,
  onClick,
}: {
  item: NavItem;
  active: boolean;
  expanded: boolean;
  count?: number;
  onClick?: () => void;
}) {
  const Icon = item.icon;
  return (
    <Tooltip content={item.label} disabled={expanded} side="right" offset={20}>
    <Link
      // La página entera, no solo su esqueleto: ver `TabLink` en `mobile-tab-bar.tsx`.
      prefetch
      href={item.href}
      onClick={onClick}
      aria-current={active ? 'page' : undefined}
      className={cn(
        // 40 px, y 6 entre filas (`gap-1.5`): de ahí sale el paso de `ActiveBubble`.
        'relative flex h-10 items-center rounded-full px-[10px] outline-none transition-colors',
        'focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-inset',
        active
          ? 'text-foreground'
          : 'text-muted-foreground hover:bg-sidebar-hover hover:text-foreground'
      )}
    >
      <Icon className={cn('relative z-10 h-5 w-5 shrink-0', active && 'text-primary-deep')} aria-hidden />
      <Fade
        show={expanded}
        className={cn(
          'relative z-10 ml-3 truncate whitespace-nowrap text-sm',
          active ? 'font-semibold' : 'font-medium'
        )}
      >
        {item.label}
      </Fade>
      {/* Plegada la barra, el número se sube a la esquina del icono. */}
      <NavCount count={count} className={expanded ? 'relative ml-auto' : 'absolute -right-0.5 -top-0.5'} />
    </Link>
    </Tooltip>
  );
}

// El servidor no sabe en qué teclado se lee; tampoco importa: el globo solo se pinta al
// pasar el ratón, ya en el navegador.
function toggleShortcut() {
  return sidebarShortcut(typeof navigator === 'undefined' ? '' : navigator.userAgent);
}

// ─── Plegar (junto al perfil) ────────────────────────────────

function CollapseButton() {
  const { toggle } = useSidebar();
  return (
    <Tooltip content={`Plegar (${toggleShortcut()})`} side="top">
      <button
        type="button"
        onClick={toggle}
        aria-label="Plegar barra lateral"
        className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full text-muted-foreground outline-none transition-colors hover:bg-sidebar-hover hover:text-foreground focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring"
      >
        <PanelLeftClose className="h-5 w-5" aria-hidden />
      </button>
    </Tooltip>
  );
}
