import { MIN_PASSWORD_LENGTH } from './password';

/** Lo que se mira de un error de Supabase Auth. El texto no: viene en inglés. */
interface AuthErrorLike {
  name?: string;
  code?: string;
  status?: number;
  reasons?: readonly string[];
}

const OFFLINE = 'No hay conexión. Revísala y vuelve a probar.';
const TOO_MANY = 'Demasiados intentos. Espera unos minutos y vuelve a probar.';

const BY_CODE: Record<string, string> = {
  invalid_credentials: 'Correo o contraseña incorrectos.',
  email_not_confirmed: 'Te falta confirmar el correo. Pulsa el enlace que te enviamos.',
  over_request_rate_limit: TOO_MANY,
  over_email_send_rate_limit: TOO_MANY,
  same_password: 'Es la misma que tenías. Elige otra.',
  // Los tres siguientes solo llegan si en el panel de Supabase se pide la contraseña
  // actual, o haber entrado hace poco, para cambiarla.
  current_password_invalid: 'Esa no es tu contraseña actual.',
  current_password_required: 'Cámbiala desde Ajustes: ahí te pedimos la actual.',
  reauthentication_needed: 'Hace tiempo que entraste. Cierra sesión, vuelve a entrar y cámbiala.',
  user_already_exists: 'Ya hay una cuenta con este correo. Entra con ella.',
  email_exists: 'Ya hay una cuenta con este correo. Entra con ella.',
  email_address_invalid: 'Ese correo no vale. Revísalo.',
};

const BY_WEAKNESS: Record<string, string> = {
  length: `Es corta: mínimo ${MIN_PASSWORD_LENGTH} caracteres.`,
  pwned: 'Esa contraseña se ha filtrado en otras webs. Elige otra.',
  characters: 'Es fácil de adivinar. Mezcla mayúsculas, números y símbolos.',
};

/** Un error de Supabase Auth, en castellano. `fallback`, para lo que no se reconoce. */
export function authErrorMessage(error: unknown, fallback: string): string {
  const { name, code, status, reasons } = (error ?? {}) as AuthErrorLike;

  // Sin respuesta, `status` es 0: es la conexión. Con un 502 es el servidor.
  if (name === 'AuthRetryableFetchError') {
    return status ? fallback : OFFLINE;
  }
  if (name === 'AuthSessionMissingError') return 'Tu sesión ha caducado. Vuelve a entrar.';
  if (name === 'AuthWeakPasswordError') {
    const reason = reasons?.find((r) => r in BY_WEAKNESS);
    return reason ? BY_WEAKNESS[reason] : 'Es fácil de adivinar. Elige otra.';
  }
  if (code && code in BY_CODE) return BY_CODE[code];
  if (status === 429) return TOO_MANY;
  return fallback;
}

/**
 * La petición salió y no volvió respuesta. Al guardar algo importa: puede haberse guardado,
 * y decir solo que no hay conexión da a entender que no.
 */
export function isUnanswered(error: unknown): boolean {
  return (error as AuthErrorLike | null)?.name === 'AuthRetryableFetchError';
}

/** Una consulta a la base que falla. Sin respuesta, la biblioteca pone `status` a 0. */
export function queryErrorMessage(status: number, fallback: string): string {
  return status === 0 ? OFFLINE : fallback;
}
