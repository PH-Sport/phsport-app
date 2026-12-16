/**
 * Mínimo para contraseñas NUEVAS (invitación, contraseña nueva y cambio desde Ajustes).
 * Entrar no lo mira: hay cuentas anteriores con 6 y tienen que poder seguir entrando.
 */
export const MIN_PASSWORD_LENGTH = 8;

/** Tope de Supabase, en bytes y no en letras: una «ñ» ocupa dos. */
const MAX_PASSWORD_BYTES = 72;

export const PASSWORD_HINT = `Mínimo ${MIN_PASSWORD_LENGTH} caracteres.`;

/** Qué le falta a una contraseña nueva, dicho para quien la escribe. Nulo si vale. */
export function newPasswordProblem(password: string): string | null {
  // Por letras, como cuenta el servidor: `length` daría dos por cada emoji.
  if ([...password].length < MIN_PASSWORD_LENGTH) {
    return `Es corta: mínimo ${MIN_PASSWORD_LENGTH} caracteres.`;
  }
  if (new TextEncoder().encode(password).length > MAX_PASSWORD_BYTES) {
    return 'Es demasiado larga. Prueba con una más corta.';
  }
  return null;
}
