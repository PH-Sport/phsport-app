import { elegir } from './desplegable';
import { test, expect, type Page } from './prueba';
import { RUTA_SESION } from './sesion-ruta';

/**
 * El campograma, solo lo que no depende de quién esté en la cartera: aquí no se
 * compara ningún nombre ni se guardan capturas, porque el repositorio es público
 * y la cartera lleva datos de menores.
 *
 * Los puestos del campo se buscan como `button[data-position]`: la zona de los avisos
 * emergentes de Mochi está siempre en la página y lleva un `data-position` suyo.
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
    await expect(page.locator('button[data-position]')).toHaveCount(11);
  });

  test('un disco abre su lista, se entra en una ficha y se vuelve', async ({ page }) => {
    await page.locator('button[data-position]:has(b)').first().click();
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
    await expect(page.locator('button[data-position]')).toHaveCount(0);
    await expect(page.locator('[data-list-row]:visible, [data-table-row]:visible').first()).toBeVisible();

    await irA(page, '/campograma');
    await expect(page.locator('button[data-position]')).toHaveCount(11);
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
    await expect(page.locator('button[data-position]:disabled')).toHaveCount(11);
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

/**
 * Un Mercado inventado, servido en lugar del de verdad. Dos clubes inventados:
 * uno busca un mediocentro y al otro ya se le ofreció «Prueba Alfa», que es el único
 * puesto en el mercado. Ids que no son uuid, como en la cartera: si algo se escapa a
 * la base, la rechaza.
 */
async function conMercadoInventado(page: Page) {
  await page.route('**/rest/v1/market_clubs*', (ruta) =>
    ruta.fulfill({
      json: [
        { id: 'mc1', name: 'Club Mercado Uno', team: null, country: null, category: null, notes: null },
        { id: 'mc2', name: 'Club Mercado Dos', team: 'Juvenil', country: null, category: null, notes: null },
      ],
    })
  );
  await page.route('**/rest/v1/market_needs*', (ruta) =>
    ruta.fulfill({
      json: [
        { id: 'mn1', club_id: 'mc1', positions: ['MC'], notes: null, conditions: null, status: 'open', sort_order: 0 },
        { id: 'mn2', club_id: 'mc2', positions: ['MC'], notes: null, conditions: null, status: 'open', sort_order: 1 },
      ],
    })
  );
  await page.route('**/rest/v1/market_players*', (ruta) => ruta.fulfill({ json: [] }));
  await page.route('**/rest/v1/market_offers*', (ruta) =>
    ruta.fulfill({ json: [{ id: 'mo1', need_id: 'mn2', portfolio_player_id: 'a1', market_player_id: null }] })
  );
}

