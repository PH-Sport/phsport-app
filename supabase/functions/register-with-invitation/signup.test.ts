import { describe, expect, it } from 'vitest';
import { MIN_PASSWORD_LENGTH, newPasswordProblem } from '@/lib/utils/password';
import { parseSignUp } from './signup';

const body = (over: Record<string, unknown> = {}) => ({
  token: 'a'.repeat(32),
  given_name: ' Ana ',
  family_name: 'Prueba',
  email: ' Ana@Prueba.test ',
  password: 'contraseña',
  ...over,
});

describe('parseSignUp', () => {
  it('limpia los huecos y deja el correo en minúsculas', () => {
    expect(parseSignUp(body())).toEqual({
      token: 'a'.repeat(32),
      givenName: 'Ana',
      familyName: 'Prueba',
      alias: null,
      email: 'ana@prueba.test',
      password: 'contraseña',
    });
  });

  it('no deja pasar un rol ni nada que no sea de la lista', () => {
    const parsed = parseSignUp(body({ role: 'ADMIN', kind: 'JUGADOR', reservation: 'x', is_dev: true }));
    expect(Object.keys(parsed as object).sort()).toEqual(['alias', 'email', 'familyName', 'givenName', 'password', 'token']);
  });

  it('el nombre no puede traer saltos ni caracteres invisibles', () => {
    expect(parseSignUp(body({ given_name: 'Ana\nMaría‮​' }))).toMatchObject({ givenName: 'Ana María' });
    expect(parseSignUp(body({ given_name: '​' }))).toBe('invalid');
  });

  it.each([
    ['sin enlace', { token: '' }],
    ['enlace raro', { token: "'; drop table" }],
    ['sin apellido', { family_name: ' ' }],
    ['nombre larguísimo', { given_name: 'a'.repeat(81) }],
    ['correo a medias', { email: 'ana@prueba' }],
    ['correo que no es texto', { email: { $ne: 1 } }],
  ])('%s: no vale', (_, over) => {
    expect(parseSignUp(body(over))).toBe('invalid');
  });

  it('sin cuerpo no revienta', () => {
    expect(parseSignUp(null)).toBe('invalid');
  });

  it('pide la misma contraseña que la app', () => {
    for (const password of ['a'.repeat(MIN_PASSWORD_LENGTH - 1), 'a'.repeat(MIN_PASSWORD_LENGTH), 'ñ'.repeat(36), 'ñ'.repeat(37), '']) {
      const weak = parseSignUp(body({ password })) === 'weak_password';
      expect(weak, password).toBe(newPasswordProblem(password) !== null);
    }
  });
});
