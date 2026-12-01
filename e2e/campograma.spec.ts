import { test, expect, type Page } from '@playwright/test';
import { RUTA_SESION } from './sesion-ruta';

/**
 * El campograma, solo lo que no depende de quién esté en la cartera: aquí no se
 * compara ningún nombre ni se guardan capturas, porque el repositorio es público
 * y la cartera lleva datos de menores.
 */

const haySesion = Boolean(process.env.PLAYWRIGHT_USER && process.env.PLAYWRIGHT_PASS);

/** Campo y Lista se cambian desde la navegación: la barra lateral o la de abajo. */
async function irA(page: Page, href: string) {
  await page.locator(`a[href="${href}"]:visible`).first().click();
  await expect(page).toHaveURL(new RegExp(`${href}$`));
}

test.describe('Campograma', () => {
  test.skip(!haySesion, 'Requiere sesión: define PLAYWRIGHT_USER y PLAYWRIGHT_PASS.');
  test.use({ storageState: haySesion ? RUTA_SESION : undefined });

  test.beforeEach(async ({ page }) => {
    await page.goto('/campograma');
    await expect(page.locator('[data-position]')).toHaveCount(11);
  });

  test('un disco abre su lista, se entra en una ficha y se vuelve', async ({ page }) => {
    await page.locator('[data-position]:has(b)').first().click();
    const filas = page.locator('[data-player]');
    await expect(filas.first()).toBeVisible();
    const cuantas = await filas.count();

    await filas.first().click();
    await expect(page.getByRole('dialog').locator('dl')).toBeVisible();

    await page.getByRole('button', { name: /^Volver a/ }).click();
    await expect(filas).toHaveCount(cuantas);

    await page.keyboard.press('Escape');
    await expect(filas).toHaveCount(0);
  });

  test('Lista, desde la navegación, enseña filas y se vuelve al campo', async ({ page }) => {
    await irA(page, '/campograma/lista');
    await expect(page.locator('[data-position]')).toHaveCount(0);
    await expect(page.locator('[data-list-row]:visible, [data-table-row]:visible').first()).toBeVisible();

    await irA(page, '/campograma');
    await expect(page.locator('[data-position]')).toHaveCount(11);
  });

  test('al pasar de Campo a Lista se conserva la búsqueda', async ({ page }) => {
    const lupa = page.getByRole('button', { name: 'Buscar', exact: true });
    if (await lupa.isVisible()) await lupa.click();
    await page.getByRole('searchbox').fill('zzzzzz');
    await expect(page.locator('[data-no-results]')).toBeVisible();

    await irA(page, '/campograma/lista');
    await expect(page.getByRole('searchbox')).toHaveValue('zzzzzz');
    await expect(page.locator('[data-no-results]')).toBeVisible();
  });

  test('una búsqueda sin coincidencias apaga los discos y lo dice', async ({ page }) => {
    const lupa = page.getByRole('button', { name: 'Buscar', exact: true });
    if (await lupa.isVisible()) await lupa.click();
    await page.getByRole('searchbox').fill('zzzzzz');

    await expect(page.locator('[data-no-results]')).toBeVisible();
    await expect(page.locator('[data-position]:disabled')).toHaveCount(11);
  });
});

/**
 * Con una cartera inventada, servida en lugar de la de verdad: es la forma de probar
 * lo que hoy ningún jugador real dispara, sin datos de nadie en el repositorio.
 */
const CATEGORIAS = [
  { id: 'cat_a', name: 'Categoría A', short_name: 'Cat A', coach: null },
  { id: 'cat_b', name: 'Categoría B', short_name: 'Cat B', coach: null },
];
const jugador = (fila: Record<string, unknown>) => ({
  birth_year: 2003,
  owner_club: 'Club Inventado',
  situation: null,
  loaned_to: null,
  photo_url: null,
  deactivated_at: null,
  ...fila,
});
const JUGADORES = [
  jugador({ id: 'a1', name: 'Prueba Alfa', position: 'MC', category_id: 'cat_a' }),
  jugador({ id: 'a2', name: 'Prueba Sin Datos', birth_year: null, owner_club: null, position: 'DEL', category_id: 'cat_a' }),
  jugador({ id: 'b1', name: 'Prueba Beta', position: 'MC', category_id: 'cat_b' }),
];

async function conCarteraInventada(page: Page) {
  await page.route('**/rest/v1/portfolio_players*', (ruta) => ruta.fulfill({ json: JUGADORES }));
  await page.route('**/rest/v1/portfolio_categories*', (ruta) => ruta.fulfill({ json: CATEGORIAS }));
  await page.route('**/rest/v1/portfolio_changes*', (ruta) => ruta.fulfill({ json: [] }));
  await page.goto('/campograma');
  await expect(page.locator('[data-position]')).toHaveCount(11);
}

