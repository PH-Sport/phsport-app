'use client';

/**
 * Panel de Miembros (dentro de Ajustes) — lenguaje del concepto D.
 * Quién quiere entrar, el equipo (clic → popup), los enlaces de invitación e
 * invitar. Lo ve quien invita o reparte
 * roles en algún departamento, y solo ve a la gente de esos departamentos
 * (`membersVisibleTo`): un responsable ve únicamente a Agentes.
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
 * - Quitar acceso: en el «⋯» de arriba, con su pregunta. Solo para gente de Agentes: le
 *   quita el rol y deja la cuenta, así que se puede devolver.
 * - Eliminar: en el mismo «⋯», con su pregunta. Conserva los diseños del
 *   usuario y sigue siendo solo de quien gestiona roles.
 */

import { useState } from 'react';
import { Plus, Trash2, ChevronRight, MoreHorizontal, UserMinus } from 'lucide-react';
import { toast } from '@/components/ui/toast';
import { format } from 'date-fns';
import { AppWindow } from '@/components/ui/app-window';
import { cn } from '@/lib/utils';
import { PageTransition } from '@/components/ui/page-transition';
import { SkeletonFade } from '@/components/ui/skeleton-fade';
import { Surface } from '@/components/ui/surface';
import { UserAvatar } from '@/components/ui/user-avatar';
import { Button, Menu, Select, Skeleton, TextField } from 'mochi-ui';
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
import { useLastValue } from '@/lib/hooks/use-last-value';
import { CreateInvitationDialog } from '@/components/invitations/create-invitation-dialog';
import { ConfirmDialog } from '@/components/ui/confirm-dialog';
import { removeAccess, useInvitations } from '@/lib/hooks/use-invitations';
import { sortInvitations } from '@/lib/utils/invitations';
import { AccessRequests, RemovedAccess } from './access-requests';
import { InvitationLinks } from './invitation-links';

