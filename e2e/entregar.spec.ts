import { test, expect, type Page } from './prueba';
import { RUTA_SESION } from './sesion-ruta';

/**
 * Entregar un diseño desde su ficha, con diseños inventados.
 *
 * La base es la de producción y subir a revisión avisa a personas de verdad: lo que la app
 * envía se apunta y se contesta desde aquí, y cualquier otra escritura se corta y hace
 * fallar la prueba. Sin service worker, que en WebKit se salta `page.route`.
 */

const haySesion = Boolean(process.env.PLAYWRIGHT_USER && process.env.PLAYWRIGHT_PASS);

type Fila = Record<string, unknown> & { id: string };

const enDias = (dias: number) => new Date(Date.now() + dias * 86_400_000).toISOString();
const diseno = (fila: Fila): Fila => ({
  title: 'Diseño inventado',
  type: 'matchday',
  match_home: 'Equipo Uno',
  match_away: 'Equipo Dos',
  deadline_at: enDias(1),
  status: 'BACKLOG',
  review_status: null,
  designer_id: null,
  updated_at: enDias(-1),
  ...fila,
});
const DISENOS = () => [
  diseno({ id: 'dis_1', player: 'Jugador Pendiente', details: 'Encargo inventado.' }),
  diseno({ id: 'dis_2', player: 'Jugador Devuelto', status: 'DELIVERED', delivered_at: enDias(-1), review_status: 'changes' }),
  diseno({ id: 'dis_3', player: 'Jugador En Revisión', status: 'DELIVERED', delivered_at: enDias(-1), review_status: 'pending' }),
  diseno({ id: 'dis_4', player: 'Jugador Entregado', status: 'DELIVERED', delivered_at: enDias(-1) }),
  diseno({ id: 'dis_5', player: 'Jugador Aprobado', status: 'DELIVERED', delivered_at: enDias(-1), review_status: 'approved' }),
];

// Un PNG de un punto: solo hace falta que sea una imagen de verdad.
const IMAGEN = {
  name: 'diseno.png',
  mimeType: 'image/png',
  buffer: Buffer.from(
    'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==',
    'base64'
  ),
};

/** Lo ya hecho, plegado al pie de la lista. */
const PIE = '1 con cambios · 1 en revisión · 2 entregados';

let escapadas: string[] = [];

/** Sirve los diseños inventados y hace de base. Devuelve lo que la app ha enviado. */
async function servir(page: Page) {
  const filas = DISENOS();
  const enviado: string[] = [];
  escapadas = [];
  const esApi = (url: URL) => /\/(rest|storage|functions)\/v1\//.test(url.pathname) || url.pathname.startsWith('/api/');
  await page.route(esApi, (ruta) => {
    const metodo = ruta.request().method();
    // Estas van por POST, como toda función de la base, pero solo leen.
    const soloLee = /\/rpc\/(my_review_count|profiles_with_permission)$/.test(new URL(ruta.request().url()).pathname);
    if (metodo === 'GET' || metodo === 'HEAD' || soloLee) return ruta.fallback();
    escapadas.push(`${metodo} ${ruta.request().url()}`);
    return ruta.abort();
  });
  // Como la cuenta de desarrollador sin rol de prueba: es la única que ve Revisión.
  await page.route('**/rest/v1/profiles*', async (ruta) => {
    if (ruta.request().method() !== 'GET') return ruta.fallback();
    const respuesta = await ruta.fetch();
    const cuerpo = await respuesta.json();
    for (const perfil of [cuerpo].flat()) perfil.dev_role = null;
    return ruta.fulfill({ response: respuesta, json: cuerpo });
  });
  await page.route('**/storage/v1/object/revision/**', (ruta) => {
    if (ruta.request().method() !== 'POST') return ruta.fallback();
    enviado.push('imagen');
    return ruta.fulfill({ json: { Id: 'x', Key: 'x' } });
  });
  await page.route(
    (url) => url.pathname.startsWith('/api/designs'),
    async (ruta) => {
      const req = ruta.request();
      const [, , , id, parte] = new URL(req.url()).pathname.split('/');
      const fila = filas.find((f) => f.id === id);
      if (req.method() === 'GET') {
        if (!id) return ruta.fulfill({ json: { items: filas } });
        if (!fila) return ruta.fulfill({ status: 404, json: { error: 'No existe' } });
        if (parte !== 'reviews') return ruta.fulfill({ json: fila });
        return ruta.fulfill({
          json: { review_status: fila.review_status, approved_by_name: null, approved_at: null, versions: [], votes: [] },
        });
      }
      if (!fila) return ruta.fallback();
      if (parte === 'status') {
        const { status, review_seen: vista } = req.postDataJSON() as { status: string; review_seen?: string | null };
        enviado.push(`${id} ${status}`);
        if (vista !== undefined && vista !== fila.review_status) return ruta.fulfill({ status: 409, json: {} });
        Object.assign(fila, { status, updated_at: enDias(0) }, vista === undefined ? {} : { review_status: null });
        return ruta.fulfill({ json: fila });
      }
      if (parte === 'versions') {
        enviado.push(`${id} a revisión`);
        Object.assign(fila, { status: 'DELIVERED', review_status: 'pending', updated_at: enDias(0) });
        return ruta.fulfill({ status: 201, json: {} });
      }
      return ruta.fallback();
    }
  );
  return enviado;
}

