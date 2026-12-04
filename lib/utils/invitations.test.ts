import { describe, it, expect } from 'vitest';
import { invitationExpiryLabel, invitationRoleName } from './invitations';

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
    expect(invitationRoleName({ role: 'ADMIN', role_id: null }, roles)).toBe('Gestor creativo');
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
