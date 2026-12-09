'use client';

/**
 * Panel de Miembros (dentro de Ajustes) — lenguaje del concepto D.
 * Tarjetas del equipo (clic → popup), las invitaciones sin usar (con «Anular»)
 * e invitar. Lo ve quien invita o reparte
 * roles en algún departamento, y solo ve a la gente de esos departamentos
 * (`membersVisibleTo`): un director ve únicamente a Agentes.
 *
 * Acciones sobre un miembro:
 * - Renombrar: a la vista (acción normal), solo con `gestionar_roles`; sin él
 *   los campos quedan de solo lectura.
 * - Cambiar rol: el rol se ve como texto y se cambia aparte, con «Cambiar», en
 *   su propia ventana que dice qué cambia y se confirma ahí (Mario, P3.3 de la
 *   auditoría de cierre, 2026-12-04: es delicado y casi nunca se hace). Hasta
 *   entonces el selector estaba junto al nombre, en una «Zona avanzada», y elegir
 *   otro rol y pulsar «Guardar» no lo guardaba ni avisaba. Se elige POR
 *   DEPARTAMENTO (un rol por persona y departamento) y solo en los que esta
 *   cuenta puede repartir (`departmentsManagedBy`).
 * - Eliminar: en el «⋯» de arriba, con su pregunta. Conserva los diseños del
 *   usuario y sigue siendo solo de quien gestiona roles.
 */

import { useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Plus, X, Trash2, ChevronRight, Loader2, MoreHorizontal } from 'lucide-react';
import { toast } from 'sonner';
import { format } from 'date-fns';
import { SPRINGS, TWEENS, STAGGER } from '@/components/ui/animations';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { cn } from '@/lib/utils';
import { UserAvatar } from '@/components/ui/user-avatar';
import { Skeleton } from '@/components/ui/skeleton';
import {
  DEPARTMENTS,
  departmentsInvitableBy,
  departmentsManagedBy,
  membersVisibleTo,
  roleBadgeLabel,
  roleSummary,
  VIEW_MODE_ACCENT,
  viewModeFor,
  type Department,
} from '@/lib/utils/access';
import { useAuth } from '@/lib/auth/auth-context';
import { createClient } from '@/lib/supabase/client';
import { useUsersData, type Member } from '@/lib/hooks/use-users-data';
import { useRoles } from '@/lib/hooks/use-roles';
import { CreateInvitationDialog } from '@/components/invitations/create-invitation-dialog';
import { ConfirmDialog } from '@/components/ui/confirm-dialog';
import { usePendingInvitations } from '@/lib/hooks/use-pending-invitations';
import { PendingInvitations } from './pending-invitations';

const rise = {
  hidden: { opacity: 0, y: 12 },
  show: { opacity: 1, y: 0, transition: SPRINGS.gentle },
};