async function conCarteraInventada(page: Page) {
  await conMercadoInventado(page);
  await page.route('**/rest/v1/portfolio_players*', (ruta) => ruta.fulfill({ json: JUGADORES }));
  await page.route('**/rest/v1/portfolio_categories*', (ruta) => ruta.fulfill({ json: CATEGORIAS }));
  await page.route('**/rest/v1/portfolio_changes*', (ruta) => ruta.fulfill({ json: [] }));
  await page.goto('/campograma');
  await expect(page.locator('button[data-position]')).toHaveCount(11);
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

  test('la ficha de un jugador cuenta qué clubes buscan su posición y a quién se le ofreció', async ({ page }) => {
    await conCarteraInventada(page);
    await page.locator('[data-position="MC"]').click();
    await page.locator('[data-player]').filter({ hasText: 'Prueba Alfa' }).click();

    const mercado = page.locator('[data-market-block]');
    await expect(mercado).toContainText('1 club busca su posición');
    await expect(mercado).toContainText('Ofrecido a');
    const enlace = mercado.getByRole('link', { name: /Club Mercado Dos/ });
    await expect(enlace).toHaveAttribute('href', '/mercado?club=mc2');
  });

  test('desde la ficha de un jugador se llega a su panel del Mercado', async ({ page }) => {
    await conCarteraInventada(page);
    await page.locator('[data-position="MC"]').click();
    await page.locator('[data-player]').filter({ hasText: 'Prueba Alfa' }).click();

    // Aunque no se le hubiera ofrecido a nadie: desde su panel se ve quién lo busca y se ofrece.
    const enlace = page.locator('[data-market-block]').getByRole('link', { name: 'Ver en el Mercado' });
    await expect(enlace).toHaveAttribute('href', '/mercado?ph=a1');
    await enlace.click();

    await expect(page).toHaveURL(/\/mercado/);
    const panel = page.getByRole('dialog', { name: 'Prueba Alfa' });
    await expect(panel).toContainText('De PH');
    await expect(panel).toContainText('Club Mercado Uno');
    // El enlace se atiende una vez: recargar no vuelve a abrir el panel.
    await expect(page).not.toHaveURL(/ph=/);
  });

  test('un fallo del Mercado no rompe la ficha: el bloque no se pinta', async ({ page }) => {
    await conCarteraInventada(page);
    await page.unroute('**/rest/v1/market_needs*');
    await page.route('**/rest/v1/market_needs*', (ruta) => ruta.fulfill({ status: 500, json: { message: 'x' } }));
    await page.reload();
    await expect(page.locator('button[data-position]')).toHaveCount(11);
    await page.locator('[data-position="MC"]').click();
    await page.locator('[data-player]').filter({ hasText: 'Prueba Alfa' }).click();
    await expect(page.getByRole('dialog').locator('dl')).toBeVisible();
    await expect(page.locator('[data-market-block]')).toHaveCount(0);
  });

  test('un fallo del Mercado al revalidar no quita el bloque de la ficha', async ({ page }) => {
    await conCarteraInventada(page);
    await page.locator('[data-position="MC"]').click();
    await page.locator('[data-player]').filter({ hasText: 'Prueba Alfa' }).click();
    const mercado = page.locator('[data-market-block]');
    await expect(mercado).toContainText('1 club busca su posición');

    // Como al volver a la app sin cobertura: la recarga falla, pero lo cargado sigue.
    await page.unroute('**/rest/v1/market_needs*');
    await page.route('**/rest/v1/market_needs*', (ruta) => ruta.abort());
    // SWR no vuelve a pedir nada hasta pasados cinco segundos de la última vez.
    await page.waitForTimeout(5500);
    const peticion = page.waitForRequest('**/rest/v1/market_needs*');
    await page.evaluate(() => window.dispatchEvent(new Event('focus')));
    await peticion;
    await page.waitForTimeout(500);

    await expect(mercado).toContainText('1 club busca su posición');
  });

  test('si el jugador que se mira sale de la cartera, se vuelve a su lista y se dice', async ({ page }) => {
    await conCarteraInventada(page);
    await page.locator('[data-position="MC"]').click();
    await page.locator('[data-player]').filter({ hasText: 'Prueba Alfa' }).click();
    await expect(page.getByRole('dialog', { name: 'Prueba Alfa' })).toBeVisible();

    await page.unroute('**/rest/v1/portfolio_players*');
    // Todos menos Prueba Alfa.
    await page.route('**/rest/v1/portfolio_players*', (ruta) => ruta.fulfill({ json: JUGADORES.slice(1) }));
    // SWR no vuelve a pedir nada hasta pasados cinco segundos de la última vez.
    await page.waitForTimeout(5500);
    await page.evaluate(() => window.dispatchEvent(new Event('focus')));

    await expect(page.getByText('Prueba Alfa ya no está en la cartera.')).toBeVisible();
    await expect(page.getByRole('dialog', { name: 'Mediocentro' })).toContainText('0 jugadores');
  });

  test('una categoría sin jugadores lo dice en Lista', async ({ page }) => {
    await conCarteraInventada(page);
    await page.unroute('**/rest/v1/portfolio_players*');
    // Solo Prueba Beta, que es de la otra categoría.
    await page.route('**/rest/v1/portfolio_players*', (ruta) => ruta.fulfill({ json: JUGADORES.slice(2) }));
    await page.goto('/campograma/lista');
    await expect(page.getByText('No hay jugadores en esta categoría')).toBeVisible();
  });

  test('cada disco dice cuántos jugadores tiene, también buscando', async ({ page }) => {
    await conCarteraInventada(page);
    await expect(page.getByRole('button', { name: 'Mediocentro, 1 jugador', exact: true })).toBeVisible();
    const lupa = page.getByRole('button', { name: 'Buscar', exact: true });
    if (await lupa.isVisible()) await lupa.click();
    await page.getByRole('searchbox').fill('sin datos');
    await expect(page.getByRole('button', { name: 'Mediocentro, 0 jugadores', exact: true })).toBeVisible();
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

    await expect(page.getByText('No se ha podido cargar la cartera')).toHaveCount(0);
    await expect(page.locator('button[data-position]')).toHaveCount(11);
  });

  test('buscando en móvil, avisa de las coincidencias de otra categoría', async ({ page, isMobile }) => {
    test.skip(!isMobile, 'Desde lg las pestañas ya dicen cuántas hay en cada una.');
    await conCarteraInventada(page);
    await page.getByRole('button', { name: 'Buscar', exact: true }).click();
    await page.getByRole('searchbox').fill('prueba');

    await expect(page.locator('[data-no-results]')).toHaveCount(0);
    await page.locator('[data-jump="cat_b"]').click();
    // La categoría que se va sigue pintada un momento mientras se desvanece.
    await expect(page.locator('main [data-leaving]')).toHaveCount(0);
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

  // El campo escondido tras la lupa sobresalía y la página se corría de lado (2026-12-23).
  test('la página no es más ancha que la pantalla, ni con la lupa cerrada ni abierta', async ({ page, isMobile }) => {
    test.skip(!isMobile, 'En escritorio el buscador ya está abierto.');
    await conCarteraInventada(page);
    const ancho = () => page.evaluate(() => document.documentElement.scrollWidth);
    expect(await ancho()).toBe(page.viewportSize()!.width);
    await page.getByRole('button', { name: 'Buscar', exact: true }).click();
    await expect(page.getByRole('searchbox')).toBeFocused();
    expect(await ancho()).toBe(page.viewportSize()!.width);
  });

  test('la lupa crece hasta ocupar la fila y vuelve a su sitio al cerrar', async ({ page, isMobile }) => {
    test.skip(!isMobile, 'En escritorio el buscador ya está abierto.');
    await conCarteraInventada(page);
    const lupa = await page.getByRole('button', { name: 'Buscar', exact: true }).boundingBox();
    const campo = page.locator('.mochi-search__field');
    const ancho = async () => Math.round((await campo.boundingBox())?.width ?? 0);

    await page.getByRole('button', { name: 'Buscar', exact: true }).click();
    await expect.poll(ancho).toBeGreaterThan(250);

    await campo.getByRole('button').click();
    await expect(page.getByRole('searchbox')).toBeHidden();
    await expect.poll(ancho).toBe(Math.round(lupa!.width));
    await expect(page.getByRole('button', { name: 'Buscar', exact: true })).toBeVisible();
  });

  // El teclado del iPhone congela la pantalla al salir. La animación seguía contando ese tiempo:
  // el primer fotograma ya salía casi abierto y lo de la izquierda desaparecía de golpe (2026-12-24).
  test('si la pantalla se congela al abrir la lupa, la animación sigue por donde iba', async ({ page, isMobile }) => {
    test.skip(!isMobile, 'En escritorio el buscador ya está abierto.');
    await conCarteraInventada(page);
    const tras = await page.getByRole('button', { name: 'Buscar', exact: true }).evaluate(
      (boton) =>
        new Promise<{ hueco: number; crecido: number; izquierda: number }>((listo) => {
          const campo = document.querySelector('.mochi-search__field')!;
          const fila = campo.parentElement!;
          const izquierda = fila.querySelector('.mochi-search__aside')!;
          (boton as HTMLElement).click();
          // Un fotograma normal, y entonces el parón: así llega el teclado.
          requestAnimationFrame(() => {
            const antes = performance.now();
            while (performance.now() - antes < 400);
            // Dos: el primero puede ir aún con lo de antes del parón, según el navegador.
            requestAnimationFrame(() =>
              requestAnimationFrame(() =>
                listo({
                  hueco: performance.now() - antes,
                  crecido: campo.getBoundingClientRect().width / fila.getBoundingClientRect().width,
                  izquierda: Number(getComputedStyle(izquierda).opacity),
                })
              )
            );
          });
        })
    );
    expect(tras.hueco).toBeGreaterThan(400);
    expect(tras.crecido).toBeLessThan(0.6);
    expect(tras.izquierda).toBeGreaterThan(0.02);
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

async function conCarteraEditable(
  page: Page,
  { recargaLenta = false, escrituraLenta = false, jugadores = JUGADORES } = {}
) {
  const filas: Record<string, unknown>[] = jugadores.map((j) => ({ ...j, division: null }));
  const envios: Envio[] = [];
  await conMercadoInventado(page);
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
    if (escrituraLenta) await new Promise((r) => setTimeout(r, 1500));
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
  await expect(page.locator('button[data-position]')).toHaveCount(11);
  return envios;
}

const filasDeLista = (page: Page) => page.locator('[data-list-row]:visible, [data-table-row]:visible');

/** Abre «Filtros» y elige uno por cómo lo lee el lector de pantalla: «Sin club, 1 jugador». */
async function filtrar(page: Page, opcion: string) {
  await page.getByRole('button', { name: /^Filtros/ }).click();
  await page.getByRole('dialog', { name: 'Filtros' }).getByRole('button', { name: opcion, exact: true }).click();
  await expect(page.getByRole('dialog', { name: 'Filtros' })).toBeHidden();
}

/**
 * El alta: su botón en el ordenador y el «+» en el móvil. El «+» es un menú para quien también
 * edita el Mercado, y un botón directo para quien solo edita la cartera.
 */
async function abrirAlta(page: Page) {
  if ((page.viewportSize()?.width ?? 1280) >= 768) return page.getByRole('button', { name: 'Nuevo jugador' }).click();
  await page.getByRole('button', { name: /^Añadir( jugador de ph)?$/ }).click();
  const opcion = page.getByRole('menuitem', { name: 'Jugador de PH' });
  const formulario = page.locator('[data-player-form]');
  await expect(opcion.or(formulario).first()).toBeVisible();
  if (await opcion.isVisible()) await opcion.click();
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

  // Al pasar de una vista a otra, la que se va sigue pintada un momento (2026-12-26).
  test('con el teclado, el foco pasa a lo nuevo de la ficha y no se queda en lo que se va', async ({ page }) => {
    await conCarteraEditable(page);
    await page.locator('[data-position="MC"]').click();
    const enLoNuevo = () =>
      page.evaluate(() => {
        const foco = document.activeElement;
        return Boolean(foco?.closest('.side-panel')) && !foco?.closest('[data-leaving]');
      });
    await page.locator('[data-player]').first().press('Enter');
    await expect(page.getByRole('button', { name: 'Editar' })).toBeVisible();
    expect(await enLoNuevo()).toBe(true);
    await expect(page.locator('.side-panel [data-leaving]')).toHaveCount(0);
    expect(await enLoNuevo()).toBe(true);
  });

  test('un texto largo se corta con puntos suspensivos y no ensancha la ficha', async ({ page }) => {
    await conCarteraEditable(page);
    await page.locator('[data-position="MC"]').click();
    await expect(page.locator('.side-panel [data-player]').first()).toBeVisible();
    // Una fila como las de la ficha: un texto que se corta dentro de una caja flexible.
    const crece = await page.locator('.side-panel .mochi-swap__layer > div').last().evaluate((el) => {
      const antes = el.getBoundingClientRect().width;
      const fila = document.createElement('div');
      fila.className = 'flex';
      fila.innerHTML = `<div class="min-w-0 flex-1"><p class="truncate">${'Nombre inventado larguísimo '.repeat(12)}</p></div>`;
      el.append(fila);
      const crece = el.getBoundingClientRect().width - antes;
      fila.remove();
      return crece;
    });
    expect(crece).toBe(0);
  });

  test('editar envía solo esa fila, y guardar sin cambios no envía nada', async ({ page }) => {
    const envios = await conCarteraEditable(page);
    await page.locator('[data-position="MC"]').click();
    await page.locator('[data-player]').first().click();
    await page.getByRole('button', { name: 'Editar' }).click();
    await page.getByLabel('Club propietario').fill('Club Nuevo');
    await page.getByRole('button', { name: 'Guardar cambios' }).click();

    await expect(page.getByRole('dialog').getByText('Club Nuevo')).toBeVisible();
    // Vuelve a la ficha tal como estaba, con el camino a su lista.
    await expect(page.getByRole('button', { name: 'Volver a Mediocentro' })).toBeVisible();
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

    // A las bajas solo se llega desde Lista, con su filtro.
    await irA(page, '/campograma/lista');
    await filtrar(page, 'De baja, 1 jugador');
    await expect(filasDeLista(page)).toHaveCount(1);
    await filasDeLista(page).first().click();
    await expect(page.locator('[data-inactive-note]')).toContainText('Se va');
    await page.getByRole('button', { name: 'Recuperar' }).click();
    await expect.poll(() => envios.length).toBe(2);
    expect(envios[1].cuerpo).toEqual({ deactivated_at: null, deactivation_reason: null });
    await expect(page.getByText('Jugador recuperado')).toBeVisible();
    await page.keyboard.press('Escape');
    await expect(page.getByRole('dialog')).toHaveCount(0);

    // Era el último: la lista lo dice y deja quitar el filtro.
    await expect(page.getByText('Nadie de baja en esta categoría')).toBeVisible();
    await page.getByRole('button', { name: 'Quitar filtro', exact: true }).click();
    await expect(filasDeLista(page).filter({ hasText: 'Prueba Alfa' })).toBeVisible();
    // Sin nadie, la opción se ve con su cero y apagada.
    await page.getByRole('button', { name: 'Filtros', exact: true }).click();
    await expect(page.getByRole('button', { name: 'De baja, 0 jugadores' })).toBeDisabled();
  });

  test('cerrar la ficha mientras «Recuperar» guarda no la vuelve a abrir al terminar', async ({ page }) => {
    const deBaja = { ...JUGADORES[0], deactivated_at: '2026-12-01T10:00:00Z', deactivation_reason: 'Motivo inventado' };
    const envios = await conCarteraEditable(page, { escrituraLenta: true, jugadores: [deBaja, ...JUGADORES.slice(1)] });
    await irA(page, '/campograma/lista');
    await filtrar(page, 'De baja, 1 jugador');
    await filasDeLista(page).first().click();
    await page.getByRole('button', { name: 'Recuperar' }).click();
    await expect.poll(() => envios.length).toBe(1);
    await page.keyboard.press('Escape');
    await expect(page.getByRole('dialog')).toHaveCount(0);

    await expect(page.getByText('Jugador recuperado')).toBeVisible();
    await page.waitForTimeout(500);
    await expect(page.getByRole('dialog')).toHaveCount(0);
  });

  test('mientras se guarda, cerrar el formulario no hace nada y no pregunta', async ({ page }) => {
    const envios = await conCarteraEditable(page, { escrituraLenta: true });
    const ficha = page.getByRole('dialog', { name: 'Prueba Alfa' });
    const pregunta = page.getByRole('alertdialog', { name: '¿Descartar lo escrito?' });
    await page.locator('[data-position="MC"]').click();
    await page.locator('[data-player]').first().click();
    await page.getByRole('button', { name: 'Editar' }).click();
    await page.getByLabel('Club propietario').fill('Club Nuevo');
    await page.getByRole('button', { name: 'Guardar cambios' }).click();
    await expect.poll(() => envios.length).toBe(1);
    await page.keyboard.press('Escape');
    await expect(pregunta).toHaveCount(0);
    await expect(ficha.getByLabel('Club propietario')).toBeVisible();
    await expect(ficha.getByRole('button', { name: 'Volver a Mediocentro' })).toBeVisible();

    await page.getByRole('button', { name: 'Dar de baja' }).click();
    await page.getByLabel('Motivo').fill('Se va');
    await ficha.getByRole('button', { name: 'Dar de baja' }).click();
    await expect.poll(() => envios.length).toBe(2);
    await page.keyboard.press('Escape');
    await expect(pregunta).toHaveCount(0);
    await expect(page.getByLabel('Motivo')).toBeVisible();
    await expect(page.getByRole('dialog')).toHaveCount(0);
    expect(envios).toHaveLength(2);
  });

  test('con el motivo de la baja escrito, tocar fuera no lo pierde y Esc pregunta', async ({ page }) => {
    const envios = await conCarteraEditable(page);
    await page.locator('[data-position="MC"]').click();
    await page.locator('[data-player]').first().click();
    await page.getByRole('button', { name: 'Dar de baja' }).click();
    const motivo = page.getByLabel('Motivo');
    await motivo.fill('Se va');

    await page.mouse.click(20, 20);
    await page.waitForTimeout(500);
    await expect(motivo).toHaveValue('Se va');

    await page.keyboard.press('Escape');
    const pregunta = page.getByRole('alertdialog', { name: '¿Descartar lo escrito?' });
    await pregunta.getByRole('button', { name: 'Seguir editando' }).click();
    await expect(motivo).toHaveValue('Se va');
    expect(envios).toHaveLength(0);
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
    await abrirAlta(page);
    await expect(page.locator('[data-player-form]')).toBeVisible();
  });

  test('un enlace con «?nuevo=jugador», el del «+» del Mercado, abre el alta y se quita de la dirección', async ({ page }) => {
    await conCarteraEditable(page);
    await page.goto('/campograma/lista?nuevo=jugador');
    await expect(page.locator('[data-player-form]')).toBeVisible();
    await expect(page).toHaveURL(/\/campograma\/lista$/);
  });
});

/** Uno de cada: cedido, pendiente, sin club y de baja en la categoría A, y otro cedido en la B. */
const JUGADORES_PARA_FILTRAR = [
  ...JUGADORES,
  jugador({ id: 'f1', name: 'Prueba Cedida', position: 'EI', category_id: 'cat_a', situation: 'loaned', loaned_to: 'Club Destino' }),
  jugador({ id: 'f2', name: 'Prueba Cedida Dos', position: 'ED', category_id: 'cat_a', situation: 'loaned', loaned_to: 'Club Otro' }),
  jugador({ id: 'f3', name: 'Prueba Pendiente', position: 'LI', category_id: 'cat_a', situation: 'pending' }),
  jugador({ id: 'f4', name: 'Prueba Cedida Be', position: 'LD', category_id: 'cat_b', situation: 'loaned', loaned_to: 'Club Destino' }),
  jugador({
    id: 'f5',
    name: 'Prueba De Baja',
    position: 'POR',
    category_id: 'cat_a',
    deactivated_at: '2026-12-01T10:00:00Z',
    deactivation_reason: 'Motivo inventado',
  }),
];

test.describe('Campograma, filtrar la Lista con una cartera inventada', () => {
  test.skip(!haySesion, 'Requiere sesión: define PLAYWRIGHT_USER y PLAYWRIGHT_PASS.');
  test.use({ storageState: haySesion ? RUTA_SESION : undefined, serviceWorkers: 'block' });

  test.beforeEach(async ({ page }) => {
    await conCarteraEditable(page, { jugadores: JUGADORES_PARA_FILTRAR });
    // En Campo, arriba solo están la categoría y el buscador.
    await expect(page.getByRole('button', { name: /^Filtros/ })).toHaveCount(0);
    await irA(page, '/campograma/lista');
    await expect(filasDeLista(page)).toHaveCount(5);
  });

  test('elegir un filtro lo aplica y cierra el panel, y su ✕ lo quita', async ({ page }) => {
    await filtrar(page, 'Sin club, 1 jugador');
    await expect(filasDeLista(page)).toHaveCount(1);
    await expect(filasDeLista(page)).toContainText('Prueba Sin Datos');
    await expect(page.getByRole('status').filter({ hasText: 'Filtro puesto: Sin club' })).toBeAttached();

    // Uno cada vez: otro lo sustituye.
    await filtrar(page, 'En cesión, 2 jugadores');
    await expect(filasDeLista(page)).toHaveCount(2);

    // Ordenar sigue igual, con el filtro puesto.
    await page.locator('[data-sort="name"]:visible').click();
    await expect(filasDeLista(page).first()).toContainText('Prueba Cedida Dos');

    await page.getByRole('button', { name: 'Quitar el filtro En cesión' }).click();
    await expect(filasDeLista(page)).toHaveCount(5);
    await expect(page.getByRole('button', { name: 'Filtros', exact: true })).toBeFocused();
  });

  test('con el teclado: se abre, se recorre, Esc no cambia nada y el foco vuelve al botón', async ({ page, browserName }) => {
    // Safari solo recorre los botones con Alt+Tab, salvo que se cambie en sus ajustes.
    const tab = browserName === 'webkit' ? 'Alt+Tab' : 'Tab';
    const boton = page.getByRole('button', { name: /^Filtros/ });
    await boton.focus();
    await page.keyboard.press('Enter');
    await expect(page.getByRole('button', { name: 'En cesión, 2 jugadores' })).toBeFocused();
    await page.keyboard.press(tab);
    await expect(page.getByRole('button', { name: 'Pendiente de movimiento, 1 jugador' })).toBeFocused();
    await page.keyboard.press('Escape');
    await expect(page.getByRole('dialog', { name: 'Filtros' })).toBeHidden();
    await expect(boton).toBeFocused();
    await expect(filasDeLista(page)).toHaveCount(5);

    await page.keyboard.press('Enter');
    await expect(page.getByRole('button', { name: 'En cesión, 2 jugadores' })).toBeFocused();
    await page.keyboard.press(tab);
    await page.keyboard.press('Enter');
    await expect(filasDeLista(page)).toHaveCount(1);
    await expect(page.getByRole('button', { name: 'Filtros, puesto: Pendiente de movimiento' })).toBeFocused();
  });

  test('el filtro se suma a la búsqueda, se queda al cambiar de categoría y al ir a Campo y volver', async ({ page }) => {
    await filtrar(page, 'En cesión, 2 jugadores');
    const lupa = page.getByRole('button', { name: 'Buscar', exact: true });
    if (await lupa.isVisible()) await lupa.click();
    await page.getByRole('searchbox').fill('destino');
    await expect(filasDeLista(page)).toHaveCount(1);
    await page.getByRole('button', { name: 'Limpiar búsqueda' }).click();
    await expect(filasDeLista(page)).toHaveCount(2);

    await irA(page, '/campograma');
    await expect(page.locator('[data-active-filter]')).toHaveCount(0);
    await expect(page.locator('[data-position="MC"]')).toContainText('1');
    await irA(page, '/campograma/lista');
    await expect(filasDeLista(page)).toHaveCount(2);

    const categoria = page.getByRole('combobox', { name: 'Categoría' });
    if (await categoria.isVisible()) await categoria.selectOption('cat_b');
    else await page.getByRole('tab', { name: /^Cat B/ }).click();
    await expect(filasDeLista(page)).toHaveCount(1);
    await expect(filasDeLista(page)).toContainText('Prueba Cedida Be');
  });

  test('«De baja» enseña quién, cuándo y por qué', async ({ page }) => {
    await filtrar(page, 'De baja, 1 jugador');
    await expect(filasDeLista(page)).toHaveCount(1);
    await expect(filasDeLista(page)).toContainText('Prueba De Baja');
    await expect(filasDeLista(page)).toContainText('1 dic 2026 · Motivo inventado');
  });

  test('si los de baja no cargan, se dice donde se miran y se pueden volver a pedir', async ({ page }) => {
    let falla = true;
    await page.route('**/rest/v1/portfolio_players*deactivated_at=not.is.null*', (ruta) =>
      falla ? ruta.fulfill({ status: 500, json: { message: 'fallo inventado' } }) : ruta.fallback()
    );
    await page.reload();
    await expect(filasDeLista(page)).toHaveCount(5);
    await filtrar(page, 'De baja, sin cargar');
    await expect(page.getByText('No se han podido cargar los jugadores de baja')).toBeVisible();

    falla = false;
    await page.getByRole('button', { name: 'Reintentar' }).click();
    await expect(filasDeLista(page)).toHaveCount(1);
    await expect(filasDeLista(page)).toContainText('Prueba De Baja');
  });

  test('con todos de baja, a ellos se llega igual por Lista', async ({ page }) => {
    await page.unroute('**/rest/v1/portfolio_players*');
    await conCarteraEditable(page, { jugadores: JUGADORES_PARA_FILTRAR.slice(-1) });
    await expect(page.getByText('La cartera está vacía')).toHaveCount(0);
    await irA(page, '/campograma/lista');
    await expect(page.getByText('No hay jugadores en esta categoría')).toBeVisible();
    await filtrar(page, 'De baja, 1 jugador');
    await expect(filasDeLista(page)).toContainText('Prueba De Baja');
  });
});
