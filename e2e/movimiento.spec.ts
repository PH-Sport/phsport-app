import { test, expect, type Page } from './prueba';
import { RUTA_SESION } from './sesion-ruta';

/**
 * Lo que se mueve con los muelles de Mochi fuera de sus propias piezas (2026-12-26): la barra
 * lateral y la ficha. Se mira dónde acaba cada cosa, no el ritmo.
 */

const haySesion = Boolean(process.env.PLAYWRIGHT_USER && process.env.PLAYWRIGHT_PASS);

const placa = (page: Page) => page.getByRole('complementary', { name: 'Navegación principal' });

/** Cuánto se separa la burbuja de la fila en la que estás, por arriba y por abajo. */
async function desvio(page: Page): Promise<number> {
  return placa(page).evaluate((aside) => {
    const nav = aside.querySelector('nav')!;
    const fila = nav.querySelector('[aria-current="page"]')!.getBoundingClientRect();
    const burbuja = nav.querySelector(':scope > span')!.getBoundingClientRect();
    return Math.max(Math.abs(fila.top - burbuja.top), Math.abs(fila.bottom - burbuja.bottom));
  });
}

test.describe('Barra lateral', () => {
  test.skip(!haySesion, 'Requiere sesión: define PLAYWRIGHT_USER y PLAYWRIGHT_PASS.');
  test.skip(({ isMobile }) => isMobile, 'En el móvil no hay barra lateral.');
  test.use({ storageState: haySesion ? RUTA_SESION : undefined });

  test('la burbuja acaba justo sobre la sección en la que estás', async ({ page }) => {
    // Desde Ajustes, que no es de la barra: `/disenos` lleva a otra pantalla a quien es solo de Agentes.
    await page.goto('/ajustes');
    await expect(placa(page)).toBeVisible();

    const filas = placa(page).locator('nav a');
    for (const fila of [filas.last(), filas.first()]) {
      await fila.click();
      await expect(fila).toHaveAttribute('aria-current', 'page');
      await expect.poll(() => desvio(page)).toBeLessThan(1);
    }
  });

  test('al plegarla, el contenido la sigue y al volver queda como estaba', async ({ page }) => {
    await page.goto('/disenos');
    const ancho = () => placa(page).evaluate((el) => Math.round(el.getBoundingClientRect().width));
    const hueco = () =>
      page.locator('#main-content').evaluate((el) => Math.round(parseFloat(getComputedStyle(el.parentElement!).paddingLeft)));
    await expect.poll(ancho).toBe(224);
    expect(await hueco()).toBe(248);

    await page.getByRole('button', { name: 'Plegar barra lateral' }).click();
    await expect.poll(ancho).toBe(64);
    await expect.poll(hueco).toBe(88);
    await expect.poll(() => desvio(page)).toBeLessThan(1);

    await page.getByRole('button', { name: 'Expandir barra lateral' }).click();
    await expect.poll(ancho).toBe(224);
    await expect.poll(hueco).toBe(248);
  });

  test('en Ajustes no hay burbuja, y al volver sale ya en su sitio', async ({ page }) => {
    await page.goto('/disenos');
    const burbuja = placa(page).locator('nav > span');
    await expect(burbuja).toHaveCSS('opacity', '1');
    await page.goto('/ajustes');
    await expect(burbuja).toHaveCSS('opacity', '0');
    await placa(page).locator('nav a').last().click();
    await expect(burbuja).toHaveCSS('opacity', '1');
    await expect.poll(() => desvio(page)).toBeLessThan(1);
  });
});
