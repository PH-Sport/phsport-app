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
 * (`use_invitation`: ADMIN es «Gestor creativo»; lo demás, «Diseñador»).
 */
export function invitationRoleName(
  invitation: Pick<InvitationRow, 'role' | 'role_id'>,
  roles: readonly { id: string; name: string }[]
): string {
  if (invitation.role_id) {
    return roles.find((r) => r.id === invitation.role_id)?.name ?? 'Rol desconocido';
  }
  return invitation.role === 'ADMIN' ? 'Gestor creativo' : 'Diseñador';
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
