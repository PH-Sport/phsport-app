import { describe, it, expect } from 'vitest';
import {
  acceptedMessage,
  groupLinkLabel,
  invitationExpiryLabel,
  invitationRoleName,
  requestWarning,
  sortInvitations,
  type InvitationRow,
  type InvitationUse,
} from './invitations';

const roles = [
  { id: 'r-dis', name: 'Diseñador' },
  { id: 'r-age', name: 'Agente' },
];

describe('invitationRoleName', () => {
  it('usa el rol de verdad cuando la invitación lo tiene', () => {
    expect(invitationRoleName({ role: 'DESIGNER', role_id: 'r-age' }, roles)).toBe('Agente');
  });

  it('no inventa un rol que ya no existe', () => {
    expect(invitationRoleName({ role: 'DESIGNER', role_id: 'r-borrado' }, roles)).toBe('Rol desconocido');
  });

  it('traduce la columna antigua como la base al usarla', () => {
    expect(invitationRoleName({ role: 'ADMIN', role_id: null }, roles)).toBe('Gestor');
    expect(invitationRoleName({ role: 'DESIGNER', role_id: null }, roles)).toBe('Diseñador');
    expect(invitationRoleName({ role: null, role_id: null }, roles)).toBe('Diseñador');
  });
});

describe('invitationExpiryLabel', () => {
  const now = new Date('2026-12-04T10:00:00Z');

  it('cuenta en horas dentro del día que dura una invitación', () => {
    expect(invitationExpiryLabel('2026-12-05T09:30:00Z', now)).toBe('Caduca en 23 h');
    expect(invitationExpiryLabel('2026-12-04T15:59:00Z', now)).toBe('Caduca en 5 h');
  });

  it('en minutos la última hora', () => {
    expect(invitationExpiryLabel('2026-12-04T10:20:00Z', now)).toBe('Caduca en 20 min');
  });

  it('en días si falta más de uno', () => {
    expect(invitationExpiryLabel('2026-12-05T12:00:00Z', now)).toBe('Caduca mañana');
    expect(invitationExpiryLabel('2026-12-08T12:00:00Z', now)).toBe('Caduca en 4 días');
  });

  it('sin fecha, o ya pasada', () => {
    expect(invitationExpiryLabel(null, now)).toBe('Sin caducidad');
    expect(invitationExpiryLabel('2026-12-04T09:00:00Z', now)).toBe('Caducada');
  });
});

const use = (over: Partial<InvitationUse>): InvitationUse => ({
  id: 'u1',
  user_id: 'p1',
  full_name: 'Ana Prueba',
  email: 'ana@prueba.test',
  status: 'pending',
  used_at: '2026-12-17T10:00:00Z',
  resolved_by: null,
  ...over,
});

const invitation = (over: Partial<InvitationRow>): InvitationRow => ({
  id: 'i1',
  token: 't',
  role: null,
  role_id: 'r-age',
  max_uses: 14,
  requires_approval: true,
  created_by: null,
  expires_at: '2026-12-24T10:00:00Z',
  revoked_at: null,
  invitation_state: 'open',
  invitation_uses: [],
  ...over,
});

describe('groupLinkLabel', () => {
  const now = new Date('2026-12-17T10:00:00Z');
  const uses = [use({}), use({ status: 'accepted' }), use({ status: 'rejected' }), use({ status: 'removed' })];

  it('cuenta las plazas ocupadas, no a quien se rechazó o ya no está', () => {
    expect(groupLinkLabel(invitation({ invitation_uses: uses }), now)).toBe('2 de 14 plazas · Caduca en 7 días');
  });
  it('dice por qué ya no sirve', () => {
    expect(groupLinkLabel(invitation({ revoked_at: '2026-12-17T09:00:00Z' }), now)).toBe('0 de 14 plazas · Anulado');
    expect(groupLinkLabel(invitation({ expires_at: '2026-12-17T09:00:00Z' }), now)).toBe('0 de 14 plazas · Caducado');
  });
});

describe('sortInvitations', () => {
  it('reparte a cada uno en su lista', () => {
    const sorted = sortInvitations([
      invitation({
        id: 'g',
        invitation_uses: [
          use({ id: 'tarde', used_at: '2026-12-17T12:00:00Z' }),
          use({ id: 'pronto', used_at: '2026-12-17T09:00:00Z' }),
          use({ id: 'fuera', status: 'removed' }),
          use({ id: 'borrada', status: 'removed', user_id: null }),
          use({ id: 'dentro', status: 'accepted' }),
        ],
      }),
      invitation({ id: 'viva', requires_approval: false, max_uses: 1 }),
      invitation({ id: 'usada', requires_approval: false, max_uses: 1, invitation_state: 'full' }),
      invitation({ id: 'anulado sin nadie', invitation_state: 'gone' }),
      invitation({ id: 'anulado con gente', invitation_state: 'gone', invitation_uses: [use({ id: 'x', status: 'accepted' })] }),
    ]);
    expect(sorted.requests.map((r) => r.id)).toEqual(['pronto', 'tarde']);
    expect(sorted.removed.map((r) => r.id)).toEqual(['fuera']);
    expect(sorted.single.map((i) => i.id)).toEqual(['viva']);
    expect(sorted.groups.map((i) => i.id)).toEqual(['g', 'anulado con gente']);
  });
});

describe('requestWarning', () => {
  const me = use({ id: 'a', full_name: 'José  PÉREZ' });

  it('avisa si el nombre ya está en el equipo, aunque cambien tildes y mayúsculas', () => {
    expect(requestWarning(me, [me], [{ full_name: 'Jose Perez' }])).toContain('en el equipo');
  });
  it('avisa si hay dos solicitudes iguales', () => {
    expect(requestWarning(me, [me, use({ id: 'b', full_name: 'José Pérez' })], [])).toContain('otra solicitud');
  });
  it('y si no, nada', () => {
    expect(requestWarning(me, [me, use({ id: 'b' })], [{ full_name: 'José Pérez Gil' }])).toBeNull();
  });
});

it('el mensaje de WhatsApp lleva el nombre de pila y la dirección', () => {
  expect(acceptedMessage('Ana Prueba Gil', 'https://phsport.app')).toBe(
    'Hola, Ana. Ya tienes acceso a PHSPORT: https://phsport.app. Entra con tu correo y tu contraseña.'
  );
});
