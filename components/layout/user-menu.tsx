'use client';

import { useRef, useState, type ComponentType } from 'react';
import { useRouter } from 'next/navigation';
import { motion } from 'framer-motion';
import { Popover } from 'mochi-ui';
import { AppWindow } from '@/components/ui/app-window';
import { UserAvatar } from '@/components/ui/user-avatar';
import { RowSeparator } from '@/components/ui/row';
import { HelpCircle, LogOut, Settings, Users } from 'lucide-react';
import { ConfirmDialog } from '@/components/ui/confirm-dialog';
import { SPRINGS } from '@/components/ui/animations';
import { useAuth } from '@/lib/auth/auth-context';
import { useViewAs } from '@/lib/auth/view-as-context';
import { useIsMobile } from '@/lib/hooks/use-is-mobile';
import { VIEW_MODE_ACCENT, canSeeMembers, roleBadgeLabel } from '@/lib/utils/access';
import { DEPARTMENT_LABEL, DepartmentSwitch } from './department-switch';
import { cn } from '@/lib/utils';

/**
 * `variant="sidebar"`: la foto al pie de la barra lateral del ordenador, en una fila
 * con el nombre (P2.5 y P2.6 de la auditoría de cierre, 2026-12-04). Desde el
 * 2026-12-18 (Mario) su menú lleva lo mismo que la hoja del móvil: Marketing | Agentes,
 * Ajustes, Miembros, Ayuda y Cerrar sesión; la barra se queda con las secciones.
 */
