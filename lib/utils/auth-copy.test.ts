import { describe, expect, it } from 'vitest';
import { AuthApiError, AuthRetryableFetchError, AuthSessionMissingError, AuthWeakPasswordError } from '@supabase/supabase-js';
import { authErrorMessage, isUnanswered, queryErrorMessage } from './auth-copy';

const FALLBACK = 'No se ha podido. Inténtalo de nuevo.';
const api = (code: string, status = 400) => new AuthApiError('Some english text', status, code);

describe('authErrorMessage', () => {
  it('traduce lo que puede pasar al entrar', () => {
    expect(authErrorMessage(api('invalid_credentials'), FALLBACK)).toBe('Correo o contraseña incorrectos.');
    expect(authErrorMessage(api('email_not_confirmed'), FALLBACK)).toMatch(/confirmar el correo/);
  });

  it('avisa de los intentos, venga con código o solo con el 429', () => {
    expect(authErrorMessage(api('over_request_rate_limit', 429), FALLBACK)).toMatch(/Demasiados intentos/);
    expect(authErrorMessage(new AuthApiError('x', 429, undefined), FALLBACK)).toMatch(/Demasiados intentos/);
  });

  it('distingue no tener conexión de que el servidor esté caído', () => {
    expect(authErrorMessage(new AuthRetryableFetchError('Failed to fetch', 0), FALLBACK)).toMatch(/conexión/);
    expect(authErrorMessage(new AuthRetryableFetchError('Bad gateway', 502), FALLBACK)).toBe(FALLBACK);
  });

  it('dice por qué no vale una contraseña nueva', () => {
    const weak = (reasons: ('length' | 'characters' | 'pwned')[]) =>
      authErrorMessage(new AuthWeakPasswordError('x', 422, reasons), FALLBACK);
    expect(weak(['length'])).toMatch(/corta/);
    expect(weak(['characters'])).toMatch(/Mezcla/);
    expect(weak(['pwned'])).toMatch(/filtrado/);
    expect(authErrorMessage(api('same_password', 422), FALLBACK)).toMatch(/misma/);
  });

  it('reconoce la contraseña actual equivocada y la sesión caducada', () => {
    expect(authErrorMessage(api('current_password_invalid'), FALLBACK)).toBe('Esa no es tu contraseña actual.');
    expect(authErrorMessage(new AuthSessionMissingError(), FALLBACK)).toMatch(/Vuelve a entrar/);
    expect(authErrorMessage(api('reauthentication_needed'), FALLBACK)).toMatch(/vuelve a entrar/);
  });

  it('nunca enseña el texto en inglés del servidor', () => {
    expect(authErrorMessage(api('algo_nuevo'), FALLBACK)).toBe(FALLBACK);
    expect(authErrorMessage(new Error('Some english text'), FALLBACK)).toBe(FALLBACK);
    expect(authErrorMessage(null, FALLBACK)).toBe(FALLBACK);
  });
});

describe('isUnanswered', () => {
  it('es no saber qué ha hecho el servidor, no que haya dicho que no', () => {
    expect(isUnanswered(new AuthRetryableFetchError('Failed to fetch', 0))).toBe(true);
    expect(isUnanswered(new AuthRetryableFetchError('Gateway timeout', 504))).toBe(true);
    expect(isUnanswered(api('same_password', 422))).toBe(false);
    expect(isUnanswered(null)).toBe(false);
  });
});

describe('queryErrorMessage', () => {
  it('sin respuesta habla de la conexión; con ella, de lo que no se ha podido hacer', () => {
    expect(queryErrorMessage(0, FALLBACK)).toMatch(/No hay conexión/);
    expect(queryErrorMessage(500, FALLBACK)).toBe(FALLBACK);
  });
});
