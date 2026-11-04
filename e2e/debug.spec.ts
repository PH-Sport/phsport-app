import { test, expect } from '@playwright/test';
import { RUTA_SESION } from './sesion-ruta';

/**
 * El apartado Debug. Solo lo ve la cuenta de desarrollador: con otra sesión se salta.
 * Aquí no se cambia de rol: eso escribe en la base, y esta prueba no escribe nada.
 * Ver la app como una persona sí se prueba, porque no sale del navegador.
 */

const haySesion = Boolean(process.env.PLAYWRIGHT_USER && process.env.PLAYWRIGHT_PASS);

test.describe('Apartado Debug', () => {
  test.skip(!haySesion, 'Requiere sesión: define PLAYWRIGHT_USER y PLAYWRIGHT_PASS.');
  test.use({ storageState: haySesion ? RUTA_SESION : undefined });

  test.beforeEach(async ({ page, browserName, isMobile }) => {
    // Ajustes se cuelga aquí, también sin este apartado: pendiente 16 del estado.
    test.fixme(browserName === 'webkit' && !isMobile, 'Ajustes se cuelga en WebKit de escritorio.');
    await page.goto('/ajustes');
    await expect(page.getByRole('button', { name: 'Guardar cambios' })).toBeVisible();
    const apartado = page.locator('[data-debug-section]');
    test.skip((await apartado.count()) === 0, 'Esta sesión no es de una cuenta de desarrollador.');
  });

  test('ofrece el acceso total y los roles de la base', async ({ page }) => {
    await page.getByRole('combobox', { name: 'Rol con el que trabajas' }).click();
    await expect(page.getByRole('option', { name: 'Acceso total' })).toBeVisible();
    expect(await page.getByRole('option').count()).toBeGreaterThan(1);
    await page.keyboard.press('Escape');
  });

  test('«Ver como» ya no está en el menú de la cuenta', async ({ page }) => {
    await expect(page.getByText('Ver como', { exact: false })).toHaveCount(0);
  });

  // Viendo como otra persona, guardar escribiría de verdad en el perfil de esa persona.
  test('viendo como una persona, Ajustes solo deja el apartado Debug', async ({ page }) => {
    await page.getByRole('combobox', { name: 'Ver la app como una persona' }).click();
    await page.getByRole('option').nth(1).click();
    await expect(page).toHaveURL(/\/mi-semana/);

    await page.goto('/ajustes');
    await expect(page.locator('[data-debug-section]')).toBeVisible();
    await expect(page.getByRole('button', { name: 'Guardar cambios' })).toHaveCount(0);

    await page.getByRole('combobox', { name: 'Ver la app como una persona' }).click();
    await page.getByRole('option', { name: 'Nadie' }).click();
    await expect(page.getByRole('button', { name: 'Guardar cambios' })).toBeVisible();
  });
});
