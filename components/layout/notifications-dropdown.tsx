'use client';

import { useEffect, useRef, useState, type ReactNode } from 'react';
import { Bell, Check, Calendar, AlertCircle, Info, MoreHorizontal, Trash2, UserPlus } from 'lucide-react';
import { useRouter } from 'next/navigation';
import { formatDistanceToNow } from 'date-fns';
import { es } from 'date-fns/locale';
import { Menu, Popover, SegmentedControl, Tooltip } from 'mochi-ui';
import { AppWindow } from '@/components/ui/app-window';
import { ConfirmDialog } from '@/components/ui/confirm-dialog';
import { useNotifications, Notification } from '@/lib/hooks/use-notifications';
import { groupNotificationsByDay } from '@/lib/utils/group-notifications';
import { useIsMobile } from '@/lib/hooks/use-is-mobile';
import { cn } from '@/lib/utils';
import { Loader } from '@/components/ui/loader';

type Filter = 'all' | 'unread';

const FILTERS: { value: Filter; label: string }[] = [
  { value: 'all', label: 'Todo' },
  { value: 'unread', label: 'No leídos' },
];

/**
 * El contenido del panel del ordenador. Recibe el foco al abrirse (`data-autofocus`), en
 * vez de «Marcar leídos», que es el primer botón: un Espacio de más lo pulsaría.
 */
function PanelContent({ children }: { children: ReactNode }) {
  const ref = useRef<HTMLDivElement>(null);
  // Borrar un aviso o marcarlos como leídos quita el botón que tenía el foco, que cae en
  // la página: sin esto, el siguiente Tab recorrería lo de detrás.
  useEffect(() => {
    if (document.activeElement === document.body) ref.current?.focus({ preventScroll: true });
  });
  return (
    // Los márgenes deshacen el relleno del panel: aquí las filas van de borde a borde.
    <div ref={ref} tabIndex={-1} data-autofocus="" className="-mx-5 -mb-5 -mt-[18px] outline-none">
      {children}
    </div>
  );
}

/**
 * `variant="sidebar"` (Mario, 2026-12-18): en el ordenador la campana es una fila más de
 * la barra lateral, «Avisos» con su número, justo encima de la burbuja del perfil. Plegada
 * la barra, queda el icono y el punto, a la misma altura: no se mueve nada al plegar.
 */
