import { AuthSessionMissingError, createClient as createSupabaseClient } from '@supabase/supabase-js';
import { config } from '@/lib/config';
import { createClient } from '@/lib/supabase/client';
import { authErrorMessage, isUnanswered } from '@/lib/utils/auth-copy';
import { newPasswordProblem } from '@/lib/utils/password';

export type ChangePasswordResult =
  | { ok: true }
  /** `field`: en qué campo va el mensaje. Nulo si no es culpa de ninguno. */
  | { ok: false; field: 'current' | 'next' | null; message: string };

const FAILED = 'No se ha podido cambiar la contraseña. Inténtalo de nuevo.';
const MAYBE_SAVED =
  'Se ha cortado la conexión y puede que ya se haya cambiado. Guarda otra vez: si la actual no vale, ya tienes la nueva.';
/** Los que se arreglan escribiendo otra contraseña nueva. */
const NEXT_PASSWORD_CODES = ['weak_password', 'same_password'];

/**
 * Cambia la contraseña de quien tiene la sesión abierta, comprobando antes la actual.
 *
 * La actual se comprueba entrando con ella en un cliente aparte que no guarda nada:
 * hacerlo con el de la app cambiaría la sesión abierta. Se manda también al guardar.
 *
 * Al guardar, Supabase cierra las demás sesiones de la persona y deja esta.
 */
export async function changePassword(current: string, next: string): Promise<ChangePasswordResult> {
  const problem = newPasswordProblem(next);
  if (problem) return { ok: false, field: 'next', message: problem };
  if (next === current) return { ok: false, field: 'next', message: 'Es igual que la actual. Elige otra.' };

  try {
    const supabase = createClient();
    // El correo sale de la sesión y no de la pantalla: la que se comprueba y la que se
    // cambia tienen que ser la misma cuenta.
    const { data, error: sessionError } = await supabase.auth.getSession();
    const email = data.session?.user.email;
    if (!email) {
      return {
        ok: false,
        field: null,
        message: authErrorMessage(sessionError ?? new AuthSessionMissingError(), FAILED),
      };
    }

    // Al crearlo, la biblioteca avisa en la consola de que hay dos clientes. Es por si
    // compartieran `storageKey`: este lleva el suyo y no guarda nada.
    const check = createSupabaseClient(config.supabase.url, config.supabase.anonKey, {
      auth: {
        persistSession: false,
        autoRefreshToken: false,
        detectSessionInUrl: false,
        storageKey: 'phsport-password-check',
      },
    });
    const { error: currentError } = await check.auth.signInWithPassword({ email, password: current });
    if (currentError) {
      return currentError.code === 'invalid_credentials'
        ? { ok: false, field: 'current', message: 'Esa no es tu contraseña actual.' }
        : { ok: false, field: null, message: authErrorMessage(currentError, FAILED) };
    }

    // Variable aparte: los tipos de la versión instalada aún no conocen `current_password`,
    // pero la biblioteca manda lo que reciba.
    const attributes = { password: next, current_password: current };
    const { error } = await supabase.auth.updateUser(attributes);
    if (!error) return { ok: true };

    // Guardar la habría cerrado; como no consta que se haya guardado, se cierra a mano.
    await check.auth.signOut({ scope: 'local' });
    if (isUnanswered(error)) return { ok: false, field: null, message: MAYBE_SAVED };
    return {
      ok: false,
      field: error.code && NEXT_PASSWORD_CODES.includes(error.code) ? 'next' : null,
      message: authErrorMessage(error, FAILED),
    };
  } catch {
    return { ok: false, field: null, message: FAILED };
  }
}
