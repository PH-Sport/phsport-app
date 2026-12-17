import useSWR from 'swr';
import { createClient } from '@/lib/supabase/client';
import { isStaff, toProfile, PROFILE_WITH_ROLES_SELECT } from '@/lib/utils/access';

/**
 * `in`: ya tiene rol. `pending`: espera a que le acepten. `rejected`: su cuenta ya no existe.
 * `out`: existe, pero le han quitado el acceso o nunca lo tuvo.
 */
export type MyAccess = 'in' | 'pending' | 'rejected' | 'out';

async function fetchMyAccess(userId: string): Promise<MyAccess> {
  const supabase = createClient();
  const [profile, use] = await Promise.all([
    supabase.from('profiles').select(PROFILE_WITH_ROLES_SELECT).eq('id', userId).maybeSingle(),
    supabase
      .from('invitation_uses')
      .select('status')
      .eq('user_id', userId)
      .order('used_at', { ascending: false })
      .limit(1)
      .maybeSingle(),
  ]);
  const error = profile.error ?? use.error;
  if (error) throw error;
  if (!profile.data) return 'rejected';
  if (isStaff(toProfile(profile.data))) return 'in';
  return (use.data as { status: string } | null)?.status === 'pending' ? 'pending' : 'out';
}

/** Cómo está el acceso de una cuenta sin rol. Pregunta cada poco: alguien la aceptará. */
export function useMyAccess(userId: string) {
  return useSWR<MyAccess>(`invitations/mine/${userId}`, () => fetchMyAccess(userId), {
    refreshInterval: 5_000,
    revalidateOnFocus: true,
  });
}
