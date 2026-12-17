import { test, expect, type Page } from './prueba';
import { RUTA_SESION } from './sesion-ruta';

/**
 * La campana y el menú de la foto, con avisos inventados. F2.10: en el ordenador, con el
 * teclado, no se entraba en el panel de la campana.
 *
 * La base es la de producción: los avisos se sirven y se contestan desde aquí, y toda
 * otra escritura se corta. Sin service worker, que en WebKit pasa por detrás de
 * `page.route`.
 */

const haySesion = Boolean(process.env.PLAYWRIGHT_USER && process.env.PLAYWRIGHT_PASS);

const AVISOS = [1, 2, 3].map((n) => ({
  id: `aviso_${n}`,
  type: 'system',
  title: `Aviso ${n}`,
  message: 'Texto inventado.',
  link: n === 1 ? '/ayuda' : null,
  read: false,
  created_at: new Date(Date.now() - n * 60_000).toISOString(),
}));

const campana = (page: Page) => page.getByRole('button', { name: /^avisos/i });
const foto = (page: Page) => page.getByRole('button', { name: /^menú de usuario/i });
const avisos = (page: Page) => page.getByRole('dialog', { name: 'Avisos' });

test.describe('Campana y perfil', () => {
  test.skip(!haySesion, 'Requiere sesión: define PLAYWRIGHT_USER y PLAYWRIGHT_PASS.');
  test.use({ storageState: haySesion ? RUTA_SESION : undefined, serviceWorkers: 'block' });

  test.beforeEach(async ({ page }) => {
    await page.route(/\/(rest|auth|storage|functions)\/v1\/|\/api\//, (ruta) =>
      ['GET', 'HEAD'].includes(ruta.request().method()) ? ruta.continue() : ruta.abort()
    );
    await page.route('**/rest/v1/notifications*', (ruta) => {
      const metodo = ruta.request().method();
      if (metodo === 'GET') return ruta.fulfill({ json: AVISOS });
      if (metodo !== 'HEAD') return ruta.fulfill({ status: 204, body: '' });
      const headers = { 'content-range': '*/3', 'access-control-expose-headers': 'Content-Range' };
      return ruta.fulfill({ status: 200, headers, body: '' });
    });
    await page.goto('/ayuda');
    // El número de sin leer lo pone el navegador: con él, la página ya atiende.
    await expect(page.getByRole('button', { name: 'Avisos (3 sin leer)' })).toBeVisible();
  });

  test('con el teclado se entra en la campana, se recorre y se sale', async ({ page, browserName, isMobile }) => {
    test.skip(isMobile, 'En el móvil no hay teclado.');
    // Safari solo pasa por los botones con Opción.
    const siguiente = browserName === 'webkit' ? 'Alt+Tab' : 'Tab';

    await campana(page).focus();
    await page.keyboard.press('Enter');
    await expect(avisos(page)).toBeVisible();
    await page.keyboard.press(siguiente);
    await expect(avisos(page).getByRole('button', { name: 'Marcar leídos' })).toBeFocused();
    await page.keyboard.press(siguiente);
    await expect(avisos(page).getByRole('button', { name: 'Más acciones' })).toBeFocused();
    await page.keyboard.press(siguiente);
    await expect(avisos(page).getByRole('tab', { name: 'Todo' })).toBeFocused();
    await page.keyboard.press(siguiente);
    await expect(avisos(page).getByRole('button', { name: /^Aviso 1/ })).toBeFocused();

    // En la papelera, Intro borra el aviso y no lo abre.
    await page.keyboard.press(siguiente);
    await page.keyboard.press('Enter');
    await expect(avisos(page).getByText('Aviso 1', { exact: true })).toHaveCount(0);
    await expect(avisos(page)).toBeVisible();

    await page.keyboard.press('Escape');
    await expect(avisos(page)).toHaveCount(0);
    await expect(campana(page)).toBeFocused();
  });

  test('borrar todos pregunta, y cancelar devuelve a la campana', async ({ page }) => {
    await campana(page).click();
    await avisos(page).getByRole('button', { name: 'Más acciones' }).click();
    await page.getByRole('menuitem', { name: 'Borrar todos' }).click();
    await expect(page.getByRole('alertdialog', { name: '¿Borrar todos los avisos?' })).toBeVisible();
    await expect(avisos(page)).toHaveCount(0);
    await page.getByRole('button', { name: 'Cancelar' }).click();
    await expect(campana(page)).toBeFocused();
  });

  test('un aviso que llega se ve sin recargar', async ({ page }) => {
    // Supabase de mentira: acepta cada escucha con lo que pidió y luego anuncia un aviso.
    const escuchas = new Map<string, (mensaje: object) => void>();
    let cortadas = 0;
    await page.routeWebSocket(/\/realtime\/v1\//, (ws) => {
      ws.onMessage((texto) => {
        const { topic, event, payload, ref } = JSON.parse(String(texto));
        const enviar = (mensaje: object) => ws.send(JSON.stringify({ topic, ref: null, ...mensaje }));
        if (event === 'phx_leave') cortadas += 1;
        const pedido: object[] = payload?.config?.postgres_changes ?? [];
        const response = event === 'phx_join' ? { postgres_changes: pedido.map((p, i) => ({ id: i + 1, ...p })) } : {};
        enviar({ event: 'phx_reply', ref, payload: { status: 'ok', response } });
        if (event === 'phx_join') escuchas.set(topic, enviar);
      });
    });
    await page.reload();
    await expect(page.getByRole('button', { name: 'Avisos (3 sin leer)' })).toBeVisible();
    await expect.poll(() => escuchas.size).toBeGreaterThan(0);
    await page.waitForTimeout(500);
    expect(cortadas, 'la escucha sigue abierta').toBe(0);

    await page.route('**/rest/v1/notifications*', (ruta) => {
      const nuevo = { ...AVISOS[0], id: 'aviso_4', title: 'Aviso 4', created_at: new Date().toISOString() };
      if (ruta.request().method() === 'GET') return ruta.fulfill({ json: [nuevo, ...AVISOS] });
      const headers = { 'content-range': '*/4', 'access-control-expose-headers': 'Content-Range' };
      return ruta.fulfill({ status: 200, headers, body: '' });
    });
    for (const enviar of escuchas.values()) {
      const data = { type: 'INSERT', schema: 'public', table: 'notifications', commit_timestamp: '', columns: [], record: {}, errors: null };
      enviar({ event: 'postgres_changes', payload: { ids: [1], data } });
    }
    await expect(page.getByRole('button', { name: 'Avisos (4 sin leer)' })).toBeVisible();
    await campana(page).click();
    await expect(avisos(page).getByText('Aviso 4', { exact: true })).toBeVisible();
  });

  test('tocar fuera cierra la campana y el perfil', async ({ page }) => {
    for (const abrir of [campana(page), foto(page)]) {
      await abrir.click();
      await expect(page.getByRole('dialog')).toBeVisible();
      // Arriba, en el centro: en el móvil, encima de la hoja; en el ordenador, la página.
      await page.mouse.click(page.viewportSize()!.width / 2, 4);
      await expect(page.getByRole('dialog')).toHaveCount(0);
      await expect(abrir).toBeFocused();
    }
  });

  test('cerrar sesión pregunta, y cancelar devuelve a la foto', async ({ page }) => {
    await foto(page).click();
    await page.getByRole('dialog').getByRole('button', { name: /cerrar sesión/i }).click();
    await expect(page.getByRole('alertdialog', { name: '¿Cerrar sesión?' })).toBeVisible();
    await page.getByRole('button', { name: 'Cancelar' }).click();
    await expect(foto(page)).toBeFocused();
  });
});
