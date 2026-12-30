'use client';

import { useEffect, useLayoutEffect, useRef, useState, type ReactNode } from 'react';
import { ChevronLeft } from 'lucide-react';
import { Dialog, Drawer, Swap } from 'mochi-ui';
import { useIsMobile } from '@/lib/hooks/use-is-mobile';
import { cn } from '@/lib/utils';
import { KEEP_OPEN_CLASS, KeepOpenOutside } from './keep-open-outside';

const ICON_BUTTON =
  'grid h-9 w-9 shrink-0 place-items-center rounded-lg text-muted-foreground outline-none transition-colors hover:bg-accent hover:text-foreground focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring';

/** Un botón de icono de la cabecera del panel, junto a su X. */
export function PanelIconButton({
  label,
  onClick,
  className,
  children,
}: {
  label: string;
  onClick: () => void;
  className?: string;
  children: ReactNode;
}) {
  return (
    <button type="button" onClick={onClick} aria-label={label} title={label} className={cn(ICON_BUTTON, className)}>
      {children}
    </button>
  );
}

export interface PanelHeader {
  eyebrow: string;
  title: string;
  onBack?: () => void;
  backLabel?: string;
  /** Un botón de icono a la derecha, pegado a la X (`PanelIconButton`). */
  action?: ReactNode;
}

function PanelTitle({ eyebrow, title, onBack, backLabel, action }: PanelHeader) {
  const ref = useRef<HTMLSpanElement>(null);
  // Mochi mete todo esto en el título, y el título es el nombre de la ventana: sin esto,
  // el lector de pantalla diría «Volver a Delanteros, Sénior, Copiar enlace…» en vez del
  // nombre del jugador. En cada pintado y no solo al cambiar el título: durante el paso de
  // una vista a otra hay dos, y si se vuelve a medias tiene que mandar la que se queda.
  useLayoutEffect(() => {
    ref.current?.closest('h2')?.setAttribute('aria-label', title);
  });
  return (
    <span ref={ref} className="flex items-start gap-1">
      {onBack && (
        <PanelIconButton label={backLabel ?? 'Volver'} onClick={onBack} className="-ml-2">
          <ChevronLeft className="h-5 w-5" />
        </PanelIconButton>
      )}
      <span className="min-w-0 flex-1">
        <span className="block text-eyebrow text-muted-foreground">{eyebrow}</span>
        <span className="block">{title}</span>
      </span>
      {action}
    </span>
  );
}

interface SidePanelProps {
  open: boolean;
  /** Cerrar, venga de donde venga: la X, Esc, arrastrar o tocar fuera. */
  onClose: () => void;
  header: PanelHeader;
  /** Con un formulario: más alto en el móvil, y tocar fuera no lo cierra. */
  form: boolean;
  /** Qué se está viendo: al cambiar, lo que había se va y lo nuevo entra desde arriba. */
  viewKey: string;
  /** 1 si se entra en algo, -1 si se vuelve, 0 si no hay recorrido. */
  direction: 1 | -1 | 0;
  /** Un pie que no se mueve aunque la lista se desplace: el botón de lo que se hace aquí. */
  actions?: ReactNode;
  children: ReactNode;
}

/**
 * El panel de una ficha (campograma y Mercado): lateral en el ordenador y hoja por abajo
 * en el móvil, con el mismo contenido. Los dos son de Mochi.
 */