export function UserMenu({
  variant = 'header',
  expanded = true,
}: {
  variant?: 'header' | 'sidebar';
  expanded?: boolean;
}) {
  const inSidebar = variant === 'sidebar';
  const router = useRouter();
  // status/logout/access (efectivo) de useAuth; identidad REAL de useViewAs.
  const { status, logout, access } = useAuth();
  const { realName, realDisplayName, realEmail, realProfile, realViewMode, realAvatarUrl, devView } =
    useViewAs();
  const [logoutDialogOpen, setLogoutDialogOpen] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const triggerRef = useRef<HTMLButtonElement>(null);
  // Móvil: el perfil es una hoja desde abajo, la misma que Avisos. Escritorio: un panel
  // junto a la foto.
  const isMobile = useIsMobile();

  const askLogout = () => {
    // La pregunta devuelve el foco a lo que lo tuviera al abrirse, y «Cerrar sesión» se va
    // con el menú: el foco pasa antes a la foto.
    triggerRef.current?.focus({ preventScroll: true });
    setMenuOpen(false);
    setLogoutDialogOpen(true);
  };

  const handleLogout = async () => {
    setLogoutDialogOpen(false);
    await logout();
    await new Promise((resolve) => setTimeout(resolve, 1000));
    router.push('/login');
    router.refresh();
  };

  const authLoading = status === 'INITIALIZING';

  // Placeholders con la MISMA huella que el trigger real (44px móvil / 32px
  // escritorio): al resolver la auth no hay salto de layout en el header.
  if (authLoading) {
    return (
      <div className="flex h-11 w-11 items-center justify-center md:h-8 md:w-8">
        <div className="h-8 w-8 animate-pulse rounded-full bg-muted" />
      </div>
    );
  }

  if (!realEmail) {
    return (
      <div className="flex h-11 w-11 items-center justify-center md:h-8 md:w-8">
        <span className="flex h-8 w-8 items-center justify-center rounded-full bg-muted text-sm text-muted-foreground">
          ?
        </span>
      </div>
    );
  }

  // Etiqueta corta (display_name) en el día a día; el avatar usa el nombre completo para las iniciales.
  const label = realDisplayName || realEmail.split('@')[0] || 'User';
  const avatarName = realName || label;
  const canMembers = canSeeMembers(access);

  // En el ordenador, abrirlo y anunciarlo lo pone `Popover`.
  const triggerProps = {
    ref: triggerRef,
    type: 'button' as const,
    'aria-label': `Menú de usuario — ${label}`,
    ...(isMobile && {
      'aria-haspopup': 'dialog' as const,
      'aria-expanded': menuOpen,
      onClick: () => setMenuOpen(true),
    }),
  };

  const roleBadge = realProfile && (
    <span
      className={cn(
        'mt-1.5 block w-fit whitespace-nowrap rounded-full px-2 py-0.5 text-[11px] font-semibold uppercase tracking-wider md:text-[10px]',
        VIEW_MODE_ACCENT[realViewMode]
      )}
    >
      {roleBadgeLabel(realProfile)}
    </span>
  );

  // Táctil: el botón mide 44px aunque el avatar siga viéndose de 32px;
  // en escritorio vuelve a ceñirse al avatar. El ring abraza al avatar.
  const trigger = inSidebar ? (
    // En la barra, una fila como las de navegación: la foto y, desplegada, el nombre.
    <button
      {...triggerProps}
      className="flex h-11 w-full items-center overflow-hidden rounded-full px-[6px] text-left outline-none transition-colors hover:bg-sidebar-hover focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-inset"
    >
      <UserAvatar
        name={avatarName}
        src={realAvatarUrl}
        className="h-8 w-8 shrink-0"
        fallbackClassName="bg-muted text-xs font-semibold text-foreground"
      />
      <motion.span
        initial={false}
        animate={{ opacity: expanded ? 1 : 0 }}
        transition={SPRINGS.smooth}
        className="ml-2.5 flex min-w-0 flex-col whitespace-nowrap leading-tight"
      >
        <span className="truncate text-sm font-medium text-foreground">{label}</span>
        {/* Quien elige departamento ve debajo en cuál está. */}
        {devView && <span className="truncate text-xs text-muted-foreground">{DEPARTMENT_LABEL[devView]}</span>}
      </motion.span>
    </button>
  ) : (
    <button
      {...triggerProps}
      className="flex h-11 w-11 items-center justify-center rounded-full outline-none md:h-8 md:w-8 [&>span]:ring-primary/40 [&>span]:transition-shadow hover:[&>span]:ring-2 [[data-keyboard]_&:focus-visible>span]:ring-2 aria-expanded:[&>span]:ring-2 aria-expanded:[&>span]:ring-primary/60"
    >
      <UserAvatar
        name={avatarName}
        src={realAvatarUrl}
        className="h-8 w-8"
        fallbackClassName="bg-muted text-xs font-semibold text-foreground"
      />
    </button>
  );

  const logoutDialog = (
    <ConfirmDialog
      open={logoutDialogOpen}
      onOpenChange={setLogoutDialogOpen}
      title="¿Cerrar sesión?"
      confirmLabel="Cerrar Sesión"
      cancelLabel="Cancelar"
      variant="warning"
      onConfirm={handleLogout}
    />
  );

  if (isMobile) {
    // Cerrar la hoja antes de navegar: si no, la página nueva aparece debajo
    // de la hoja que se está retirando.
    const go = (href: string) => {
      setMenuOpen(false);
      router.push(href);
    };
    return (
      <>
        {trigger}
        <AppWindow
          open={menuOpen}
          onOpenChange={setMenuOpen}
          origin={triggerRef}
          presentation="sheet"
          title={
            <span className="flex items-center gap-3">
              <UserAvatar
                name={avatarName}
                src={realAvatarUrl}
                className="h-12 w-12 shrink-0"
                fallbackClassName="bg-muted text-sm font-semibold text-foreground"
              />
              <span className="min-w-0 flex-1">
                <span className="block truncate text-base font-semibold">{label}</span>
                <span className="block truncate text-xs font-normal text-muted-foreground">{realEmail}</span>
                {roleBadge}
              </span>
            </span>
          }
        >
          {/* Marketing | Agentes, solo para quien está en los dos (y la cuenta de desarrollador). */}
          <DepartmentSwitch onChange={() => setMenuOpen(false)} />
          {/* De borde a borde: los márgenes deshacen el relleno de la hoja. */}
          <div className="-mx-[22px] -mb-2 mt-4 border-t border-border first:mt-0">
            <ul className="py-1">
              <SheetRow icon={Settings} label="Ajustes" onClick={() => go('/ajustes')} />
              {canMembers && (
                <>
                  <RowSeparator inset={54} />
                  <SheetRow
                    icon={Users}
                    label="Miembros"
                    onClick={() => go('/ajustes?tab=miembros')}
                  />
                </>
              )}
              <RowSeparator inset={54} />
              {/* En móvil no hay barra lateral, así que esta es la única
                  puerta a la ayuda: por eso está aquí y no solo allí. */}
              <SheetRow icon={HelpCircle} label="Ayuda" onClick={() => go('/ayuda')} />
            </ul>

            <ul className="border-t border-border pt-1">
              <SheetRow icon={LogOut} label="Cerrar sesión" destructive onClick={askLogout} />
            </ul>
          </div>
        </AppWindow>
        {logoutDialog}
      </>
    );
  }

  const goDesktop = (href: string) => {
    setMenuOpen(false);
    router.push(href);
  };

  return (
    <>
      {/* `Popover` y no `Menu`: el menú de Mochi solo admite opciones, y aquí va antes
          quién eres. La opción se pinta como las de sus menús. */}
      <Popover
        open={menuOpen}
        onOpenChange={setMenuOpen}
        label="Tu cuenta"
        placement={inSidebar ? 'top-start' : 'bottom-end'}
        width={272}
        content={
          <div className="-mx-3 -mb-3">
            <div className="border-b border-border px-3 pb-3">
              <p className="truncate text-sm font-medium">{label}</p>
              <p className="truncate text-xs text-muted-foreground">{realEmail}</p>
              {roleBadge}
            </div>
            {/* Marketing | Agentes, solo para quien está en los dos (y la cuenta de desarrollador). */}
            {devView && (
              <div className="mt-2 px-1">
                <DepartmentSwitch onChange={() => setMenuOpen(false)} />
              </div>
            )}
            <div className="mt-2 border-b border-border pb-2">
              <MenuRow icon={Settings} label="Ajustes" onClick={() => goDesktop('/ajustes')} />
              {canMembers && (
                <MenuRow icon={Users} label="Miembros" onClick={() => goDesktop('/ajustes?tab=miembros')} />
              )}
              <MenuRow icon={HelpCircle} label="Ayuda" onClick={() => goDesktop('/ayuda')} />
            </div>
            <button
              type="button"
              onClick={askLogout}
              className="mt-2 flex h-10 w-full items-center gap-3 rounded-[14px] px-3 text-left text-[15px] font-medium text-[var(--mochi-danger-strong)] outline-none transition-colors hover:bg-[var(--mochi-danger)] hover:text-[var(--mochi-on-accent)] focus-visible:bg-[var(--mochi-danger)] focus-visible:text-[var(--mochi-on-accent)]"
            >
              <LogOut className="h-[18px] w-[18px]" aria-hidden />
              Cerrar Sesión
            </button>
          </div>
        }
      >
        {trigger}
      </Popover>
      {logoutDialog}
    </>
  );
}

