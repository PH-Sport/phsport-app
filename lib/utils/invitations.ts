import { differenceInCalendarDays, differenceInMinutes } from 'date-fns';

/** Qué fue de alguien que usó una invitación. La base nunca enseña las que están a medias. */
export type UseStatus = 'pending' | 'accepted' | 'rejected' | 'removed';

export interface InvitationUse {
  id: string;
  /** Nulo si la cuenta ya no existe: queda el nombre, no el correo. */
  user_id: string | null;
  full_name: string;
  email: string | null;
  status: UseStatus;
  used_at: string;
  resolved_by: string | null;
}

export interface InvitationRow {
  id: string;
  token: string;
  /** Columna antigua; manda `role_id` cuando está. */
  role: string | null;
  role_id: string | null;
  max_uses: number;
  /** Las de grupo: cada persona espera a que la acepten. */
  requires_approval: boolean;
  created_by: string | null;
  expires_at: string | null;
  revoked_at: string | null;
  /** Lo dice la base (`invitation_state`): si el enlace sirve todavía. */
  invitation_state: 'open' | 'full' | 'gone';
  invitation_uses: InvitationUse[];
}

/**
 * El rol que dará la invitación. Las anteriores a `role_id` solo tienen la
 * columna antigua: ADMIN es el rol que gestiona; lo demás, el de diseñador.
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

/** Cuándo deja de servir, contado para quien la lee. */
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

/** Cómo va un enlace de grupo: plazas ocupadas y, si ya no sirve, por qué. */
export function groupLinkLabel(invitation: InvitationRow, now: Date = new Date()): string {
  const taken = invitation.invitation_uses.filter((u) => u.status === 'pending' || u.status === 'accepted').length;
  const seats = `${taken} de ${invitation.max_uses} plazas`;
  if (invitation.revoked_at) return `${seats} · Anulado`;
  if (invitation.expires_at && new Date(invitation.expires_at) <= now) return `${seats} · Caducado`;
  return `${seats} · ${invitationExpiryLabel(invitation.expires_at, now)}`;
}

export interface SortedInvitations {
  /** Quién espera a que le acepten, primero quien más lleva. */
  requests: InvitationUse[];
  /** Las de una persona que aún sirven. */
  single: InvitationRow[];
  /** Los enlaces de grupo: los que sirven, y los que no si alguien los usó. */
  groups: InvitationRow[];
  /** A quién se le quitó el acceso y se le puede devolver. */
  removed: InvitationUse[];
}

export function sortInvitations(invitations: readonly InvitationRow[]): SortedInvitations {
  const uses = invitations.flatMap((i) => i.invitation_uses).filter((u) => u.user_id);
  return {
    requests: uses.filter((u) => u.status === 'pending').sort((a, b) => a.used_at.localeCompare(b.used_at)),
    single: invitations.filter((i) => !i.requires_approval && i.invitation_state === 'open'),
    groups: invitations.filter(
      (i) => i.requires_approval && (i.invitation_state !== 'gone' || i.invitation_uses.length > 0)
    ),
    removed: uses.filter((u) => u.status === 'removed'),
  };
}

const plain = (name: string) =>
  name.normalize('NFD').replace(/\p{M}/gu, '').replace(/\s+/g, ' ').trim().toLowerCase();

/**
 * Algo raro en una solicitud, para mirarlo antes de aceptar. El nombre lo escribe quien pide
 * entrar, así que puede ser un despiste o alguien con el nombre de otro.
 */
export function requestWarning(
  request: Pick<InvitationUse, 'id' | 'full_name'>,
  requests: readonly Pick<InvitationUse, 'id' | 'full_name'>[],
  team: readonly { full_name: string }[]
): string | null {
  const name = plain(request.full_name);
  if (team.some((m) => plain(m.full_name) === name)) return 'Ya hay alguien en el equipo con este nombre.';
  if (requests.some((r) => r.id !== request.id && plain(r.full_name) === name)) {
    return 'Hay otra solicitud con este nombre.';
  }
  return null;
}

/** Lo que se manda por WhatsApp a quien se acaba de aceptar, por si no ve el correo. */
export function acceptedMessage(fullName: string, appUrl: string): string {
  return `Hola, ${fullName.split(' ')[0]}. Ya tienes acceso a PHSPORT: ${appUrl}. Entra con tu correo y tu contraseña.`;
}