test.describe('Campograma, con una cartera inventada', () => {
  test.skip(!haySesion, 'Requiere sesión: define PLAYWRIGHT_USER y PLAYWRIGHT_PASS.');
  // Sin service worker: en WebKit, lo que pasa por él no lo ve `page.route` y
  // llegaría la cartera de verdad (ver «editar con una cartera inventada»).
  test.use({ storageState: haySesion ? RUTA_SESION : undefined, serviceWorkers: 'block' });

  test('sin año ni club se lee «sin confirmar», sin huecos', async ({ page }) => {
    await conCarteraInventada(page);
    await page.locator('[data-position="DEL"]').click();
    await expect(page.locator('[data-player]').getByText('sin confirmar')).toHaveCount(2);
    await page.keyboard.press('Escape');

    await irA(page, '/campograma/lista');
    const fila = page.locator('[data-list-row]:visible, [data-table-row]:visible').filter({ hasText: 'Prueba Sin Datos' });
    await expect(fila.getByText('sin confirmar')).toHaveCount(2);
  });

  test('un fallo al revalidar no tapa la cartera ya cargada', async ({ page }) => {
    await conCarteraInventada(page);
    await page.unroute('**/rest/v1/portfolio_players*');
    await page.route('**/rest/v1/portfolio_players*', (ruta) => ruta.abort());

    // SWR no vuelve a pedir nada hasta pasados cinco segundos de la última vez.
    await page.waitForTimeout(5500);
    const peticion = page.waitForRequest('**/rest/v1/portfolio_players*');
    await page.evaluate(() => window.dispatchEvent(new Event('focus')));
    await peticion;
    await page.waitForTimeout(500);

    await expect(page.getByText('No se pudo cargar la cartera')).toHaveCount(0);
    await expect(page.locator('[data-position]')).toHaveCount(11);
  });

  test('buscando en móvil, avisa de las coincidencias de otra categoría', async ({ page, isMobile }) => {
    test.skip(!isMobile, 'Desde lg las pestañas ya dicen cuántas hay en cada una.');
    await conCarteraInventada(page);
    await page.getByRole('button', { name: 'Buscar', exact: true }).click();
    await page.getByRole('searchbox').fill('prueba');

    await expect(page.locator('[data-no-results]')).toHaveCount(0);
    await page.locator('[data-jump="cat_b"]').click();
    await expect(page.locator('[data-position="MC"]')).toBeEnabled();
    await expect(page.locator('[data-position="DEL"]')).toBeDisabled();
  });

  // Safari de iOS solo saca el teclado si el foco llega dentro del propio toque.
  test('la lupa deja el foco en el campo en el mismo toque', async ({ page, isMobile }) => {
    test.skip(!isMobile, 'En escritorio el buscador ya está abierto.');
    await conCarteraInventada(page);
    const enfocado = await page.evaluate(() => {
      const lupa = document.querySelector<HTMLButtonElement>('button[aria-label="Buscar"]');
      lupa?.click();
      return document.activeElement?.getAttribute('type');
    });
    expect(enfocado).toBe('search');
  });
});

/**
 * Alta y edición sin escribir en la base: la cartera inventada se sirve desde aquí,
 * y lo que la app envía se apunta en lugar de llegar a la base.
 *
 * Dos barreras, porque la base es la de producción. Una: sin service worker. En
 * WebKit, lo que pide la app a través de él no pasa por `page.route`, y el
 * 2026-11-10 un alta llegó así a la base de verdad. Dos: si aun así se escapa algo,
 * no puede escribir: las categorías inventadas no existen y los ids no son uuid, así
 * que la base lo rechaza.
 */
interface Envio {
  metodo: string;
  url: string;
  cuerpo: Record<string, unknown> | null;
}

