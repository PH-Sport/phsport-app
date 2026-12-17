import useSWR from 'swr';
import type { PostgrestError } from '@supabase/supabase-js';
import { createClient } from '@/lib/supabase/client';
import { useAuth } from '@/lib/auth/auth-context';
import { departmentsInvitableBy, type Department } from '@/lib/utils/access';
import type { InvitationRow } from '@/lib/utils/invitations';

async function fetchInvitations(): Promise<InvitationRow[]> {
  const supabase = createClient();
  // La RLS ya deja ver solo las que esta cuenta podría crear, y quién las usó solo a quien
  // puede aceptar en ese departamento. `invitation_state` es una función de la base.
  const { data, error }: { data: InvitationRow[] | null; error: PostgrestError | null } = await supabase
    .from('invitations')
    .select(
      `id, token, role, role_id, max_uses, requires_approval, created_by, expires_at, revoked_at, invitation_state,
       invitation_uses(id, user_id, full_name, email, status, used_at, resolved_by)`
    )
    .is('player_id', null)
    .order('created_at', { ascending: false });
  if (error) throw error;
  return data ?? [];
}

/** Las invitaciones y quién las ha usado. Solo las pide quien puede invitar. */
export function useInvitations() {
  const { access, status } = useAuth();
  const allowed = status === 'AUTHENTICATED' && departmentsInvitableBy(access).length > 0;
  const { data, error, isLoading, mutate } = useSWR<InvitationRow[]>(
    allowed ? 'invitations' : null,
    fetchInvitations,
    // Alguien puede estar esperando al otro lado.
    { refreshInterval: 30_000 }
  );
  return { invitations: data ?? [], error: error ?? null, isLoading, mutate };
}

const FAILED = 'No se ha podido. Revisa la conexión.';

/** Llama a una función de la base. Lo que esta rechaza viene ya en castellano. */
async function call<T>(name: string, args: Record<string, unknown>): Promise<T> {
  const { data, error } = await createClient().rpc(name, args);
  // P0001 y 42501 son los que escriben nuestras funciones; el resto viene en inglés.
  if (error) {
    const ours = error.code === 'P0001' || (error.code === '42501' && error.message.startsWith('No puedes'));
    throw new Error(ours ? error.message : FAILED);
  }
  return data as T;
}

/** Sin plazas, la de una persona. Con plazas, un enlace de grupo. Devuelve el código del enlace. */
export async function createInvitation(roleId: string, seats: number | null): Promise<string> {
  const rows = await call<{ token: string }[]>('create_invitation', { p_role_id: roleId, p_seats: seats });
  return rows[0].token;
}

/** Falso si ya se había usado, anulado o caducado. */
export const revokeInvitation = (id: string) => call<boolean>('revoke_invitation', { p_invitation_id: id });

/**
 * Acepta, rechaza o devuelve el acceso. `seen` es el estado que había en pantalla: si otra
 * persona se ha adelantado, la base no toca nada y contesta `stale`.
 */
export const resolveRequest = (id: string, accept: boolean, seen: 'pending' | 'removed') =>
  call<'accepted' | 'rejected' | 'stale'>('resolve_access_request', {
    p_use_id: id,
    p_accept: accept,
    p_seen: seen,
  });

/** Falso si ya no lo tenía. */
export const removeAccess = (profileId: string, department: Department) =>
  call<boolean>('remove_department_access', { p_profile_id: profileId, p_department: department });