/** Relee el perfil en el navegador: el que resuelve el servidor no pasa por `page.route`. */
async function releerPerfil(page: Page) {
  const leido = page.waitForResponse((r) => r.url().includes('/rest/v1/profiles') && r.request().method() === 'GET');
  const canal = (await page.context().cookies())
    .map((c) => c.name)
    .find((n) => /^sb-.+-auth-token(\.\d+)?$/.test(n))
    ?.replace(/\.\d+$/, '');
  if (!canal) throw new Error('No hay cookie de sesión de Supabase: ¿caducó e2e/.sesion?');
  await page.evaluate((n) => new BroadcastChannel(n).postMessage({ event: 'SIGNED_IN', session: null }), canal);
  await leido;
}

async function abrirDisenos(page: Page) {
  const enviado = await servir(page);
  await page.goto('/disenos');
  await expect(page.getByText('Jugador Pendiente')).toBeVisible();
  await releerPerfil(page);
  return enviado;
}

async function abrirEntregar(page: Page, jugador: string) {
  await page.getByRole('button', { name: new RegExp(jugador) }).first().click();
  // La ficha se aparta y sale la de entregar: las dos llevan el nombre del jugador.
  await page.getByRole('dialog', { name: jugador }).getByRole('button', { name: 'Entregar', exact: true }).click();
  const ventana = page.getByRole('dialog', { name: jugador }).filter({ has: page.getByRole('checkbox') });
  await expect(ventana).toBeVisible();
  return ventana;
}

