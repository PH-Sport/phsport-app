import { elegir } from './desplegable';
import { test, expect, type Page } from './prueba';
import { RUTA_SESION } from './sesion-ruta';

/**
 * La página Debug y la línea de versión por la que se entra. Solo las abre la cuenta de
 * desarrollador: con otra sesión se salta. Aquí no se cambia de rol: eso escribe en la
 * base. Por si acaso, toda escritura se corta. Ver la app como una persona sí se prueba,
 * porque no sale del navegador.
 */

const haySesion = Boolean(process.env.PLAYWRIGHT_USER && process.env.PLAYWRIGHT_PASS);

const version = (page: Page) => page.getByText(/^PHSPORT · versión \d{4}\.\d{2}$/);
const puerta = (page: Page) => page.getByRole('button', { name: /^PHSPORT · versión/ });
const titulo = (page: Page) => page.getByRole('heading', { name: 'Debug', level: 1 });

test.describe('Debug', () => {
  test.skip(!haySesion, 'Requiere sesión: define PLAYWRIGHT_USER y PLAYWRIGHT_PASS.');
  test.use({ storageState: haySesion ? RUTA_SESION : undefined, serviceWorkers: 'block' });

  test.beforeEach(async ({ page, browserName, isMobile }) => {
    // Ajustes se cuelga aquí, también sin esto: pendiente 16 del estado.
    test.fixme(browserName === 'webkit' && !isMobile, 'Ajustes se cuelga en WebKit de escritorio.');
    // Las funciones de la base que solo leen van por POST: se dejan las que dan las listas.
    await page.route(/\/(rest|auth|storage|functions)\/v1\/|\/api\//, (ruta) => {
      const peticion = ruta.request();
      const lee = /\/rpc\/(my_review_count|profiles_with_permission)/.test(peticion.url());
      return lee || ['GET', 'HEAD'].includes(peticion.method()) ? ruta.continue() : ruta.abort();
    });
    await page.goto('/ajustes');
    await expect(page.getByLabel('Nombre', { exact: true })).toBeVisible();
    await expect(version(page)).toBeVisible();
    test.skip((await puerta(page).count()) === 0, 'Esta sesión no es de una cuenta de desarrollador.');
  });

  test('cinco toques seguidos en la versión abren Debug; menos, no', async ({ page }) => {
    await expect(page.getByText('Probar como rol')).toHaveCount(0);
    await puerta(page).click({ clickCount: 4 });
    await page.waitForTimeout(1000);
    await puerta(page).click();
    await expect(page).toHaveURL(/\/ajustes$/);

    await page.waitForTimeout(1000);
    await puerta(page).click({ clickCount: 5 });
    await expect(page).toHaveURL(/\/ajustes\/debug$/);
    await expect(titulo(page)).toBeVisible();
  });

  test('también se abre con el teclado', async ({ page, isMobile }) => {
    test.skip(isMobile, 'En el móvil no hay teclado.');
    await puerta(page).focus();
    for (let i = 0; i < 5; i++) await page.keyboard.press('Enter');
    await expect(titulo(page)).toBeVisible();
  });

  test('ofrece el acceso total y los roles de la base', async ({ page }) => {
    await page.goto('/ajustes/debug');
    await page.getByRole('combobox', { name: 'Probar como rol' }).click();
    // Que esté, y no que se vea: en táctil la lista la abre el sistema, fuera de la página.
    await expect(page.getByRole('option', { name: 'Acceso total' })).toHaveCount(1);
    expect(await page.getByRole('option').count()).toBeGreaterThan(1);
    await page.keyboard.press('Escape');
  });

  // Viendo como otra persona, guardar escribiría de verdad en el perfil de esa persona.
  test('viendo como una persona, Ajustes solo deja volver, y Debug sigue abierto', async ({ page }) => {
    await page.goto('/ajustes/debug');
    await elegir(page, 'Ver la app como una persona', 1);
    await expect(page).toHaveURL(/\/mi-semana/);

    await page.goto('/ajustes');
    await expect(page.getByText(/^Viendo la app como /)).toBeVisible();
    await expect(page.getByLabel('Nombre', { exact: true })).toHaveCount(0);
    await puerta(page).click({ clickCount: 5 });
    await expect(titulo(page)).toBeVisible();

    await page.getByRole('link', { name: 'Ajustes', exact: true }).last().click();
    await page.getByRole('button', { name: 'Volver a tu cuenta' }).click();
    await expect(page.getByLabel('Nombre', { exact: true })).toBeVisible();
  });
});
