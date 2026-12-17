import { describe, expect, it } from 'vitest';
import { failedLinkFromHash, failedLinkFromQuery, failedLinkPath, showsWithSession } from './auth-link';

describe('failedLinkPath', () => {
  it('separa el enlace de la contraseña del de confirmar el correo', () => {
    expect(failedLinkPath('recovery')).toBe('/login?error=auth_error');
    expect(failedLinkPath('email')).toBe('/login?error=confirm_error');
    expect(failedLinkPath('signup')).toBe('/login?error=confirm_error');
  });

  it('sin saber de qué era, ofrece otro enlace', () => {
    expect(failedLinkPath(null)).toBe('/login?error=auth_error');
  });
});

describe('failedLinkFromQuery', () => {
  it('lee lo que ponen nuestras rutas', () => {
    expect(failedLinkFromQuery('auth_error')).toBe('recovery');
    expect(failedLinkFromQuery('confirm_error')).toBe('confirm');
  });

  it('sin error, la entrada de siempre', () => {
    expect(failedLinkFromQuery(undefined)).toBeNull();
    expect(failedLinkFromQuery('')).toBeNull();
  });

  it('no se rompe si la dirección lo trae repetido', () => {
    expect(failedLinkFromQuery(['confirm_error', 'x'])).toBe('confirm');
  });
});

describe('failedLinkFromHash', () => {
  it('lee el error que Supabase deja detrás de la almohadilla', () => {
    expect(
      failedLinkFromHash('#error=access_denied&error_code=otp_expired&error_description=Email+link+is+invalid&sb=')
    ).toBe('recovery');
    expect(failedLinkFromHash('#error_code=otp_expired')).toBe('recovery');
  });

  it('cualquier otra cosa no es un error', () => {
    expect(failedLinkFromHash('')).toBeNull();
    expect(failedLinkFromHash('#')).toBeNull();
    expect(failedLinkFromHash('#message=Confirmation+link+accepted')).toBeNull();
  });
});

describe('showsWithSession', () => {
  it('con la sesión abierta solo se enseña el de contraseña: el de confirmar el correo ya no hace falta', () => {
    expect(showsWithSession('auth_error')).toBe(true);
    expect(showsWithSession('confirm_error')).toBe(false);
    expect(showsWithSession(null)).toBe(false);
  });
});