async function conCarteraEditable(page: Page, { recargaLenta = false } = {}) {
  const filas: Record<string, unknown>[] = JUGADORES.map((j) => ({ ...j, division: null }));
  const envios: Envio[] = [];
  await page.route('**/rest/v1/portfolio_players*', async (ruta) => {
    const req = ruta.request();
    if (req.method() === 'GET') {
      // Con mala cobertura, la recarga de después de guardar tarda: así se ve qué
      // queda en pantalla mientras tanto.
      if (recargaLenta && envios.length > 0) await new Promise((r) => setTimeout(r, 2500));
      const url = req.url();
      if (url.includes('deactivated_at=not.is.null')) return ruta.fulfill({ json: filas.filter((f) => f.deactivated_at) });
      return ruta.fulfill({ json: filas.filter((f) => !f.deactivated_at) });
    }
    const cuerpo = req.postDataJSON() as Record<string, unknown>;
    envios.push({ metodo: req.method(), url: req.url(), cuerpo });
    if (req.method() === 'POST') {
      filas.push({ ...JUGADORES[0], ...cuerpo, id: 'nuevo1', division: null });
      return ruta.fulfill({ status: 201, json: [{ id: 'nuevo1' }] });
    }
    const id = new URL(req.url()).searchParams.get('id')?.replace('eq.', '') ?? '';
    const fila = filas.find((f) => f.id === id);
    if (fila) Object.assign(fila, cuerpo);
    return ruta.fulfill({ json: [{ id }] });
  });
  await page.route('**/rest/v1/portfolio_categories*', (ruta) => ruta.fulfill({ json: CATEGORIAS }));
  await page.route('**/rest/v1/portfolio_changes*', (ruta) =>
    ruta.fulfill({
      json: [
        {
          id: 2,
          action: 'update',
          changes: { owner_club: { old: null, new: 'Club Beta' }, position: { old: 'MC', new: 'DEL' } },
          created_at: '2026-11-10T10:00:00Z',
          actor: { display_name: 'Alguien Inventado' },
        },
        { id: 1, action: 'create', changes: {}, created_at: '2026-10-12T10:00:00Z', actor: null },
      ],
    })
  );
  await page.goto('/campograma');
  await expect(page.locator('[data-position]')).toHaveCount(11);
  return envios;
}

const abrirAlta = (page: Page) =>
  page.locator('button[aria-label="Nuevo jugador"]:visible, button:visible:has-text("Nuevo jugador")').first().click();

async function elegir(page: Page, campo: string, opcion: string) {
  await page.getByRole('combobox', { name: campo }).click();
  await page.getByRole('option', { name: opcion, exact: true }).click();
}

