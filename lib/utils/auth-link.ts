/**
 * Los enlaces de los correos que ya no valen: caducados, usados o a medias (F3.11).
 * El error puede llegar a la entrada de dos formas: en la dirección, si lo detectan
 * nuestras rutas (`app/auth/*`), o detrás de la almohadilla, si lo detecta Supabase
 * antes de devolver a la persona aquí. Lo de la almohadilla no llega al servidor.
 */

/** Para qué era: cambiar la contraseña o confirmar el correo de una cuenta nueva. */
export type FailedLink = 'recovery' | 'confirm';

const ERROR_PARAM: Record<FailedLink, string> = {
  recovery: 'auth_error',
  confirm: 'confirm_error',
};

/**
 * A dónde va quien trae un enlace que ya no vale. Sin saber de qué era se trata como
 * de contraseña: pedir otro enlace sirve en los dos casos, porque también confirma el correo.
 */
export function failedLinkPath(type: string | null): string {
  const link: FailedLink = type === 'email' || type === 'signup' ? 'confirm' : 'recovery';
  return `/login?error=${ERROR_PARAM[link]}`;
}

export function failedLinkFromQuery(error: string | string[] | undefined): FailedLink | null {
  const value = Array.isArray(error) ? error[0] : error;
  if (!value) return null;
  return value === ERROR_PARAM.confirm ? 'confirm' : 'recovery';
}

/**
 * Si la entrada se enseña también con la sesión abierta. El de la contraseña, sí: si no,
 * quien lo pulsó acababa en Inicio sin saber qué había pasado (F3.11). El de confirmar el
 * correo, no: con sesión ya está confirmado, y la entrada le pedía entrar estando dentro.
 */
export function showsWithSession(error: string | null): boolean {
  return error === ERROR_PARAM.recovery;
}

export function failedLinkFromHash(hash: string): FailedLink | null {
  const params = new URLSearchParams(hash.replace(/^#/, ''));
  return params.has('error') || params.has('error_code') ? 'recovery' : null;
}
