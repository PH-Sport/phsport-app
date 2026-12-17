import { test, expect, type Page } from './prueba';
import { RUTA_SESION } from './sesion-ruta';

/**
 * Los avisos emergentes: dónde salen y qué dejan a mano (F2.12). Se provocan con un
 * guardado que falla, en pantallas que ve cualquier rol.
 *
 * La base es la de producción: los avisos de la campana se sirven desde aquí y toda
 * escritura se contesta con un error. Sin service worker, que en WebKit pasa por detrás
 * de `page.route`.
 */

const haySesion = Boolean(process.env.PLAYWRIGHT_USER && process.env.PLAYWRIGHT_PASS);

const AVISO_SIN_LEER = {
  id: 'aviso_1',
  type: 'system',
  title: 'Aviso 1',
  message: 'Texto inventado.',
  link: null,
  read: false,
  created_at: new Date(Date.now() - 60_000).toISOString(),
};

const campana = (page: Page) => page.getByRole('button', { name: /^avisos/i });
const emergente = (page: Page) => page.getByRole('region', { name: 'Mensajes' }).locator('.mochi-toast');

async function caja(page: Page) {
  // Entra con un muelle: se mide cuando ya no se mueve.
  await emergente(page).evaluate(async (el) => {
    for (let antes = -1; el.getBoundingClientRect().top !== antes; ) {
      antes = el.getBoundingClientRect().top;
      await new Promise((listo) => setTimeout(listo, 100));
    }
  });
  const medida = await emergente(page).boundingBox();
  return { arriba: medida!.y, abajo: medida!.y + medida!.height };
}

test.describe('Avisos emergentes', () => {
  test.skip(!haySesion, 'Requiere sesión: define PLAYWRIGHT_USER y PLAYWRIGHT_PASS.');
  test.use({ storageState: haySesion ? RUTA_SESION : undefined, serviceWorkers: 'block' });

  test.beforeEach(async ({ page }) => {
    await page.route(/\/(rest|auth|storage|functions)\/v1\/|\/api\//, (ruta) =>
      ['GET', 'HEAD', 'OPTIONS'].includes(ruta.request().method())
        ? ruta.continue()
        : ruta.fulfill({ status: 500, json: { message: 'fallo de prueba' } })
    );
    await page.route('**/rest/v1/notifications*', (ruta) => {
      const metodo = ruta.request().method();
      if (metodo === 'GET') return ruta.fulfill({ json: [AVISO_SIN_LEER] });
      if (metodo !== 'HEAD') return ruta.fulfill({ status: 500, json: { message: 'fallo de prueba' } });
      const headers = { 'content-range': '*/1', 'access-control-expose-headers': 'Content-Range' };
      return ruta.fulfill({ status: 200, headers, body: '' });
    });
    await page.goto('/ajustes');
    // El número de sin leer lo pone el navegador: con él, la página ya atiende.
    await expect(page.getByRole('button', { name: 'Avisos (1 sin leer)' })).toBeVisible();
  });

  test('en una pantalla sale abajo, sin tapar la campana ni la barra, y se quita tocándolo', async ({
    page,
    isMobile,
  }) => {
    const alias = page.getByRole('textbox', { name: 'Alias (opcional)' });
    await alias.fill('Alias inventado');
    await alias.blur();
    await expect(emergente(page)).toContainText('No se ha podido guardar el nombre');

    const aviso = await caja(page);
    const alto = page.viewportSize()!.height;
    expect(aviso.arriba).toBeGreaterThan(alto / 2);
    if (isMobile) {
      const barra = await page.getByRole('navigation', { name: 'Navegación principal' }).boundingBox();
      expect(aviso.abajo).toBeLessThanOrEqual(barra!.y);
    } else {
      expect(aviso.abajo).toBeLessThanOrEqual(alto);
    }
    // `trial`: comprueba que se podría pulsar, sin pulsar.
    await campana(page).click({ trial: true });

    await emergente(page).click();
    await expect(emergente(page)).toHaveCount(0);
  });

  test('con una ventana abierta sale arriba, y tocarlo no la cierra', async ({ page, isMobile }) => {
    test.skip(!isMobile, 'En el ordenador la campana es un panel pequeño, no una ventana.');
    const ventana = page.getByRole('dialog', { name: 'Avisos' });
    await campana(page).click();
    await ventana.getByRole('button', { name: 'Marcar leídos' }).click();
    await expect(emergente(page)).toContainText('No se han podido marcar los avisos como leídos');

    expect((await caja(page)).abajo).toBeLessThan(page.viewportSize()!.height / 2);

    await emergente(page).click();
    await expect(emergente(page)).toHaveCount(0);
    await expect(ventana).toBeVisible();
  });
});
