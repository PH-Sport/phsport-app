import { beforeEach, describe, expect, it, vi } from 'vitest';
import { AuthApiError, AuthRetryableFetchError } from '@supabase/supabase-js';

const main = {
  getSession: vi.fn(),
  updateUser: vi.fn(),
};
const check = {
  signInWithPassword: vi.fn(),
  signOut: vi.fn(),
};
const createCheckClient = vi.fn((..._args: unknown[]) => ({ auth: check }));

vi.mock('@/lib/supabase/client', () => ({ createClient: () => ({ auth: main }) }));
vi.mock('@supabase/supabase-js', async (original) => ({
  ...(await original<typeof import('@supabase/supabase-js')>()),
  createClient: (...args: unknown[]) => createCheckClient(...args),
}));

import { changePassword } from './change-password';

const CURRENT = 'la-de-antes';
const NEXT = 'la-de-ahora';

beforeEach(() => {
  vi.clearAllMocks();
  main.getSession.mockResolvedValue({ data: { session: { user: { id: 'u1', email: 'lucia@ejemplo.com' } } }, error: null });
  main.updateUser.mockResolvedValue({ data: {}, error: null });
  check.signInWithPassword.mockResolvedValue({ data: { user: { id: 'u1' } }, error: null });
  check.signOut.mockResolvedValue({ error: null });
});

describe('changePassword', () => {
  it('comprueba la actual con el correo de la sesión y guarda la nueva', async () => {
    expect(await changePassword(CURRENT, NEXT)).toEqual({ ok: true });
    expect(check.signInWithPassword).toHaveBeenCalledWith({ email: 'lucia@ejemplo.com', password: CURRENT });
    expect(main.updateUser).toHaveBeenCalledWith({ password: NEXT, current_password: CURRENT });
  });

  it('la comprueba aparte, sin guardar ni pisar la sesión abierta', async () => {
    await changePassword(CURRENT, NEXT);
    const options = createCheckClient.mock.calls[0][2] as { auth: Record<string, unknown> };
    expect(options.auth).toMatchObject({ persistSession: false, autoRefreshToken: false, detectSessionInUrl: false });
    expect(options.auth.storageKey).toBeTruthy();
  });

  it('con la actual equivocada no toca nada', async () => {
    check.signInWithPassword.mockResolvedValue({ data: {}, error: new AuthApiError('x', 400, 'invalid_credentials') });
    expect(await changePassword('otra', NEXT)).toEqual({
      ok: false,
      field: 'current',
      message: 'Esa no es tu contraseña actual.',
    });
    expect(main.updateUser).not.toHaveBeenCalled();
  });

  it('si no se ha podido comprobar, tampoco', async () => {
    check.signInWithPassword.mockResolvedValue({ data: {}, error: new AuthRetryableFetchError('x', 0) });
    expect(await changePassword(CURRENT, NEXT)).toMatchObject({ ok: false, field: null });
    check.signInWithPassword.mockRejectedValue(new Error('x'));
    expect(await changePassword(CURRENT, NEXT)).toMatchObject({ ok: false, field: null });
    expect(main.updateUser).not.toHaveBeenCalled();
  });

  it('corta, o igual que la actual, ni pregunta al servidor', async () => {
    expect(await changePassword(CURRENT, 'corta')).toMatchObject({ ok: false, field: 'next' });
    expect(await changePassword(CURRENT, CURRENT)).toMatchObject({ ok: false, field: 'next' });
    expect(check.signInWithPassword).not.toHaveBeenCalled();
  });

  it('si la nueva no vale, lo dice en su campo y cierra la sesión de comprobar', async () => {
    main.updateUser.mockResolvedValue({ data: {}, error: new AuthApiError('x', 422, 'same_password') });
    expect(await changePassword(CURRENT, NEXT)).toMatchObject({ ok: false, field: 'next' });
    expect(check.signOut).toHaveBeenCalledWith({ scope: 'local' });
  });

  it('si se corta al comprobar, habla solo de la conexión: no ha cambiado nada', async () => {
    check.signInWithPassword.mockResolvedValue({ data: {}, error: new AuthRetryableFetchError('x', 0) });
    expect(await changePassword(CURRENT, NEXT)).toMatchObject({ message: expect.stringMatching(/No hay conexión/) });
  });

  it('si se corta al guardar, avisa de que puede haber cambiado', async () => {
    main.updateUser.mockResolvedValue({ data: {}, error: new AuthRetryableFetchError('x', 0) });
    expect(await changePassword(CURRENT, NEXT)).toMatchObject({
      ok: false,
      field: null,
      message: expect.stringMatching(/puede que ya se haya cambiado/),
    });
  });

  it('sin sesión no sigue', async () => {
    main.getSession.mockResolvedValue({ data: { session: null }, error: null });
    expect(await changePassword(CURRENT, NEXT)).toMatchObject({ ok: false, field: null, message: expect.stringMatching(/caducado/) });
    expect(check.signInWithPassword).not.toHaveBeenCalled();
  });
});