test.describe('Entregar un diseño, con datos inventados', () => {
  test.skip(!haySesion, 'Requiere sesión: define PLAYWRIGHT_USER y PLAYWRIGHT_PASS.');
  test.use({ storageState: haySesion ? RUTA_SESION : undefined, serviceWorkers: 'block' });
  test.afterEach(() => {
    expect(escapadas, 'Escrituras sin simular: no pueden llegar a la base, que es la de producción.').toEqual([]);
  });

  test('sin revisión: de entrada no se pide imagen y queda entregado', async ({ page }) => {
    const enviado = await abrirDisenos(page);
    const ventana = await abrirEntregar(page, 'Jugador Pendiente');
    await expect(ventana.getByRole('checkbox', { name: 'Necesita revisión' })).not.toBeChecked();
    await expect(ventana.getByText('Encargo inventado.')).toBeVisible();
    await expect(ventana.getByText('Subir diseño')).toHaveCount(0);
    await ventana.getByRole('button', { name: 'Entregar', exact: true }).click();
    await expect(page.getByText('Deshacer')).toBeVisible();
    expect(enviado).toEqual(['dis_1 DELIVERED']);
    await expect(page.getByRole('dialog', { name: 'Jugador Pendiente' }).getByText(/sin revisar/)).toBeVisible();
  });

  test('con revisión: el recuadro sale encima y sin imagen no se entrega', async ({ page }) => {
    const enviado = await abrirDisenos(page);
    const ventana = await abrirEntregar(page, 'Jugador Pendiente');
    const casilla = ventana.getByRole('checkbox', { name: 'Necesita revisión' });
    const entregar = ventana.getByRole('button', { name: 'Entregar', exact: true });
    await casilla.click();
    const recuadro = ventana.getByRole('button', { name: /Subir diseño/ });
    await expect(recuadro).toBeVisible();
    await expect(entregar).toBeDisabled();
    expect((await recuadro.boundingBox())!.y).toBeLessThan((await casilla.boundingBox())!.y);

    await ventana.getByLabel('Imagen del diseño').setInputFiles(IMAGEN);
    await expect(ventana.getByAltText('El diseño que vas a entregar')).toBeVisible();
    await ventana.getByRole('button', { name: 'Quitar' }).click();
    await expect(entregar).toBeDisabled();
    await ventana.getByLabel('Imagen del diseño').setInputFiles(IMAGEN);
    await expect(entregar).toBeEnabled();
    await entregar.click();
    await expect(page.getByText('Entregado. Queda en revisión.')).toBeVisible();
    expect(enviado).toEqual(['imagen', 'imagen', 'dis_1 a revisión']);
  });

  // En el ordenador la ventana se volvía a centrar, y en el móvil la hoja iba por detrás del
  // hueco: la casilla bajaba más de 100 px con el dedo o el ratón todavía encima.
  test('al marcar la casilla, ella y «Entregar» no se mueven', async ({ page }) => {
    await abrirDisenos(page);
    const ventana = await abrirEntregar(page, 'Jugador Pendiente');
    await page.waitForTimeout(900);
    const recorrido = page.evaluate(
      () =>
        new Promise<number[]>((listo) => {
          const vistos: number[] = [];
          const t0 = performance.now();
          const casilla = [...document.querySelectorAll('[role=checkbox]')].at(-1)!;
          const mirar = () => {
            // Recién creado, avisa con el fotograma ya colocado: es lo que se llega a pintar.
            const ro = new ResizeObserver(() => {
              ro.disconnect();
              vistos.push(casilla.getBoundingClientRect().top);
            });
            ro.observe(document.body);
            if (performance.now() - t0 < 1200) requestAnimationFrame(mirar);
            else setTimeout(() => listo(vistos), 50);
          };
          mirar();
        }),
    );
    await ventana.getByRole('checkbox').click();
    const vistos = await recorrido;
    await expect(ventana.getByText('Subir diseño')).toBeVisible();
    expect(vistos.length).toBeGreaterThan(10);
    expect(Math.max(...vistos) - Math.min(...vistos)).toBeLessThan(2);
  });

  test('lo devuelto con cambios se abre con la casilla ya marcada', async ({ page }) => {
    const enviado = await abrirDisenos(page);
    await page.getByRole('button', { name: PIE }).click();
    const ventana = await abrirEntregar(page, 'Jugador Devuelto');
    const casilla = ventana.getByRole('checkbox', { name: 'Necesita revisión' });
    await expect(casilla).toBeChecked();
    await expect(ventana.getByText('Subir diseño')).toBeVisible();
    await casilla.click();
    await ventana.getByRole('button', { name: 'Entregar', exact: true }).click();
    const ficha = page.getByRole('dialog', { name: 'Jugador Devuelto' });
    await expect(ficha.getByText(/sin revisar/)).toBeVisible();
    expect(enviado).toEqual(['dis_2 DELIVERED']);
    // Ya no queda nada que entregar, y deshacer no lo dejaría como estaba: no se ofrece.
    await expect(ficha.getByRole('button', { name: 'Entregar', exact: true })).toHaveCount(0);
    await expect(page.getByText('Deshacer')).toHaveCount(0);
  });

  test('la lista cuenta aparte lo que está en revisión, y lo aprobado es entregado', async ({ page }) => {
    await abrirDisenos(page);
    await page.getByRole('button', { name: PIE }).click();
    await expect(page.getByRole('button', { name: /Jugador Aprobado/ })).toBeVisible();
    await expect(page.getByText('Aprobado', { exact: true })).toHaveCount(0);
  });
});