// ─── Opción del panel del ordenador ──────────────────────────

/** Como las opciones de los menús de Mochi: la misma altura, radio y tipo que «Cerrar sesión». */
function MenuRow({
  icon: Icon,
  label,
  onClick,
}: {
  icon: ComponentType<{ className?: string }>;
  label: string;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="flex h-10 w-full items-center gap-3 rounded-[14px] px-3 text-left text-[15px] font-medium text-foreground outline-none transition-colors hover:bg-muted focus-visible:bg-muted"
    >
      <Icon className="h-[18px] w-[18px] text-muted-foreground" aria-hidden />
      {label}
    </button>
  );
}

// ─── Piezas de la hoja móvil ─────────────────────────────────

function SheetRow({
  icon: Icon,
  label,
  onClick,
  destructive = false,
}: {
  icon: ComponentType<{ className?: string }>;
  label: string;
  onClick: () => void;
  destructive?: boolean;
}) {
  return (
    <li>
      <button
        type="button"
        onClick={onClick}
        className={cn(
          'flex min-h-12 w-full items-center gap-3 px-[22px] text-left text-[15px] outline-none transition-colors active:bg-muted/60 focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-inset',
          destructive ? 'text-destructive' : 'text-foreground'
        )}
      >
        <Icon
          className={cn(
            'h-5 w-5 shrink-0',
            destructive ? 'text-destructive' : 'text-muted-foreground'
          )}
        />
        <span className="min-w-0 flex-1 truncate">{label}</span>
      </button>
    </li>
  );
}