export function NotificationsDropdown({
  variant = 'header',
  expanded = true,
}: {
  variant?: 'header' | 'sidebar';
  expanded?: boolean;
} = {}) {
  const { notifications, unreadCount, loading, markAsRead, markAllAsRead, deleteNotification, deleteAllNotifications } = useNotifications();
  const [open, setOpen] = useState(false);
  const [filter, setFilter] = useState<Filter>('all');
  // Borrar TODAS es destructivo e irreversible: pide confirmación siempre.
  const [confirmClearOpen, setConfirmClearOpen] = useState(false);
  const bellRef = useRef<HTMLButtonElement>(null);
  // Móvil: hoja alta (patrón centro de notificaciones); escritorio: panel junto a la campana.
  const isMobile = useIsMobile();
  const router = useRouter();

  const visible = filter === 'unread' ? notifications.filter((n) => !n.read) : notifications;
  const groups = groupNotificationsByDay(visible);

  const handleNotificationClick = async (notification: Notification) => {
    if (!notification.read) {
      await markAsRead(notification.id);
    }

    if (notification.link) {
      setOpen(false);
      router.push(notification.link);
    }
  };

  const handleDelete = async (e: React.MouseEvent, notificationId: string) => {
    e.stopPropagation(); // Prevent navigation
    await deleteNotification(notificationId);
  };

  const askClearAll = () => {
    // La pregunta devuelve el foco a lo que lo tuviera al abrirse, y el «⋯» se va con el
    // panel: el foco pasa antes a la campana.
    bellRef.current?.focus({ preventScroll: true });
    setOpen(false);
    setConfirmClearOpen(true);
  };

  const getIcon = (type: string) => {
    switch (type) {
      case 'assignment': return <Calendar className="h-4 w-4 text-primary-text" />;
      case 'deadline': return <AlertCircle className="h-4 w-4 text-status-warning" />;
      case 'access_request': return <UserPlus className="h-4 w-4 text-primary-text" />;
      default: return <Info className="h-4 w-4 text-muted-foreground" />;
    }
  };

  // Fila de notificación — div-botón: vive igual en el panel de escritorio y en la hoja
  // móvil, y marcar como leída no cierra.
  const renderNotification = (notification: Notification) => (
    <div
      key={notification.id}
      role="button"
      tabIndex={0}
      onClick={() => handleNotificationClick(notification)}
      onKeyDown={(e) => {
        // Solo con el foco en la fila: en su papelera, Intro es borrar y no abrir.
        if (e.target !== e.currentTarget) return;
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          void handleNotificationClick(notification);
        }
      }}
      className={cn(
        "flex cursor-pointer items-start gap-3 px-4 py-3 outline-none transition-colors group",
        // Sin leer, en gris y no en el acento, que queda para la acción principal. Es tinta
        // rebajada y no `muted`: en oscuro ese gris tira a azul sobre el panel de Mochi.
        notification.read
          ? "hover:bg-accent focus-visible:bg-accent"
          : "bg-foreground/5 hover:bg-foreground/10 focus-visible:bg-foreground/10"
      )}
    >
      <div className="mt-1 shrink-0 bg-background p-1.5 rounded-full shadow-sm border border-border">
        {getIcon(notification.type)}
      </div>
      <div className="flex-1 space-y-1 min-w-0">
        <p className={cn("text-xs font-medium leading-none truncate", !notification.read ? "text-foreground" : "text-muted-foreground")}>
          {notification.title}
        </p>
        {notification.message && (
          <p className="text-xs text-muted-foreground line-clamp-2">{notification.message}</p>
        )}
        <p className="text-[11px] md:text-[10px] text-muted-foreground mt-1">
          {formatDistanceToNow(new Date(notification.created_at), { addSuffix: true, locale: es })}
        </p>
      </div>
      <Tooltip content="Eliminar">
        <button
          onClick={(e) => handleDelete(e, notification.id)}
          aria-label="Eliminar aviso"
          className="-my-1.5 -mr-1 flex h-11 w-11 shrink-0 items-center justify-center rounded-lg hover:bg-destructive/10 opacity-100 transition-opacity md:opacity-0 md:group-hover:opacity-100 focus-visible:opacity-100"
        >
          <Trash2 className="h-4 w-4 text-destructive" />
        </button>
      </Tooltip>
    </div>
  );

  const triggerLabel = unreadCount > 0 ? `Avisos (${unreadCount} sin leer)` : 'Avisos';

  // La fila de la barra lateral: misma huella que las de navegación (NavRow).
  const sidebarTrigger = (
    <Tooltip content="Avisos" disabled={expanded} side="right" offset={20}>
      <button
        ref={bellRef}
        type="button"
        aria-label={triggerLabel}
        className="relative flex h-10 w-full items-center rounded-full px-[10px] text-muted-foreground outline-none transition-colors hover:bg-sidebar-hover hover:text-foreground focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring"
      >
        <Bell className="h-5 w-5 shrink-0" aria-hidden />
        <span
          className={cn(
            'ml-3 truncate whitespace-nowrap text-sm font-medium transition-opacity duration-150',
            expanded ? 'opacity-100' : 'opacity-0'
          )}
        >
          Avisos
        </span>
        {unreadCount > 0 &&
          (expanded ? (
            <span
              className="ml-auto flex h-[18px] min-w-[18px] items-center justify-center rounded-full bg-primary-deep px-1 text-[11px] font-semibold leading-none tabular-nums text-primary-foreground"
              aria-hidden
            >
              {unreadCount > 99 ? '99+' : unreadCount}
            </span>
          ) : (
            // Plegada, el número no cabe: un punto en la esquina del icono.
            <span className="absolute left-[24px] top-[9px] h-2.5 w-2.5 rounded-full border-2 border-card bg-primary-deep" aria-hidden />
          ))}
      </button>
    </Tooltip>
  );

  const trigger = (
    <button
      ref={bellRef}
      type="button"
      // En el ordenador, abrirla y anunciarla lo pone `Popover`.
      {...(isMobile && { 'aria-haspopup': 'dialog', 'aria-expanded': open, onClick: () => setOpen(true) })}
      className="relative inline-flex h-11 w-11 items-center justify-center rounded-lg text-muted-foreground outline-none transition-colors hover:bg-accent hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 ring-offset-background md:h-10 md:w-10"
      aria-label={
        unreadCount > 0
          ? `Avisos (${unreadCount} sin leer)`
          : 'Avisos'
      }
    >
      <Bell className="h-5 w-5" />
      {unreadCount > 0 && (
        <span className="absolute right-1.5 top-1.5 flex h-2.5 w-2.5" aria-hidden>
          {/* `animate-ping` es CSS y el `MotionConfig` de la app no lo alcanza: con
              «reducir movimiento», el punto se queda quieto (F2.14), como `PulseDot`. */}
          <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-primary opacity-75 motion-reduce:hidden" />
          <span className="relative inline-flex h-2.5 w-2.5 rounded-full bg-primary" />
        </span>
      )}
    </button>
  );

  // Como el plan de la campana (Mario, P2.8 de la auditoría de cierre, 2026-12-04):
  // «Marcar leídas» a la vista, que es lo que se usa; «Borrar todas», que no se
  // deshace, dentro de un «⋯» y no a un toque pegado al otro. Así lo hacen las apps
  // de referencia (Linear, GitHub, Slack), que también mantienen el filtro de no
  // leídas: por eso las pestañas de abajo se quedan.
  const headerActions = (
    <div className="flex items-center gap-1">
      {unreadCount > 0 && (
        <button
          onClick={() => markAllAsRead()}
          className="flex min-h-11 items-center gap-1 rounded-lg px-2 text-xs font-medium text-primary-text hover:bg-muted/60 md:min-h-0 md:py-1"
        >
          <Check className="h-3.5 w-3.5" /> Marcar leídos
        </button>
      )}
      {notifications.length > 0 && (
        <Menu
          placement="bottom-end"
          items={[
            {
              id: 'clear',
              label: 'Borrar todos',
              icon: <Trash2 className="h-4 w-4" />,
              destructive: true,
              onSelect: askClearAll,
            },
          ]}
        >
          <button
            type="button"
            aria-label="Más acciones"
            className="flex h-11 w-11 items-center justify-center rounded-lg text-muted-foreground hover:bg-muted/60 hover:text-foreground md:h-7 md:w-7"
          >
            <MoreHorizontal className="h-4 w-4" />
          </button>
        </Menu>
      )}
    </div>
  );

  const filterBar = (
    <SegmentedControl
      aria-label="Qué avisos se ven"
      size={isMobile ? 'md' : 'sm'}
      options={FILTERS}
      value={filter}
      onValueChange={(value) => setFilter(value as Filter)}
    />
  );

  const listBody = loading ? (
    <div className="flex justify-center py-8">
      <Loader />
    </div>
  ) : visible.length === 0 ? (
    // Una línea y no un hueco grande con una campana gris (P2.8).
    <p className="px-4 py-6 text-center text-sm text-muted-foreground">
      {filter === 'unread' ? 'Nada sin leer' : 'No tienes avisos'}
    </p>
  ) : (
    <div className="py-1">
      {groups.map((group) => (
        <div key={group.label}>
          <p className="px-4 pt-3 pb-1 text-[11px] md:text-[10px] font-semibold uppercase tracking-wide text-muted-foreground">
            {group.label}
          </p>
          {group.items.map(renderNotification)}
        </div>
      ))}
    </div>
  );

  const confirmClear = (
    <ConfirmDialog
      open={confirmClearOpen}
      onOpenChange={setConfirmClearOpen}
      onConfirm={() => {
        setConfirmClearOpen(false);
        void deleteAllNotifications();
      }}
      title="¿Borrar todos los avisos?"
      description="No se puede deshacer."
      confirmLabel="Borrar todos"
      cancelLabel="Cancelar"
      variant="danger"
    />
  );

  if (isMobile) {
    return (
      <>
        {trigger}
        <AppWindow
          open={open}
          onOpenChange={setOpen}
          origin={bellRef}
          presentation="sheet"
          tall
          title="Avisos"
          headerActions={headerActions}
        >
          {/* Pegada arriba: los avisos pasan por debajo, así que lleva el fondo de la hoja y
              va de borde a borde. El 4 px negativo es el relleno de arriba de la hoja. */}
          <div className="sticky -top-1 z-10 -mx-[22px] -mt-1 bg-[var(--mochi-surface)] px-[22px] pb-3 pt-1">
            {filterBar}
          </div>
          <div className="-mx-[22px]">{listBody}</div>
        </AppWindow>
        {confirmClear}
      </>
    );
  }

  return (
    <>
      <Popover
        open={open}
        onOpenChange={setOpen}
        label="Avisos"
        width={384}
        placement={variant === 'sidebar' ? 'top-start' : undefined}
        content={
          <PanelContent>
            <div className="flex items-center justify-between px-4 pb-2 pt-3">
              <h2 className="text-sm font-semibold">Avisos</h2>
              {headerActions}
            </div>
            <div className="border-b border-border px-4 pb-3">{filterBar}</div>
            <div className="h-[min(350px,55dvh)] overflow-y-auto overscroll-contain">{listBody}</div>
          </PanelContent>
        }
      >
        {variant === 'sidebar' ? sidebarTrigger : trigger}
      </Popover>
      {confirmClear}
    </>
  );
}
