'use client';

import { useRef, useState } from 'react';
import { Bell, Check, Calendar, AlertCircle, Info, MoreHorizontal, Trash2 } from 'lucide-react';
import { useRouter } from 'next/navigation';
import { formatDistanceToNow } from 'date-fns';
import { es } from 'date-fns/locale';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger
} from '@/components/ui/dropdown-menu';
import { Dialog, DialogContent, DialogTitle, DialogTrigger } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { ConfirmDialog } from '@/components/ui/confirm-dialog';
import { ScrollArea } from '@/components/ui/scroll-area';
import { Hint } from '@/components/ui/tooltip';
import { useNotifications, Notification } from '@/lib/hooks/use-notifications';
import { groupNotificationsByDay } from '@/lib/utils/group-notifications';
import { useIsMobile } from '@/lib/hooks/use-is-mobile';
import { cn } from '@/lib/utils';
import { Loader } from '@/components/ui/loader';

/**
 * `side="right"`: abierta desde la barra lateral del ordenador (P2.5, 2026-12-04),
 * hacia la derecha y no hacia abajo, que es como se abría desde la franja de arriba.
 */
export function NotificationsDropdown({ side = 'bottom' }: { side?: 'bottom' | 'right' }) {
  const { notifications, unreadCount, loading, markAsRead, markAllAsRead, deleteNotification, deleteAllNotifications } = useNotifications();
  const [open, setOpen] = useState(false);
  const [filter, setFilter] = useState<'all' | 'unread'>('all');
  // Borrar TODAS es destructivo e irreversible: pide confirmación siempre.
  const [confirmClearOpen, setConfirmClearOpen] = useState(false);
  // En el ordenador, la pregunta espera a que el menú acabe de cerrarse: al irse, el menú
  // devuelve el foco a la campana, y con la pregunta ya abierta se lo quitaría.
  const askClear = useRef(false);
  // Móvil: hoja completa (patrón centro de notificaciones); escritorio: dropdown.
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

  const getIcon = (type: string) => {
    switch (type) {
      case 'assignment': return <Calendar className="h-4 w-4 text-primary-text" />;
      case 'deadline': return <AlertCircle className="h-4 w-4 text-status-warning" />;
      default: return <Info className="h-4 w-4 text-muted-foreground" />;
    }
  };

  // Fila de notificación — div-botón (no item de menú): así vive igual en el
  // dropdown de escritorio y en la hoja móvil, y marcar como leída no cierra.
  const renderNotification = (notification: Notification) => (
    <div
      key={notification.id}
      role="button"
      tabIndex={0}
      onClick={() => handleNotificationClick(notification)}
      onKeyDown={(e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          void handleNotificationClick(notification);
        }
      }}
      className={cn(
        "flex cursor-pointer items-start gap-3 px-4 py-3 outline-none transition-colors group hover:bg-accent focus-visible:bg-accent",
        !notification.read ? "bg-primary/5" : ""
      )}
    >
      <div className="mt-1 shrink-0 bg-background p-1.5 rounded-full shadow-sm border border-border">
        {getIcon(notification.type)}
      </div>
      <div className="flex-1 space-y-1 min-w-0">
        <p className={cn("text-xs font-medium leading-none truncate", !notification.read ? "text-foreground" : "text-muted-foreground")}>
          {notification.title}
        </p>
        <p className="text-xs text-muted-foreground line-clamp-2">
          {notification.message}
        </p>
        <p className="text-[11px] md:text-[10px] text-muted-foreground mt-1">
          {formatDistanceToNow(new Date(notification.created_at), { addSuffix: true, locale: es })}
        </p>
      </div>
      <Hint label="Eliminar">
        <button
          onClick={(e) => handleDelete(e, notification.id)}
          aria-label="Eliminar aviso"
          className="-my-1.5 -mr-1 flex h-11 w-11 shrink-0 items-center justify-center rounded-lg hover:bg-destructive/10 opacity-100 transition-opacity md:opacity-0 md:group-hover:opacity-100 focus-visible:opacity-100"
        >
          <Trash2 className="h-4 w-4 text-destructive" />
        </button>
      </Hint>
    </div>
  );

  const trigger = (
    <Button
      variant="ghost"
      size="icon"
      className="relative text-muted-foreground hover:text-foreground"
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
    </Button>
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
          className="flex min-h-11 items-center gap-1 rounded-lg px-2 text-xs font-medium text-primary-text hover:bg-primary/10 hover:text-primary-text md:min-h-0 md:py-1"
        >
          <Check className="h-3.5 w-3.5" /> Marcar leídos
        </button>
      )}
      {notifications.length > 0 && (
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <button
              aria-label="Más acciones"
              className="flex h-11 w-11 items-center justify-center rounded-lg text-muted-foreground hover:bg-muted/60 hover:text-foreground md:h-7 md:w-7"
            >
              <MoreHorizontal className="h-4 w-4" />
            </button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end" className="z-[60]">
            <DropdownMenuItem
              onSelect={() => {
                setOpen(false);
                if (isMobile) setConfirmClearOpen(true);
                else askClear.current = true;
              }}
              className="gap-2 text-destructive focus:bg-destructive/10 focus:text-destructive"
            >
              <Trash2 className="h-4 w-4" /> Borrar todos
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      )}
    </div>
  );

  const filterBar = (
    <div className="flex items-center gap-1 border-b border-border px-3 py-2">
      {(['all', 'unread'] as const).map((value) => (
        <button
          key={value}
          onClick={() => setFilter(value)}
          className={cn(
            'rounded-md px-3 py-2.5 text-xs font-medium transition-colors md:px-2.5 md:py-1',
            filter === value
              ? 'bg-primary/10 text-primary-text'
              : 'text-muted-foreground hover:text-foreground'
          )}
        >
          {value === 'all' ? 'Todo' : 'No leídos'}
        </button>
      ))}
    </div>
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
        <Dialog open={open} onOpenChange={setOpen}>
          <DialogTrigger asChild>{trigger}</DialogTrigger>
          <DialogContent mobileSheet className="flex h-[85dvh] flex-col gap-0 p-0">
            <div className="flex items-center justify-between border-b border-border py-1 pl-4 pr-2">
              <DialogTitle className="text-sm font-semibold">Avisos</DialogTitle>
              {headerActions}
            </div>
            {filterBar}
            <ScrollArea className="min-h-0 flex-1">{listBody}</ScrollArea>
          </DialogContent>
        </Dialog>
        {confirmClear}
      </>
    );
  }

  return (
    <>
      <DropdownMenu open={open} onOpenChange={setOpen}>
        <DropdownMenuTrigger asChild>{trigger}</DropdownMenuTrigger>

        <DropdownMenuContent
          side={side}
          align={side === 'right' ? 'start' : 'end'}
          sideOffset={side === 'right' ? 16 : 4}
          className="w-[min(20rem,calc(100vw-1.5rem))] sm:w-96 p-0 z-50"
          onCloseAutoFocus={() => {
            if (askClear.current) setConfirmClearOpen(true);
            askClear.current = false;
          }}
        >
          <div className="flex items-center justify-between px-4 py-3 border-b border-border">
            <h4 className="font-semibold text-sm">Avisos</h4>
            {headerActions}
          </div>

          {filterBar}

          <ScrollArea className="h-[min(350px,55dvh)]">{listBody}</ScrollArea>
        </DropdownMenuContent>
      </DropdownMenu>
      {confirmClear}
    </>
  );
}