export function MembersPanel() {
  const { profile, access } = useAuth();
  const { users: allUsers, isLoading: usersLoading, error: usersError, mutate } = useUsersData();
  const managed = departmentsManagedBy(access);
  const canRename = access.can('gestionar_roles');
  const { roles } = useRoles();
  const { invitations, error: invitationsError, mutate: mutateInvitations } = useInvitations();
  const { requests, single, groups, removed } = sortInvitations(invitations);
  // Quien espera o ya no tiene acceso sale en su propia lista, no en la del equipo.
  const outside = new Set([...requests, ...removed].map((u) => u.user_id));
  const users = membersVisibleTo(allUsers, access).filter((m) => !outside.has(m.id));
  const refresh = () => {
    mutate();
    void mutateInvitations();
  };

  const [inviteOpen, setInviteOpen] = useState(false);
  // Quién está abierto. `member` se queda con el último mientras la ventana se cierra.
  const [openedMember, setOpenedMember] = useState<Member | null>(null);
  const member = useLastValue(openedMember);
  const [givenDraft, setGivenDraft] = useState('');
  const [familyDraft, setFamilyDraft] = useState('');
  const [aliasDraft, setAliasDraft] = useState('');
  // Un borrador de rol por departamento: Mario puede tener uno de creativo y
  // otro de Agentes, y cambiar uno no toca el otro.
  const [roleDrafts, setRoleDrafts] = useState<Partial<Record<Department, string>>>({});
  // El departamento cuyo rol se está cambiando: abre la ventana de cambiar rol.
  const [openedDept, setOpenedDept] = useState<Department | null>(null);
  const roleDept = useLastValue(openedDept);
  const [busy, setBusy] = useState<null | 'save' | 'roles' | 'remove' | 'delete'>(null);
  const [confirmRemove, setConfirmRemove] = useState(false);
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

  // Solo en Agentes: es donde entra y sale gente. En creativo se cambia el rol o se elimina.
  const canRemoveAccess =
    !isSelf && managed.includes('agentes') && !!member?.roles.some((r) => r.department === 'agentes');

  const openMember = (m: Member) => {
    setOpenedMember(m);
    setGivenDraft(m.given_name || '');
    setFamilyDraft(m.family_name || '');
    setAliasDraft(m.alias || '');
    setRoleDrafts(Object.fromEntries(managed.map((d) => [d, currentRoleIn(m, d)])));
    setOpenedDept(null);
  };

  const closeMember = () => {
    setOpenedMember(null);
    setOpenedDept(null);
  };

  const openRoleWindow = (d: Department) => {
    setRoleDrafts((prev) => ({ ...prev, [d]: currentRoleIn(member, d) }));
    setOpenedDept(d);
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
      throw new Error('No se ha podido guardar. Revisa la conexión.');
    });
    if (!res.ok) {
      const data = await res.json().catch(() => ({}));
      throw new Error(data.error || 'No se ha podido guardar');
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
      toast.error(e instanceof Error ? e.message : 'No se ha podido guardar');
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
      toast.error(e instanceof Error ? e.message : 'No se ha podido cambiar el rol');
    } finally {
      setBusy(null);
    }
  };

  const handleRemoveAccess = async () => {
    if (!member) return;
    setBusy('remove');
    try {
      const removed = await removeAccess(member.id, 'agentes');
      if (removed) toast.success('Acceso quitado');
      else toast('Ya no tenía acceso.');
      closeMember();
    } catch (e) {
      toast.error((e as Error).message);
    } finally {
      setBusy(null);
      setConfirmRemove(false);
      refresh();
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
      toast.success('Usuario eliminado');
      mutate();
      setConfirmDelete(false);
      closeMember();
    } catch (e) {
      // supabase.functions.invoke envuelve el error; el cuerpo real ({ error }) viene en context.
      let msg = 'No se ha podido eliminar el usuario';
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
    <div className="space-y-4">
      <AccessRequests requests={requests} team={allUsers.filter((m) => m.roles.length > 0)} onChanged={refresh} />
      {invitationsError && invitations.length === 0 && (
        <p className="px-1 text-sm text-muted-foreground">
          No se ha podido mirar si alguien quiere entrar.{' '}
          <button
            type="button"
            onClick={() => void mutateInvitations()}
            className="font-medium text-foreground underline underline-offset-2"
          >
            Reintentar
          </button>
        </p>
      )}

      {/* Filas compactas en una tarjeta, y no una tarjeta grande por persona (fase E
          del plan de Mochi, 2026-12-01): con el equipo entero se ve de un vistazo.
          Cada fila abre la ventana de la persona; invitar va al pie. */}
      <div>
        <Surface padded="rows">
          {/* Mientras carga, o si falla, la tarjeta no puede quedarse solo con
              «Invitar miembro»: parecía que no había nadie en el equipo (F3.6 de la
              auditoría del 2026-12-02). */}
          <PageTransition
            entrance={false}
            loading={users.length === 0 && usersLoading}
            skeleton={
              <SkeletonFade>
                <ul aria-label="Cargando el equipo">
                  {[0, 1, 2].map((i) => (
                    <li key={i} className="flex min-h-14 items-center gap-3 px-3 py-2">
                      <Skeleton shape="circle" size={36} />
                      <Skeleton shape="block" width={160} height={16} />
                    </li>
                  ))}
                </ul>
              </SkeletonFade>
            }
          >
            {users.length === 0 && usersError && (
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
                    className="flex min-h-14 w-full items-center gap-3 rounded-nested px-3 py-2 text-left outline-none transition-colors hover:bg-muted/50 focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring"
                  >
                    <UserAvatar
                      name={m.full_name}
                      src={m.avatar_url}
                      className="h-9 w-9 shrink-0"
                      fallbackClassName={cn('text-xs font-semibold', VIEW_MODE_ACCENT[viewModeFor(m)])}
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
          </PageTransition>

          {departmentsInvitableBy(access).length > 0 && (
            <button
              type="button"
              onClick={() => setInviteOpen(true)}
              className="mt-1 flex min-h-12 w-full items-center gap-3 rounded-nested px-3 text-left text-sm font-medium text-muted-foreground outline-none transition-colors hover:bg-muted/50 hover:text-foreground focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring"
            >
              <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-dashed border-border">
                <Plus className="h-4 w-4" aria-hidden />
              </span>
              Invitar miembro
            </button>
          )}
        </Surface>
      </div>

      <InvitationLinks
        single={single}
        groups={groups}
        roles={roles}
        people={allUsers}
        onChanged={() => void mutateInvitations()}
      />

      <RemovedAccess removed={removed} onChanged={refresh} />

      <CreateInvitationDialog
        open={inviteOpen}
        onOpenChange={setInviteOpen}
        onCreated={refresh}
      />

      {/* ───── Ventana de una persona ───── */}
      {member && (
        <AppWindow
          open={openedMember !== null}
          onOpenChange={(open) => !open && closeMember()}
          title={
            <span className="flex items-center gap-3">
              {/* Oculta al lector de pantalla: leería las iniciales pegadas al nombre. */}
              <span aria-hidden className="shrink-0">
                <UserAvatar
                  name={member.full_name}
                  src={member.avatar_url}
                  className="h-10 w-10"
                  fallbackClassName={cn('text-sm font-semibold', VIEW_MODE_ACCENT[viewModeFor(member)])}
                />
              </span>
              <span className="min-w-0">{member.full_name || 'Sin nombre'}</span>
            </span>
          }
          headerActions={
            // Lo que casi nunca se hace: dentro de un «⋯», con su pregunta.
            canRemoveAccess || (!isSelf && access.can('gestionar_roles')) ? (
              <Menu
                label="Más acciones"
                placement="bottom-end"
                items={[
                  ...(canRemoveAccess
                    ? [
                        {
                          id: 'quitar-acceso',
                          label: 'Quitar acceso',
                          icon: <UserMinus className="h-4 w-4" />,
                          onSelect: () => setConfirmRemove(true),
                        },
                      ]
                    : []),
                  ...(access.can('gestionar_roles')
                    ? [
                        {
                          id: 'eliminar',
                          label: 'Eliminar usuario',
                          icon: <Trash2 className="h-4 w-4" />,
                          destructive: true,
                          onSelect: () => setConfirmDelete(true),
                        },
                      ]
                    : []),
                ]}
              >
                <Button variant="surface" size="sm" iconOnly aria-label="Más acciones">
                  <MoreHorizontal className="h-4 w-4" />
                </Button>
              </Menu>
            ) : undefined
          }
          actions={
            <>
              <Button variant="surface" onClick={closeMember}>
                Cancelar
              </Button>
              {/* Renombrar exige gestionar_roles en la API; sin él, el botón solo devolvía un error. */}
              {canRename && (
                <Button
                  variant="accent"
                  onClick={handleSaveName}
                  status={busy === 'save' ? 'loading' : 'idle'}
                  loadingLabel="Guardando"
                >
                  Guardar
                </Button>
              )}
            </>
          }
        >
          <div className="space-y-4">
            <div className="grid grid-cols-2 gap-3">
              <TextField label="Nombre" value={givenDraft} onValueChange={setGivenDraft} disabled={!canRename} />
              <TextField
                label="Primer apellido"
                value={familyDraft}
                onValueChange={setFamilyDraft}
                disabled={!canRename}
              />
            </div>
            <TextField
              label="Alias (opcional)"
              description="Se verá en vez del nombre."
              value={aliasDraft}
              onValueChange={setAliasDraft}
              disabled={!canRename}
              placeholder={givenDraft || 'Nombre para mostrar'}
            />
            {/* El rol, a la vista pero como texto: se cambia aparte, con «Cambiar». */}
            <div className="space-y-1.5">
              {roleDepartments.length === 0 ? (
                <p className="text-sm text-muted-foreground">Sin rol</p>
              ) : (
                roleDepartments.map((d) => {
                  const current = member.roles.find((r) => r.department === d);
                  return (
                    <div key={d} className="flex min-h-9 items-center gap-2 text-sm">
                      <span className="text-muted-foreground">
                        {d === 'creativo' ? 'Rol en creativo' : 'Rol en Agentes'}
                      </span>
                      <span className="min-w-0 flex-1 font-medium">{current?.name ?? 'Sin rol'}</span>
                      {!isSelf && managed.includes(d) && (
                        <Button variant="surface" size="sm" onClick={() => openRoleWindow(d)}>
                          Cambiar
                        </Button>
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
        </AppWindow>
      )}

      {/* La ventana de cambiar rol, encima de la de la persona. Elegir aquí no guarda
          nada: el cambio se hace con su propio botón. Con dos departamentos, «dejará
          de tener los del actual» solo es cierto si ya tenía rol en ESE departamento;
          si no, conserva el del otro y suma este. */}
      {member && roleDept && (
        <AppWindow
          open={openedMember !== null && openedDept !== null}
          onOpenChange={(open) => !open && setOpenedDept(null)}
          title={`Cambiar el rol de ${member.full_name || 'esta persona'}`}
          description={roleDept === 'creativo' ? 'En creativo.' : 'En Agentes.'}
          actions={
            <>
              <Button variant="surface" onClick={() => setOpenedDept(null)}>
                Cancelar
              </Button>
              <Button
                variant="accent"
                onClick={handleSaveRole}
                disabled={!roleChanged && busy !== 'roles'}
                status={busy === 'roles' ? 'loading' : 'idle'}
                loadingLabel="Cambiando"
              >
                Cambiar rol
              </Button>
            </>
          }
        >
          <div className="space-y-2">
            <Select
              label="Rol"
              placeholder="Sin rol"
              value={roleDrafts[roleDept] ?? ''}
              onValueChange={(v) => setRoleDrafts((prev) => ({ ...prev, [roleDept]: v }))}
              options={roles.filter((r) => r.department === roleDept).map((r) => ({ value: r.id, label: r.name }))}
            />
            {/* Lo que se da, antes de darlo. */}
            {draftRole && <p className="px-1 text-xs text-muted-foreground">{roleSummary(draftRole)}</p>}
            {roleChanged && (
              <p className="px-1 text-xs text-muted-foreground">
                {currentRoleIn(member, roleDept)
                  ? 'Sustituye al rol que tiene ahora en este departamento.'
                  : 'Se suma a lo que ya tiene.'}
              </p>
            )}
          </div>
        </AppWindow>
      )}

      <ConfirmDialog
        open={confirmRemove}
        onOpenChange={(o) => !o && setConfirmRemove(false)}
        onConfirm={handleRemoveAccess}
        title={`¿Quitar el acceso a ${member?.full_name || 'esta persona'}?`}
        description="Dejará de ver la cartera y el Mercado. Se le puede devolver."
        confirmLabel="Quitar acceso"
        variant="danger"
        loading={busy === 'remove'}
      />

      <ConfirmDialog
        open={confirmDelete}
        onOpenChange={(o) => !o && setConfirmDelete(false)}
        onConfirm={handleDelete}
        title={`¿Eliminar a ${member?.full_name || 'este usuario'}?`}
        description="Perderá el acceso, pero sus diseños se quedan. No se puede deshacer."
        confirmLabel="Eliminar usuario"
        variant="danger"
        loading={busy === 'delete'}
      />
    </div>
  );
}
