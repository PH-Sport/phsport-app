import { describe, it, expect } from 'vitest';
import { invitationExpiryLabel, invitationRoleName, signUpResult } from './invitations';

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

describe('signUpResult: qué toca después de crear la cuenta', () => {
  const user = { identities: [{ id: 'i1' }] };

  it('con sesión, la cuenta ya sirve', () => {
    expect(signUpResult({ user, session: {} })).toBe('ready');
  });
  it('sin sesión, falta confirmar el correo', () => {
    expect(signUpResult({ user, session: null })).toBe('confirm');
  });
  it('un correo que ya tiene cuenta llega sin error y sin identidades', () => {
    expect(signUpResult({ user: { identities: [] }, session: null })).toBe('exists');
  });
  it('sin usuario, ha fallado', () => {
    expect(signUpResult({ user: null, session: null })).toBe('failed');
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
