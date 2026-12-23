import { test, expect } from '@playwright/test';

/**
 * Arranque de la app sin sesión. Corre en los cuatro proyectos y no necesita
 * credenciales, así que es la red mínima que siempre está activa: si un motor
 * revienta al cargar, salta aquí.
 */

test('el login carga y es usable', async ({ page }) => {
  const errores: string[] = [];
  page.on('pageerror', (e) => errores.push(e.message));

  await page.goto('/login');

  await expect(page.getByRole('heading', { name: 'Entra en PHSPORT' })).toBeVisible();
  await expect(page.locator('#email')).toBeVisible();
  await expect(page.locator('#password')).toBeVisible();
  await expect(page.getByRole('button', { name: 'Entrar' })).toBeEnabled();

  expect(errores, `errores de JS al cargar: ${errores.join(' | ')}`).toHaveLength(0);
});

// El borde de color de lo enfocado solo ayuda a quien se mueve con el teclado (Mario, 2026-12-23).
test('el borde de acento no sale al tocar, y sí al moverse con el teclado', async ({ page }) => {
  await page.goto('/login');
  const conTeclado = () => page.evaluate(() => document.documentElement.hasAttribute('data-keyboard'));
  const borde = () =>
    page.evaluate(() => getComputedStyle(document.activeElement!).getPropertyValue('--mochi-focus-ring').trim());

  await page.locator('#email').click();
  await expect(page.locator('#email')).toBeFocused();
  expect(await conTeclado()).toBe(false);
  expect(await borde()).toBe('transparent');

  await page.keyboard.press('Tab');
  expect(await conTeclado()).toBe(true);
  expect(await borde()).not.toBe('transparent');

  await page.locator('#password').click();
  expect(await conTeclado()).toBe(false);
});

test('la página no se desborda a lo ancho', async ({ page }) => {
  await page.goto('/login');
  // Un desborde horizontal en móvil se cuela con facilidad y se nota mucho.
  const desborde = await page.evaluate(
    () => document.documentElement.scrollWidth > document.documentElement.clientWidth
  );
  expect(desborde, 'la página tiene scroll horizontal').toBe(false);
});

/**
 * Un enlace de recuperar contraseña caducado llevaba a la entrada sin decir nada (F3.11).
 * El error llega de tres formas: lo ve nuestra ruta, lo deja Supabase tras la almohadilla,
 * o se abre la página de la contraseña sin la sesión que da el enlace.
 */
for (const ruta of ['/auth/confirm', '/login#error=access_denied&error_code=otp_expired', '/reset-password']) {
  test(`un enlace que ya no vale lo dice y ofrece otro: ${ruta}`, async ({ page }) => {
    await page.goto(ruta);
    await expect(page.getByRole('heading', { name: 'Ese enlace ya no vale' })).toBeVisible();
    await expect(page.getByRole('button', { name: 'Enviarme otro enlace' })).toBeEnabled();

    await page.getByRole('button', { name: 'Volver a la entrada' }).click();
    await expect(page.getByRole('heading', { name: 'Entra en PHSPORT' })).toBeVisible();
  });
}

/**
 * El llavero rellena y alguien pulsa Intro antes de que cargue el JavaScript: el formulario
 * lo manda el navegador, y la contraseña no puede ir en la dirección.
 */
test.describe('antes de que cargue el JavaScript', () => {
  test.use({ javaScriptEnabled: false });

  test('entrar no pone nada en la dirección', async ({ page }) => {
    await page.goto('/login');
    await page.locator('#email').fill('nadie@ejemplo.com');
    await page.locator('#password').fill('inventada-1');
    const enviado = page.waitForRequest((r) => r.method() === 'POST');
    await page.locator('#password').press('Enter');
    await enviado;
    await expect(page.getByRole('heading', { name: 'Entra en PHSPORT' })).toBeVisible();
    expect(new URL(page.url()).search).toBe('');
  });
});

test('la ruta protegida rebota al login', async ({ page }) => {
  await page.goto('/inicio');
  await expect(page).toHaveURL(/\/login/, { timeout: 15_000 });
});
