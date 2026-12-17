import { describe, expect, it } from 'vitest';
import { MIN_PASSWORD_LENGTH, PASSWORD_HINT, newPasswordProblem } from './password';

describe('newPasswordProblem', () => {
  it('pide ocho caracteres', () => {
    expect(MIN_PASSWORD_LENGTH).toBe(8);
    expect(PASSWORD_HINT).toBe('Mínimo 8 caracteres.');
    expect(newPasswordProblem('')).toMatch(/corta/);
    expect(newPasswordProblem('1234567')).toMatch(/mínimo 8/);
    expect(newPasswordProblem('12345678')).toBeNull();
  });

  it('cuenta letras y no mitades de emoji', () => {
    expect('🙂🙂🙂🙂'.length).toBe(8);
    expect(newPasswordProblem('🙂🙂🙂🙂')).toMatch(/corta/);
  });

  it('avisa antes del tope del servidor, que va en bytes', () => {
    expect(newPasswordProblem('a'.repeat(72))).toBeNull();
    expect(newPasswordProblem('a'.repeat(73))).toMatch(/larga/);
    expect(newPasswordProblem('ñ'.repeat(37))).toMatch(/larga/);
  });
});
