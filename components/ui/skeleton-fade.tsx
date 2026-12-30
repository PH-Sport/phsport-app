'use client';

import { useEffect, useLayoutEffect, useRef, useState, useSyncExternalStore, type ReactNode, type RefObject } from 'react';
import { cn } from '@/lib/utils';
import { cameFromSystemBack } from '@/lib/utils/system-back';

// En el servidor no hay nada que medir, y `useLayoutEffect` avisa.
const useIsomorphicLayoutEffect = typeof window !== 'undefined' ? useLayoutEffect : useEffect;

/** Lo que tarda en quitarse la silueta que se va: su fundido (`.skeleton-ghost`) y un margen. */
const GHOST_MS = 400;
/** Una que ya se veía de antes: su entrada se da por hecha. */
const LONG_AGO = -60_000;

interface Leaving {
  el: HTMLElement;
  /** La caja de la que colgaba: en una ficha se van varias a la vez, y cada una es de su trozo. */
  home: HTMLElement | null;
  /** La sección que la enseñaba. Una silueta no se funde con otra pantalla: tocando deprisa, o
   *  volviendo atrás, tapaba un instante la que ya estaba lista. */
  path: string;
  /** Desde cuándo hay una silueta a la vista, fuera esta u otra anterior. */
  since: number;
  opacity: string;
  /** Por dónde iba el brillo que la recorre, en milisegundos. */
  shimmer: number;
}

/**
 * Las siluetas que React acaba de quitar. Solo viven lo que dura ese repintado, y las recoge quien
 * se monta en él. Así da igual quién la pusiera (el servidor, el `loading.tsx` de la ruta o la propia
 * página): de una silueta a otra no hay un segundo fundido, y el contenido la releva siempre.
 */
let leaving: Leaving[] = [];

function shimmerAge(el: HTMLElement): number {
  const timing = el.querySelector('.mochi-skeleton')?.getAnimations?.()[0]?.effect?.getComputedTiming();
  return timing ? Number(timing.localTime ?? 0) - Number(timing.delay ?? 0) : 0;
}

const subscribe = () => () => {};
/** Si este trozo venía ya pintado en el HTML del servidor. */
const useFromServer = () =>
  useSyncExternalStore(
    subscribe,
    () => false,
    () => true
  );

/**
 * Envuelve una silueta de carga: entra con un fundido y, cuando llega el contenido, se funde con él
 * (`useSkeletonRelay`). La que venía del servidor no lo lleva al entrar: ya se estaba viendo.
 */
export function SkeletonFade({
  as: Tag = 'div',
  className,
  children,
}: {
  as?: 'div' | 'span';
  className?: string;
  children: ReactNode;
}) {
  const ref = useRef<HTMLElement>(null);
  const serverNow = useFromServer();
  const [fromServer] = useState(serverNow);
  const [plain] = useState(() => fromServer || cameFromSystemBack());

  useIsomorphicLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    const path = window.location.pathname;
    const previous = leaving.find((other) => other.path === path);
    const since = previous?.since ?? (plain ? LONG_AGO : performance.now());
    if (previous) {
      // Sigue por donde iba la anterior, también el brillo.
      el.style.animationDelay = `${since - performance.now()}ms`;
      el.style.setProperty('--skeleton-age', `${-previous.shimmer}ms`);
    }
    // Dentro de una pantalla que ya está entrando, con el fundido de ella basta: los dos juntos la
    // dejaban casi en blanco.
    const entering = el.parentElement?.closest('.content-in')?.getAnimations?.() ?? [];
    if (entering.some((animation) => animation.playState === 'running')) el.style.animation = 'none';
    // Puede quitarse antes de haberse pintado: entonces no hay nada que relevar.
    const home = el.parentElement;
    let seen = fromServer || previous !== undefined;
    const frame = requestAnimationFrame(() => (seen = true));
    return () => {
      cancelAnimationFrame(frame);
      if (!seen) return;
      const { opacity } = getComputedStyle(el);
      leaving.push({ el, home, path, since, opacity, shimmer: shimmerAge(el) });
      queueMicrotask(() => (leaving = []));
    };
  }, [fromServer, plain]);

  return (
    <Tag ref={ref as RefObject<never>} className={cn('skeleton-fade', !plain && 'content-in', className)}>
      {children}
    </Tag>
  );
}

/**
 * El contenido releva a la silueta que acaba de irse: la deja un instante encima, apagándose,
 * mientras él se aclara debajo. `box` es la caja común, con `relative` y `data-relay`; `content`, lo
 * que entra. Cada caja recoge la suya; la que puso la ruta o el servidor, solo quien la espera
 * (`route`): si no, se la quedaría cualquier lista de dentro, que se monta antes.
 */
export function useSkeletonRelay(
  box: RefObject<HTMLElement | null>,
  content: RefObject<HTMLElement | null>,
  ready: boolean,
  route: boolean
) {
  useIsomorphicLayoutEffect(() => {
    if (!ready || !box.current) return;
    const mine =
      leaving.find(({ home }) => home === box.current) ??
      (route
        ? leaving.find(({ home, path }) => !home?.hasAttribute('data-relay') && path === window.location.pathname)
        : undefined);
    if (!mine) return;
    leaving = leaving.filter((other) => other !== mine);
    const { el, opacity, shimmer } = mine;
    // Es el mismo elemento, que React ya ha soltado: ni se copia ni se vuelve a pintar.
    const ghost = document.createElement('div');
    ghost.className = 'skeleton-ghost';
    ghost.inert = true;
    ghost.setAttribute('aria-hidden', 'true');
    ghost.style.setProperty('--skeleton-from', opacity);
    el.style.animation = 'none';
    el.style.setProperty('--skeleton-age', `${-shimmer}ms`);
    ghost.append(el);
    box.current.append(ghost);
    content.current?.classList.add('content-in');
    const timer = setTimeout(() => ghost.remove(), GHOST_MS);
    return () => {
      clearTimeout(timer);
      ghost.remove();
    };
  }, [ready, route, box, content]);
}
