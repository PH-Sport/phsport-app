import useSWR from 'swr';
import type { PostgrestError } from '@supabase/supabase-js';
import { createClient } from '@/lib/supabase/client';
import { useAuth } from '@/lib/auth/auth-context';
import { departmentsInvitableBy } from '@/lib/utils/access';
import type { InvitationRow } from '@/lib/utils/invitations';

/**
 * ¿Sigue sirviendo? Lo pregunta a la base (`validate_invitation`) y no lo cuenta
 * aquí: los usos se guardan aparte (`invitation_uses`) y quien solo invita en
 * Agentes no puede leerlos, así que vería como pendiente una ya usada.
 */
async function stillValid(id: string): Promise<boolean> {
  const supabase = createClient();
  const { data, error } = await supabase.rpc('validate_invitation', { p_invitation_id: id });
  if (error) throw error;
  return data === true;
}

async function fetchPendingInvitations(): Promise<InvitationRow[]> {
  const supabase = createClient();
  // La RLS ya deja ver solo las que esta cuenta podría crear. Las de jugador
  // (área del futbolista, retirada) no se enseñan aquí.
  const { data, error }: { data: InvitationRow[] | null; error: PostgrestError | null } = await supabase
    .from('invitations')
    .select('id, role, role_id, created_by, expires_at, created_at')
    .is('player_id', null)
    .or(`expires_at.is.null,expires_at.gt.${new Date().toISOString()}`)
    .order('created_at', { ascending: false });
  if (error) throw error;

  const rows = data ?? [];
  const valid = await Promise.all(rows.map((r) => stillValid(r.id)));
  return rows.filter((_, i) => valid[i]);
}

/** Invitaciones creadas y sin usar todavía. Solo las pide quien puede invitar. */
export function usePendingInvitations() {
  const { access, status } = useAuth();
  const allowed = status === 'AUTHENTICATED' && departmentsInvitableBy(access).length > 0;
  const { data, error, isLoading, mutate } = useSWR<InvitationRow[]>(
    allowed ? 'pending-invitations' : null,
    fetchPendingInvitations
  );
  return { invitations: data ?? [], error: error ?? null, isLoading, mutate };
}

/**
 * Anula una invitación: el enlace deja de funcionar. Antes vuelve a mirar que
 * siga sin usarse, porque borrarla se lleva por delante su registro de uso
 * (la base borra en cascada) y una ya usada no tiene nada que anular.
 */
export async function revokeInvitation(id: string): Promise<'revoked' | 'gone'> {
  if (!(await stillValid(id))) return 'gone';
  const supabase = createClient();
  // Si la RLS no lo permite, el borrado no da error: simplemente no borra nada,
  // y el recuento llega a 0. Sin recuento (null) no se sabe: se da por hecho y la
  // lista, que se recarga después, dirá la verdad.
  const { error, count } = await supabase.from('invitations').delete({ count: 'exact' }).eq('id', id);
  if (error) throw error;
  if (count === 0) throw new Error('No se ha podido anular la invitación');
  return 'revoked';
}