export function SidePanel({ open, onClose, header, form, viewKey, direction, actions, children }: SidePanelProps) {
  const isMobile = useIsMobile();
  const contentRef = useRef<HTMLDivElement>(null);

  // Lo nuevo empieza arriba, o donde lo lleve su pantalla. Lo que se va se mueve lo mismo que
  // la lista, para quedarse quieto donde se veía: si no, daría un salto mientras se desvanece.
  const placedKey = useRef(viewKey);
  useLayoutEffect(() => {
    if (placedKey.current === viewKey) return;
    placedKey.current = viewKey;
    const content = contentRef.current;
    const scroller = content?.parentElement;
    if (!content || !scroller) return;
    let seen = scroller.scrollTop;
    const hold = () => {
      const moved = scroller.scrollTop - seen;
      seen = scroller.scrollTop;
      if (moved === 0) return;
      content
        .querySelectorAll<HTMLElement>(':scope > .mochi-swap > .mochi-swap__layer[data-leaving]')
        .forEach((layer) => {
          layer.style.top = `${(parseFloat(layer.style.top) || 0) + moved}px`;
        });
    };
    scroller.scrollTo(0, 0);
    hold();
    scroller.addEventListener('scroll', hold);
    return () => scroller.removeEventListener('scroll', hold);
  }, [viewKey]);

  const seenKey = useRef(viewKey);
  useEffect(() => {
    if (!open || seenKey.current === viewKey) return;
    seenKey.current = viewKey;
    const content = contentRef.current;
    // Lo que se pulsó para llegar aquí se está yendo (o ya no está, y el foco se ha quedado en
    // la página): sin traerlo, el siguiente Tab recorrería lo de detrás.
    const focused = document.activeElement;
    if (focused === document.body || focused?.closest('[data-leaving]')) content?.focus({ preventScroll: true });
  }, [open, viewKey]);

  // Al entrar en un jugador el contenido llega por la derecha y al volver por la
  // izquierda, como el paso de página de una app.
  //
  // Cada visita es otra, aunque sea a la misma vista: si no, volver a «Editar» mientras el
  // formulario anterior se está yendo lo recuperaría con lo que tuviera, también a medio guardar.
  const [visit, setVisit] = useState({ viewKey, count: 0 });
  if (visit.viewKey !== viewKey) setVisit({ viewKey, count: visit.count + 1 });
  const swap = { id: visit.count, align: 'start', slide: direction * 16, enterScale: 1, blur: 8 } as const;

  const shared = {
    open,
    onOpenChange: (next: boolean) => {
      if (!next) onClose();
    },
    closeLabel: 'Cerrar',
    // El foco entra en el contenido y no en el primer campo, que en el móvil sacaría el
    // teclado sin haber tocado nada.
    initialFocus: contentRef,
    actions,
    title: (
      <Swap {...swap} className="grid-cols-1">
        <PanelTitle {...header} />
      </Swap>
    ),
    children: (
      <div
        ref={contentRef}
        tabIndex={-1}
        className="relative outline-none"
        // El panel lateral se cierra arrastrándolo, también con el ratón: sin esto no se
        // podría seleccionar una nota o un nombre para copiarlo.
        onPointerDown={(e) => {
          if (e.pointerType === 'mouse') e.stopPropagation();
        }}
      >
        {/* El aire bajo la cabecera ya lo pone Mochi: lo primero no suma el suyo. */}
        {/* `grid-cols-1`: con la columna implícita, un texto largo ensancharía la ficha en vez
            de acabar en puntos suspensivos. */}
        <Swap {...swap} className="grid-cols-1">
          <div className="[&>:first-child]:!mt-0">{children}</div>
        </Swap>
      </div>
    ),
  };

  return (
    <KeepOpenOutside active={form}>
      {isMobile ? (
        <Dialog
          {...shared}
          presentation="sheet"
          showClose
          // Siempre mide lo mismo: así volver cae siempre en el mismo sitio y el dedo lo
          // encuentra sin mirar. El formulario, más alto: con el teclado fuera, a la
          // consulta le sobra y a él no. Los altos, al final de `globals.css`.
          className={cn('side-panel', KEEP_OPEN_CLASS, form && 'side-panel-form')}
        />
      ) : (
        <Drawer {...shared} width={378} className={cn('side-panel', KEEP_OPEN_CLASS)} />
      )}
    </KeepOpenOutside>
  );
}
