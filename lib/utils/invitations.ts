import { differenceInCalendarDays, differenceInMinutes } from 'date-fns';

/** Lo que Miembros lee de una invitación. No guarda a quién va: solo el rol y quién la creó. */
export interface InvitationRow {
  id: string;
  /** Columna antigua; manda `role_id` cuando está. */
  role: string | null;
  role_id: string | null;
  created_by: string | null;
  expires_at: string | null;
  created_at: string | null;
}

/**
 * El rol que dará la invitación. Las anteriores a `role_id` solo tienen la
 * columna antigua: se traduce igual que lo hace la base al usarla
 * (`use_invitation`: ADMIN es el rol que gestiona; lo demás, el de diseñador).
 */
export function invitationRoleName(
  invitation: Pick<InvitationRow, 'role' | 'role_id'>,
  roles: readonly { id: string; name: string }[]
): string {
  if (invitation.role_id) {
    return roles.find((r) => r.id === invitation.role_id)?.name ?? 'Rol desconocido';
  }
  return invitation.role === 'ADMIN' ? 'Gestor' : 'Diseñador';
}

/**
 * Cuándo deja de servir, contado para quien la lee. Las invitaciones duran 24
 * horas, así que lo normal es «Caduca en 5 h»; el día solo sale si falta más.
 */
export function invitationExpiryLabel(expiresAt: string | null, now: Date = new Date()): string {
  if (!expiresAt) return 'Sin caducidad';
  const end = new Date(expiresAt);
  const minutes = differenceInMinutes(end, now);
  if (minutes <= 0) return 'Caducada';
  if (minutes < 60) return `Caduca en ${minutes} min`;
  if (minutes < 24 * 60) return `Caduca en ${Math.floor(minutes / 60)} h`;
  const days = differenceInCalendarDays(end, now);
  return days === 1 ? 'Caduca mañana' : `Caduca en ${days} días`;
}

/**
 * Qué ha pasado al crear la cuenta. Con la confirmación de correo activada (lo está),
 * Supabase no abre sesión hasta que se pulsa el enlace, y a un correo que ya tiene
 * cuenta no le da error, para no delatarlo: devuelve un usuario sin identidades.
 */
export function signUpResult(data: {
  user: { identities?: readonly unknown[] } | null;
  session: unknown;
}): 'ready' | 'confirm' | 'exists' | 'failed' {
  if (!data.user) return 'failed';
  if (data.session) return 'ready';
  return data.user.identities?.length === 0 ? 'exists' : 'confirm';
}