export function MembersPanel() {
  const { profile, access } = useAuth();
  const { users: allUsers, isLoading: usersLoading, error: usersError, mutate } = useUsersData();
  const users = membersVisibleTo(allUsers, access);
  const managed = departmentsManagedBy(access);
  const canRename = access.can('gestionar_roles');
  const { roles } = useRoles();
  const { invitations, mutate: mutateInvitations } = usePendingInvitations();

  const [inviteOpen, setInviteOpen] = useState(false);
  const [member, setMember] = useState<Member | null>(null);
  const [givenDraft, setGivenDraft] = useState('');
  const [familyDraft, setFamilyDraft] = useState('');
  const [aliasDraft, setAliasDraft] = useState('');
  // Un borrador de rol por departamento: Mario puede tener uno de creativo y
  // otro de Agentes, y cambiar uno no toca el otro.
  const [roleDrafts, setRoleDrafts] = useState<Partial<Record<Department, string>>>({});
  // El departamento cuyo rol se está cambiando: abre la ventana de cambiar rol.
  const [roleDept, setRoleDept] = useState<Department | null>(null);
  const [busy, setBusy] = useState<null | 'save' | 'roles' | 'delete'>(null);
  const [confirmDelete, setConfirmDelete] = useState(false);

  const isSelf = member?.id === profile?.id;
  const currentRoleIn = (m: Member | null, d: Department) => m?.roles.find((r) => r.department === d)?.id ?? '';
  const draftRole = roleDept ? roles.find((r) => r.id === roleDrafts[roleDept]) : undefined;
  const roleChanged = Boolean(roleDept && draftRole && draftRole.id !== currentRoleIn(member, roleDept));
  // Lo que se ve de cada persona: los departamentos en los que tiene rol y, si se
  // le puede cambiar, también los que esta cuenta reparte (para darle uno).
  const roleDepartments = member
    ? DEPARTMENTS.filter(
        (d) => member.roles.some((r) => r.department === d) || (!isSelf && managed.includes(d))
      )
    : [];

  const openMember = (m: Member) => {
    setMember(m);
    setGivenDraft(m.given_name || '');
    setFamilyDraft(m.family_name || '');
    setAliasDraft(m.alias || '');
    setRoleDrafts(Object.fromEntries(managed.map((d) => [d, currentRoleIn(m, d)])));
    setRoleDept(null);
  };

  const closeMember = () => {
    setMember(null);
    setRoleDept(null);
  };

  const openRoleWindow = (d: Department) => {
    setRoleDrafts((prev) => ({ ...prev, [d]: currentRoleIn(member, d) }));
    setRoleDept(d);
  };

  const patchUser = async (payload: {
    given_name?: string;
    family_name?: string | null;
    alias?: string | null;
    department_role?: { department: Department; role_id: string };
  }) => {
    if (!member) return false;
    // Sin red, `fetch` falla con «Failed to fetch», en inglés, y eso es lo que salía
    // en el aviso (F3.7 de la auditoría del 2026-12-02).
    const res = await fetch(`/api/users/${member.id}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    }).catch(() => {
      throw new Error('No se ha podido guardar. Revisa la conexión e inténtalo de nuevo.');
    });
    if (!res.ok) {
      const data = await res.json().catch(() => ({}));
      throw new Error(data.error || 'No se pudo actualizar');
    }
    return true;
  };

  const handleSaveName = async () => {
    if (!member) return;
    const given = givenDraft.trim();
    const family = familyDraft.trim();
    const alias = aliasDraft.trim();
    if (!given) {
      toast.error('El nombre no puede estar vacío');
      return;
    }
    const unchanged =
      given === (member.given_name || '') &&
      family === (member.family_name || '') &&
      alias === (member.alias || '');
    if (unchanged) {
      closeMember();
      return;
    }
    setBusy('save');
    try {
      await patchUser({ given_name: given, family_name: family || null, alias: alias || null });
      toast.success('Nombre actualizado');
      mutate();
      closeMember();
    } catch (e) {
      toast.error(e instanceof Error ? e.message : 'No se pudo actualizar');
    } finally {
      setBusy(null);
    }
  };

  const handleSaveRole = async () => {
    const roleId = roleDept ? roleDrafts[roleDept] : undefined;
    if (!member || !roleDept || !roleId) return;
    setBusy('roles');
    try {
      await patchUser({ department_role: { department: roleDept, role_id: roleId } });
      toast.success('Rol actualizado');
      mutate();
      closeMember();
    } catch (e) {
      // La ventana se queda abierta con lo elegido, para poder reintentar.
      toast.error(e instanceof Error ? e.message : 'No se pudo cambiar el rol');
    } finally {
      setBusy(null);
    }
  };

  const handleDelete = async () => {
    if (!member) return;
    setBusy('delete');
    try {
      const supabase = createClient();
      const { error } = await supabase.functions.invoke('admin-delete-user', {
        body: { userId: member.id },
      });
      if (error) throw error;
      toast.success('Usuario eliminado. Sus diseños se conservan marcados como «exmiembro».');
      mutate();
      setConfirmDelete(false);
      closeMember();
    } catch (e) {
      // supabase.functions.invoke envuelve el error; el cuerpo real ({ error }) viene en context.
      let msg = 'No se pudo eliminar el usuario';
      if (e && typeof e === 'object' && 'context' in e) {
        try {
          const body = await (e as { context: Response }).context.json();
          if (body?.error) msg = body.error as string;
        } catch {
          /* cuerpo no-JSON: nos quedamos con el mensaje genérico */
        }
      } else if (e instanceof Error) {
        msg = e.message;
      }
      toast.error(msg);
      setConfirmDelete(false);
    } finally {
      setBusy(null);
    }
  };

  return (
    <motion.div
      initial="hidden"
      animate="show"
      variants={{ show: { transition: { staggerChildren: STAGGER } } }}
      className="space-y-4"
    >
      {/* Filas compactas en una tarjeta, y no una tarjeta grande por persona (fase E
          del plan de Mochi, 2026-12-01): con el equipo entero se ve de un vistazo.
          Cada fila abre la ventana de la persona; invitar va al pie. */}
      <motion.div
        variants={rise}
        className="overflow-hidden rounded-surface border border-border bg-card p-2 shadow-raised"
      >
        {/* Mientras carga, o si falla, la tarjeta no puede quedarse solo con
            «Invitar miembro»: parecía que no había nadie en el equipo (F3.6 de la
            auditoría del 2026-12-02). */}
        {users.length === 0 && usersLoading && (
          <ul aria-label="Cargando el equipo">
            {[0, 1, 2].map((i) => (
              <li key={i} className="flex min-h-14 items-center gap-3 px-3 py-2">
                <Skeleton className="h-9 w-9 shrink-0 rounded-full" />
                <Skeleton className="h-4 w-40" />
              </li>
            ))}
          </ul>
        )}
        {users.length === 0 && !usersLoading && usersError && (
          <p className="px-3 py-3 text-sm text-muted-foreground">
            No se ha podido cargar el equipo.{' '}
            <button
              type="button"
              onClick={() => mutate()}
              className="font-medium text-foreground underline underline-offset-2"
            >
              Reintentar
            </button>
          </p>
        )}
        <ul>
          {users.map((m) => (
            <li key={m.id}>
              <button
                type="button"
                onClick={() => openMember(m)}
                className="flex min-h-14 w-full items-center gap-3 rounded-2xl px-3 py-2 text-left outline-none transition-colors hover:bg-muted/50 focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring"
              >
                <UserAvatar
                  name={m.full_name}
                  src={m.avatar_url}
                  className="h-9 w-9 shrink-0"
                  fallbackClassName={cn('font-mono text-xs font-semibold', VIEW_MODE_ACCENT[viewModeFor(m)])}
                />
                <span className="min-w-0 flex-1 truncate text-[15px] font-medium">
                  {m.full_name || 'Sin nombre'}
                </span>
                <span className="shrink-0 text-sm text-muted-foreground">{roleBadgeLabel(m)}</span>
                <ChevronRight className="h-4 w-4 shrink-0 text-muted-foreground" aria-hidden />
              </button>
            </li>
          ))}
        </ul>

        {departmentsInvitableBy(access).length > 0 && (
          <button
            type="button"
            onClick={() => setInviteOpen(true)}
            className="mt-1 flex min-h-12 w-full items-center gap-3 rounded-2xl px-3 text-left text-sm font-medium text-muted-foreground outline-none transition-colors hover:bg-muted/50 hover:text-foreground focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring"
          >
            <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-dashed border-border">
              <Plus className="h-4 w-4" aria-hidden />
            </span>
            Invitar miembro
          </button>
        )}
      </motion.div>

      <PendingInvitations
        invitations={invitations}
        roles={roles}
        people={allUsers}
        onChanged={() => void mutateInvitations()}
      />

      <CreateInvitationDialog
        open={inviteOpen}
        onOpenChange={setInviteOpen}
        onCreated={() => {
          mutate();
          void mutateInvitations();
        }}
      />

      {/* ───── Popup de acciones sobre un miembro ───── */}
      <AnimatePresence>
        {member && (
          <>
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={TWEENS.base}
              onClick={closeMember}
              className="glass-scrim fixed inset-0 z-50"
            />
            <div className="pointer-events-none fixed inset-0 z-50 flex items-center justify-center p-4">
              <motion.div
                initial={{ opacity: 0, scale: 0.96, y: 8 }}
                animate={{ opacity: 1, scale: 1, y: 0 }}
                exit={{ opacity: 0, scale: 0.96, y: 8 }}
                transition={SPRINGS.smooth}
                className="pointer-events-auto max-h-full w-full max-w-sm overflow-y-auto overscroll-contain rounded-2xl border border-border bg-card shadow-overlay"
              >
                <div className="flex items-start justify-between p-lg pb-0">
                  <UserAvatar
                    name={member.full_name}
                    src={member.avatar_url}
                    className="h-12 w-12"
                    fallbackClassName={cn('font-mono text-base font-semibold', VIEW_MODE_ACCENT[viewModeFor(member)])}
                  />
                  <div className="flex items-center gap-1">
                    {/* Eliminar es lo que casi nunca se hace: dentro de un «⋯», con su pregunta. */}
                    {!isSelf && access.can('gestionar_roles') && (
                      <DropdownMenu>
                        <DropdownMenuTrigger asChild>
                          <button
                            type="button"
                            aria-label="Más acciones"
                            className="flex h-11 w-11 items-center justify-center rounded-lg text-muted-foreground transition-colors hover:bg-muted/60 hover:text-foreground md:h-8 md:w-8"
                          >
                            <MoreHorizontal className="h-4 w-4" />
                          </button>
                        </DropdownMenuTrigger>
                        <DropdownMenuContent align="end" className="z-[60]">
                          <DropdownMenuItem
                            onSelect={() => setConfirmDelete(true)}
                            className="gap-2 text-destructive focus:bg-destructive/10 focus:text-destructive"
                          >
                            <Trash2 className="h-4 w-4" /> Eliminar usuario
                          </DropdownMenuItem>
                        </DropdownMenuContent>
                      </DropdownMenu>
                    )}
                    <button
                      type="button"
                      onClick={closeMember}
                      aria-label="Cerrar"
                      className="flex h-11 w-11 items-center justify-center rounded-lg text-muted-foreground transition-colors hover:bg-muted/60 hover:text-foreground md:h-8 md:w-8"
                    >
                      <X className="h-4 w-4" />
                    </button>
                  </div>
                </div>

                <div className="space-y-4 p-lg">
                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label className="text-eyebrow text-muted-foreground">
                        Nombre
                      </label>
                      <input
                        value={givenDraft}
                        onChange={(e) => setGivenDraft(e.target.value)}
                        disabled={!canRename}
                        className="mt-1.5 h-10 w-full rounded-xl border border-border bg-background px-4 text-base focus:outline-none md:text-sm focus:ring-2 focus:ring-ring disabled:opacity-60"
                      />
                    </div>
                    <div>
                      <label className="text-eyebrow text-muted-foreground">
                        Primer apellido
                      </label>
                      <input
                        value={familyDraft}
                        onChange={(e) => setFamilyDraft(e.target.value)}
                        disabled={!canRename}
                        className="mt-1.5 h-10 w-full rounded-xl border border-border bg-background px-4 text-base focus:outline-none md:text-sm focus:ring-2 focus:ring-ring disabled:opacity-60"
                      />
                    </div>
                  </div>
                  <div>
                    <label className="text-eyebrow text-muted-foreground">
                      Alias <span className="normal-case text-muted-foreground/60">(opcional)</span>
                    </label>
                    <input
                      value={aliasDraft}
                      onChange={(e) => setAliasDraft(e.target.value)}
                      disabled={!canRename}
                      placeholder={givenDraft || 'Nombre para mostrar'}
                      className="mt-1.5 h-10 w-full rounded-xl border border-border bg-background px-4 text-base focus:outline-none md:text-sm focus:ring-2 focus:ring-ring disabled:opacity-60"
                    />
                    <p className="mt-1 text-[11px] text-muted-foreground">
                      Si lo rellenas, se mostrará en vez del nombre.
                    </p>
                  </div>
                  {/* El rol, a la vista pero como texto: se cambia aparte, con «Cambiar». */}
                  <div className="space-y-1.5">
                    {roleDepartments.length === 0 ? (
                      <p className="text-sm text-muted-foreground">Sin rol</p>
                    ) : (
                      roleDepartments.map((d) => {
                        const current = member.roles.find((r) => r.department === d);
                        return (
                          <div key={d} className="flex min-h-8 items-center gap-2 text-sm">
                            <span className="text-muted-foreground">
                              {d === 'creativo' ? 'Rol en creativo' : 'Rol en Agentes'}
                            </span>
                            <span className="font-medium">{current?.name ?? 'Sin rol'}</span>
                            {!isSelf && managed.includes(d) && (
                              <button
                                type="button"
                                onClick={() => openRoleWindow(d)}
                                className="ml-auto flex h-11 items-center rounded-lg px-2 text-xs font-medium text-muted-foreground transition-colors hover:bg-muted/40 hover:text-foreground md:h-8"
                              >
                                Cambiar
                              </button>
                            )}
                          </div>
                        );
                      })
                    )}
                    <p className="text-xs text-muted-foreground">
                      Se unió el {format(new Date(member.created_at), 'dd/MM/yyyy')}
                    </p>
                  </div>
                </div>

                <div className="flex items-center justify-end gap-2 border-t border-border/60 p-lg pt-md">
                  <button
                    type="button"
                    onClick={closeMember}
                    className="flex h-11 items-center rounded-xl px-4 text-xs font-medium text-muted-foreground transition-colors hover:bg-muted/40 hover:text-foreground md:h-9"
                  >
                    Cancelar
                  </button>
                  {/* Renombrar exige gestionar_roles en la API; sin él, el botón solo devolvía un error. */}
                  {canRename && (
                    <button
                      type="button"
                      onClick={handleSaveName}
                      disabled={busy === 'save'}
                      className="flex h-11 items-center gap-1.5 rounded-xl bg-primary px-4 text-xs font-semibold text-primary-foreground transition-colors hover:bg-primary/90 disabled:opacity-60 md:h-9"
                    >
                      {busy === 'save' && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                      Guardar
                    </button>
                  )}
                </div>
              </motion.div>
            </div>
          </>
        )}
      </AnimatePresence>

      {/* La ventana de cambiar rol, encima de la de la persona. Elegir aquí no guarda
          nada: el cambio se hace con su propio botón. Con dos departamentos, «dejará
          de tener los del actual» solo es cierto si ya tenía rol en ESE departamento;
          si no, conserva el del otro y suma este. */}
      <AnimatePresence>
        {member && roleDept && (
          <>
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={TWEENS.base}
              onClick={() => setRoleDept(null)}
              className="glass-scrim fixed inset-0 z-[60]"
            />
            <div className="pointer-events-none fixed inset-0 z-[60] flex items-center justify-center p-4">
              <motion.div
                role="dialog"
                aria-modal="true"
                aria-labelledby="role-window-title"
                initial={{ opacity: 0, scale: 0.96, y: 8 }}
                animate={{ opacity: 1, scale: 1, y: 0 }}
                exit={{ opacity: 0, scale: 0.96, y: 8 }}
                transition={SPRINGS.smooth}
                className="pointer-events-auto max-h-full w-full max-w-sm overflow-y-auto overscroll-contain rounded-2xl border border-border bg-card shadow-overlay"
              >
                <div className="space-y-4 p-lg">
                  <div>
                    <h3 id="role-window-title" className="text-base font-semibold">
                      Cambiar el rol de {member.full_name || 'esta persona'}
                    </h3>
                    <p className="mt-1 text-xs text-muted-foreground">
                      {roleDept === 'creativo' ? 'En creativo.' : 'En Agentes.'} Cambia lo que puede hacer
                      en la app.
                    </p>
                  </div>
                  <Select
                    value={roleDrafts[roleDept] ?? ''}
                    onValueChange={(v) => setRoleDrafts((prev) => ({ ...prev, [roleDept]: v }))}
                  >
                    <SelectTrigger aria-label="Rol">
                      <SelectValue placeholder="Sin rol" />
                    </SelectTrigger>
                    <SelectContent className="z-[70]">
                      {roles
                        .filter((r) => r.department === roleDept)
                        .map((r) => (
                          <SelectItem key={r.id} value={r.id}>
                            {r.name}
                          </SelectItem>
                        ))}
                    </SelectContent>
                  </Select>
                  {/* Lo que se da, antes de darlo. */}
                  {draftRole && <p className="text-xs text-muted-foreground">{roleSummary(draftRole)}</p>}
                  {roleChanged && (
                    <p className="text-xs text-muted-foreground">
                      {member.full_name || 'Esta persona'}{' '}
                      {currentRoleIn(member, roleDept)
                        ? 'pasará a tener los permisos de ese rol y dejará de tener los de su rol actual en este departamento.'
                        : 'conservará lo que ya tiene y sumará los permisos de ese rol.'}
                    </p>
                  )}
                </div>
                <div className="flex items-center justify-end gap-2 border-t border-border/60 p-lg pt-md">
                  <button
                    type="button"
                    onClick={() => setRoleDept(null)}
                    className="flex h-11 items-center rounded-xl px-4 text-xs font-medium text-muted-foreground transition-colors hover:bg-muted/40 hover:text-foreground md:h-9"
                  >
                    Cancelar
                  </button>
                  <button
                    type="button"
                    onClick={handleSaveRole}
                    disabled={!roleChanged || busy === 'roles'}
                    className="flex h-11 items-center gap-1.5 rounded-xl bg-primary px-4 text-xs font-semibold text-primary-foreground transition-colors hover:bg-primary/90 disabled:opacity-60 md:h-9"
                  >
                    {busy === 'roles' && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                    Cambiar rol
                  </button>
                </div>
              </motion.div>
            </div>
          </>
        )}
      </AnimatePresence>

      <ConfirmDialog
        open={confirmDelete}
        onOpenChange={(o) => !o && setConfirmDelete(false)}
        onConfirm={handleDelete}
        title="¿Eliminar usuario?"
        description={`${member?.full_name || 'Este usuario'} perderá el acceso al panel. Sus diseños se conservan y quedarán marcados como «exmiembro». No se puede deshacer.`}
        confirmLabel="Eliminar usuario"
        variant="danger"
        loading={busy === 'delete'}
      />
    </motion.div>
  );
}