test.describe('Campograma, editar con una cartera inventada', () => {
  test.skip(!haySesion, 'Requiere sesión: define PLAYWRIGHT_USER y PLAYWRIGHT_PASS.');
  test.use({ storageState: haySesion ? RUTA_SESION : undefined, serviceWorkers: 'block' });

  test('dar de alta envía lo escrito, con lo vacío a nulo, y abre la ficha nueva', async ({ page }) => {
    const envios = await conCarteraEditable(page);
    await abrirAlta(page);
    await page.getByLabel('Nombre').fill('  Prueba Nueva ');
    await elegir(page, 'Demarcación', 'Delantero');
    await page.getByLabel('Año').fill('2004');
    await page.getByRole('button', { name: 'Dar de alta' }).click();

    await expect(page.getByRole('dialog').getByRole('heading', { name: 'Prueba Nueva' })).toBeVisible();
    expect(envios).toHaveLength(1);
    expect(envios[0].metodo).toBe('POST');
    expect(envios[0].cuerpo).toEqual({
      name: 'Prueba Nueva',
      position: 'DEL',
      category_id: 'cat_a',
      birth_year: 2004,
      owner_club: null,
      situation: null,
      loaned_to: null,
      division: null,
      photo_url: null,
    });
  });

  test('un año de dos cifras se dice en el formulario y no se envía', async ({ page }) => {
    const envios = await conCarteraEditable(page);
    await abrirAlta(page);
    await page.getByLabel('Nombre').fill('Prueba Nueva');
    await elegir(page, 'Demarcación', 'Delantero');
    await page.getByLabel('Año').fill('04');
    await page.getByRole('button', { name: 'Dar de alta' }).click();

    await expect(page.getByText('El año va con cuatro cifras')).toBeVisible();
    expect(envios).toHaveLength(0);
  });

  test('con el mismo nombre y año pregunta, y deja guardar si es otra persona', async ({ page }) => {
    const envios = await conCarteraEditable(page);
    await abrirAlta(page);
    await page.getByLabel('Nombre').fill('prueba alfa');
    await elegir(page, 'Demarcación', 'Mediocentro');
    await page.getByLabel('Año').fill('2003');
    await page.getByRole('button', { name: 'Dar de alta' }).click();

    await expect(page.locator('[data-duplicate-warning]')).toBeVisible();
    expect(envios).toHaveLength(0);
    await page.getByRole('button', { name: 'Sí, es otra persona' }).click();
    await expect.poll(() => envios.length).toBe(1);
  });

  test('mientras se recarga tras un alta, un segundo toque no la repite', async ({ page }) => {
    const envios = await conCarteraEditable(page, { recargaLenta: true });
    await abrirAlta(page);
    await page.getByLabel('Nombre').fill('prueba alfa');
    await elegir(page, 'Demarcación', 'Mediocentro');
    await page.getByLabel('Año').fill('2003');
    await page.getByRole('button', { name: 'Dar de alta' }).click();
    const otraPersona = page.getByRole('button', { name: 'Sí, es otra persona' });
    await otraPersona.click();
    await expect.poll(() => envios.length).toBe(1);

    // La recarga sigue en curso: el formulario aún está, y no debe dejar guardar otra vez.
    await page.waitForTimeout(300);
    if (await otraPersona.isVisible()) await otraPersona.click({ force: true });
    if (await page.getByRole('button', { name: 'Dar de alta' }).isVisible()) {
      await page.getByRole('button', { name: 'Dar de alta' }).click({ force: true });
    }
    await page.waitForTimeout(3000);
    expect(envios).toHaveLength(1);
  });

  test('editar envía solo esa fila, y guardar sin cambios no envía nada', async ({ page }) => {
    const envios = await conCarteraEditable(page);
    await page.locator('[data-position="MC"]').click();
    await page.locator('[data-player]').first().click();
    await page.getByRole('button', { name: 'Editar' }).click();
    await page.getByLabel('Club propietario').fill('Club Nuevo');
    await page.getByRole('button', { name: 'Guardar cambios' }).click();

    await expect(page.getByRole('dialog').getByText('Club Nuevo')).toBeVisible();
    expect(envios).toHaveLength(1);
    expect(envios[0].metodo).toBe('PATCH');
    expect(envios[0].url).toContain('id=eq.a1');
    expect(envios[0].cuerpo).toMatchObject({ owner_club: 'Club Nuevo', name: 'Prueba Alfa' });

    await page.getByRole('button', { name: 'Editar' }).click();
    await page.getByRole('button', { name: 'Guardar cambios' }).click();
    await expect(page.getByRole('button', { name: 'Editar' })).toBeVisible();
    expect(envios).toHaveLength(1);
  });

  test('dar de baja pide motivo, lo envía y el jugador pasa a «De baja», desde donde se recupera', async ({
    page,
  }) => {
    const envios = await conCarteraEditable(page);
    await page.locator('[data-position="MC"]').click();
    await page.locator('[data-player]').first().click();
    await page.getByRole('button', { name: 'Dar de baja' }).click();
    await page.getByRole('dialog').getByRole('button', { name: 'Dar de baja' }).click();
    await expect(page.getByText('Falta el motivo.')).toBeVisible();
    expect(envios).toHaveLength(0);

    await page.getByLabel('Motivo').fill('  Se va  ');
    await page.getByRole('dialog').getByRole('button', { name: 'Dar de baja' }).click();
    await expect.poll(() => envios.length).toBe(1);
    expect(envios[0].metodo).toBe('PATCH');
    expect(envios[0].url).toContain('id=eq.a1');
    expect(envios[0].cuerpo).toMatchObject({ deactivation_reason: 'Se va' });
    expect(typeof envios[0].cuerpo?.deactivated_at).toBe('string');

    const deBaja = page.locator('[data-signal="inactive"]');
    await expect(deBaja).toContainText('1');
    await deBaja.click();
    await page.locator('[data-player]').first().click();
    await expect(page.locator('[data-inactive-note]')).toContainText('Se va');
    await page.getByRole('button', { name: 'Recuperar' }).click();
    await expect.poll(() => envios.length).toBe(2);
    expect(envios[1].cuerpo).toEqual({ deactivated_at: null, deactivation_reason: null });
    // Sin nadie de baja, el botón no sale: un cero no lleva a ninguna parte.
    await expect(deBaja).toBeHidden();
  });

  test('la ficha cuenta los últimos cambios: qué, quién y de qué a qué', async ({ page }) => {
    await conCarteraEditable(page);
    await page.locator('[data-position="MC"]').click();
    await page.locator('[data-player]').first().click();
    const entradas = page.locator('[data-history-entry]');
    await expect(entradas).toHaveCount(2);
    await expect(entradas.first()).toContainText('Cambios');
    await expect(entradas.first()).toContainText('Alguien Inventado');
    await expect(entradas.first()).toContainText('Club: sin confirmar → Club Beta');
    await expect(entradas.first()).toContainText('Demarcación: Mediocentro → Delantero');
    await expect(entradas.nth(1)).toContainText('Alta');
  });

  test('en móvil, el «+» del campograma abre el alta de un jugador', async ({ page, isMobile }) => {
    test.skip(!isMobile, 'En escritorio el alta es el botón junto al título.');
    await conCarteraEditable(page);
    await page.getByRole('button', { name: 'Nuevo jugador' }).click();
    await expect(page.locator('[data-player-form]')).toBeVisible();
  });
});

