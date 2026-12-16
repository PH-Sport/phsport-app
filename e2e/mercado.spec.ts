import { deriveAccess, toProfile } from '../lib/utils/access';
import { test, expect, type Page } from './prueba';
import { RUTA_SESION } from './sesion-ruta';

/**
 * El Mercado, con clubes y jugadores inventados servidos en lugar de los de verdad.
 * El repositorio es público: aquí no entra ningún nombre real, ni de club ni de
 * jugador.
 *
 * La base es la de producción, así que nada de aquí puede escribir en ella:
 *   - Sin service worker: en WebKit, lo que pasa por él no lo ve `page.route` y
 *     llegaría a la base de verdad.
 *   - Lo que la app envía al Mercado se apunta y se contesta desde aquí, y cualquier
 *     otra escritura hacia la base o la API se corta y hace fallar la prueba
 *     (`vigilarEscrituras`).
 *   - Los ids no son uuid: si algo se escapara, la base lo rechazaría.
 */

const haySesion = Boolean(process.env.PLAYWRIGHT_USER && process.env.PLAYWRIGHT_PASS);

type Fila = Record<string, unknown>;

const club = (fila: Fila) => ({ team: null, notes: null, ...fila });
// Tres clubes en dos países; Club Dos no tiene necesidades.
const CLUBES = [
  club({ id: 'club_1', name: 'Club Uno', country: 'País Uno', category: 'Liga Uno', notes: 'Anotación inventada.' }),
  club({ id: 'club_2', name: 'Club Dos', team: 'Filial', country: 'País Uno', category: 'Liga Dos' }),
  club({ id: 'club_3', name: 'Club Tres', country: 'País Dos', category: 'Liga Tres' }),
];
const NECESIDADES = [
  {
    id: 'need_1',
    club_id: 'club_1',
    positions: ['MC'],
    notes: 'Nota inventada',
    conditions: 'Cesión',
    status: 'open',
    sort_order: 1,
  },
  { id: 'need_2', club_id: 'club_3', positions: ['DEL'], notes: null, conditions: null, status: 'open', sort_order: 1 },
];
const DE_FUERA = [
  {
    id: 'mp_1',
    name: 'Jugador De Fuera',
    positions: ['MC', 'MCOI'],
    current_club: 'Club Cinco',
    birth_year: 2004,
    foot: 'left',
    height_cm: 180,
    agent: 'Agente Inventado',
    notes: null,
  },
];
// A Club Tres ya se le ofreció un jugador de PH.
const OFRECIDOS = [{ id: 'off_1', need_id: 'need_2', portfolio_player_id: 'ph_2', market_player_id: null }];

const CATEGORIAS = [{ id: 'cat_x', name: 'Categoría X', short_name: 'Cat X', coach: null }];
const jugadorPh = (fila: Fila) => ({
  birth_year: 2005,
  owner_club: 'Club Seis',
  situation: null,
  loaned_to: null,
  photo_url: null,
  division: null,
  deactivated_at: null,
  category_id: 'cat_x',
  ...fila,
});
// Jugador Sin Mercado es de la cartera y juega de MC como Jugador Prueba, pero nadie lo
// ha puesto en el mercado: no debe sugerirse a nadie.
const DE_PH = [
  jugadorPh({ id: 'ph_1', name: 'Jugador Prueba', position: 'MC' }),
  jugadorPh({ id: 'ph_2', name: 'Jugador Prueba Dos', position: 'DEL' }),
  jugadorPh({ id: 'ph_3', name: 'Jugador Sin Mercado', position: 'MC' }),
];
const EN_EL_MERCADO = [
  { id: 'mph_1', portfolio_player_id: 'ph_1', notes: 'Acaba contrato en junio' },
  { id: 'mph_2', portfolio_player_id: 'ph_2', notes: null },
];

/** Abre «Filtros», marca o desmarca lo que se le diga y lo cierra. Se pulsa la fila, que tapa la casilla. */
async function filtrar(page: Page, ...opciones: string[]) {
  await page.getByRole('button', { name: /^Filtros/ }).click();
  const panel = page.getByRole('dialog', { name: 'Filtros' });
  for (const nombre of opciones) await panel.getByText(nombre, { exact: true }).click();
  await page.keyboard.press('Escape');
  await expect(panel).toBeHidden();
}

const TABLAS = ['market_clubs', 'market_needs', 'market_players', 'market_offers', 'market_ph_players'] as const;
type Tabla = (typeof TABLAS)[number];

interface Escritura {
  tabla: Tabla;
  metodo: string;
  url: string;
  cuerpo: Fila | null;
}

/**
 * Lo que contesta la base a una escritura, en lugar de lo normal. `aplicar` la guarda
 * igualmente: es lo que pasa cuando otra persona se adelantó (la fila ya está, y la
 * escritura de aquí falla).
 */
interface Respuesta {
  estado?: number;
  json: unknown;
  aplicar?: boolean;
}

interface Opciones {
  /** Datos que sustituyen a los de siempre, tabla por tabla. */
  datos?: Partial<Record<Tabla | 'portfolio_players', Fila[]>>;
  /** Respuesta fija para una escritura, por «MÉTODO tabla»; p. ej., la de sin permiso. */
  respuestas?: Partial<Record<string, Respuesta>>;
}

/**
 * Sirve el Mercado inventado y hace de base: lo que se da de alta, se cambia o se
 * borra queda en estas listas, así que la recarga de después de guardar lo enseña.
 * Devuelve las escrituras, en orden, para mirar qué envió la app.
 */
async function servirMercado(page: Page, { datos = {}, respuestas = {} }: Opciones = {}) {
  const filas: Record<Tabla, Fila[]> = {
    market_clubs: structuredClone(datos.market_clubs ?? CLUBES),
    market_needs: structuredClone(datos.market_needs ?? NECESIDADES),
    market_players: structuredClone(datos.market_players ?? DE_FUERA),
    market_offers: structuredClone(datos.market_offers ?? OFRECIDOS),
    market_ph_players: structuredClone(datos.market_ph_players ?? EN_EL_MERCADO),
  };
  const escrituras: Escritura[] = [];
  for (const tabla of TABLAS) {
    await page.route(`**/rest/v1/${tabla}*`, (ruta) => {
      const req = ruta.request();
      const metodo = req.method();
      if (metodo === 'GET' || metodo === 'HEAD') return ruta.fulfill({ json: filas[tabla] });
      const cuerpo = (req.postDataJSON() as Fila | null) ?? null;
      escrituras.push({ tabla, metodo, url: req.url(), cuerpo });
      const fija = respuestas[`${metodo} ${tabla}`];
      if (fija && !fija.aplicar) return ruta.fulfill({ status: fija.estado ?? 200, json: fija.json });
      let contestar: { status: number; json: unknown };
      if (metodo === 'POST') {
        const fila = { ...cuerpo, id: `${tabla}_nueva_${escrituras.length}` };
        filas[tabla].push(fila);
        contestar = { status: 201, json: [{ id: fila.id }] };
      } else {
        const id = new URL(req.url()).searchParams.get('id')?.replace(/^eq\./, '') ?? '';
        const fila = filas[tabla].find((f) => f.id === id);
        if (metodo === 'PATCH' && fila) Object.assign(fila, cuerpo);
        if (metodo === 'DELETE') filas[tabla] = filas[tabla].filter((f) => f.id !== id);
        contestar = { status: 200, json: fila ? [{ id }] : [] };
      }
      return ruta.fulfill(fija ? { status: fija.estado ?? 200, json: fija.json } : contestar);
    });
  }
  const ph = datos.portfolio_players ?? DE_PH;
  await page.route('**/rest/v1/portfolio_players*', (ruta) =>
    ruta.request().method() === 'GET' ? ruta.fulfill({ json: ph }) : ruta.fallback()
  );
  await page.route('**/rest/v1/portfolio_categories*', (ruta) =>
    ruta.request().method() === 'GET' ? ruta.fulfill({ json: CATEGORIAS }) : ruta.fallback()
  );
  return escrituras;
}

async function conMercadoInventado(page: Page, ruta = '/mercado', opciones: Opciones = {}) {
  const escrituras = await servirMercado(page, opciones);
  await page.goto(ruta);
  return escrituras;
}

/**
 * La última barrera: una escritura hacia la base o la API que no haya simulado esta
 * prueba se corta aquí y la hace fallar (ver `afterEach`). Se registra antes que los
 * simulados, y Playwright prueba primero el último registrado, así que solo llega
 * aquí lo que ninguno atiende.
 */
let escapadas: string[] = [];
async function vigilarEscrituras(page: Page) {
  escapadas = [];
  const esApi = (url: URL) => /\/(rest|storage|functions)\/v1\//.test(url.pathname) || url.pathname.startsWith('/api/');
  await page.route(esApi, (ruta) => {
    const metodo = ruta.request().method();
    // El número de Revisión va por POST, como toda función de la base, pero solo lee.
    const soloLee = new URL(ruta.request().url()).pathname.endsWith('/rpc/my_review_count');
    if (metodo === 'GET' || metodo === 'HEAD' || soloLee) return ruta.fallback();
    escapadas.push(`${metodo} ${ruta.request().url()}`);
    return ruta.abort();
  });
}

/**
 * Hace que el navegador vuelva a leer el perfil, y devuelve lo que leyó.
 *
 * El perfil lo resuelve el servidor al cargar (`app/layout.tsx`) y el navegador no lo
 * vuelve a pedir hasta un SIGNED_IN. Este es el que llega cuando se entra en otra
 * pestaña: Supabase lo avisa por un BroadcastChannel con el nombre de su cookie de
 * sesión. Se manda aquí a mano y sin sesión, que la app no usa: solo relee el perfil.
 */
async function releerPerfil(page: Page): Promise<Fila> {
  const leido = page.waitForResponse(
    (r) => r.url().includes('/rest/v1/profiles') && r.request().method() === 'GET'
  );
  const cookies = await page.context().cookies();
  const canal = cookies
    .map((c) => c.name)
    .find((n) => /^sb-.+-auth-token(\.\d+)?$/.test(n))
    ?.replace(/\.\d+$/, '');
  if (!canal) throw new Error('No hay cookie de sesión de Supabase: ¿caducó e2e/.sesion?');
  await page.evaluate((nombre) => new BroadcastChannel(nombre).postMessage({ event: 'SIGNED_IN', session: null }), canal);
  const cuerpo = await (await leido).json();
  return Array.isArray(cuerpo) ? cuerpo[0] : cuerpo;
}

/**
 * La cuenta de e2e está probando el rol Agente (página Debug), que lee el Mercado
 * pero no lo edita. Para ver lo que ve un Responsable, al perfil que lee el navegador
 * se le añade `editar_mercado` en el rol que cuenta: el de prueba si lo hay, y si no,
 * los suyos (con la marca de desarrollador y sin rol de prueba ya lo tiene todo). La
 * cuenta y la base no se tocan: es solo la respuesta.
 */
async function comoResponsable(page: Page) {
  await page.route('**/rest/v1/profiles*', async (ruta) => {
    if (ruta.request().method() !== 'GET') return ruta.fallback();
    const respuesta = await ruta.fetch();
    const cuerpo = await respuesta.json();
    const perfiles: Fila[] = Array.isArray(cuerpo) ? cuerpo : [cuerpo];
    for (const perfil of perfiles) {
      const devRole = perfil.dev_role as Fila | null | undefined;
      const roles = devRole ? [devRole] : ((perfil.profile_roles as { role: Fila | null }[] | undefined) ?? []).map((r) => r.role);
      for (const rol of roles) {
        if (rol) rol.role_permissions = [...((rol.role_permissions as Fila[] | null) ?? []), { permission: 'editar_mercado' }];
      }
    }
    return ruta.fulfill({ response: respuesta, json: cuerpo });
  });
}

/** Abre el Mercado inventado como Responsable y espera a que se note. */
async function abrirComoResponsable(page: Page, opciones: Opciones = {}) {
  await comoResponsable(page);
  const escrituras = await conMercadoInventado(page, '/mercado', opciones);
  await expect(page.locator('[data-market-club]').first()).toBeVisible();
  await releerPerfil(page);
  await expect(page.getByRole('button', { name: 'Nuevo club' })).toBeVisible();
  return escrituras;
}

const abrirClub = async (page: Page, nombre: string) => {
  await page.locator('[data-market-club]').filter({ hasText: nombre }).click();
  return page.getByRole('dialog', { name: nombre });
};

const irAJugadores = (page: Page) => page.getByRole('tab', { name: 'Jugadores', exact: true }).click();

/** El alta de jugador, con un solo botón: dentro se elige si es de PH o de fuera. */
const botonAnadir = (page: Page) => page.getByRole('button', { name: 'Añadir jugador', exact: true });
const abrirAnadir = async (page: Page, origen: 'De PH' | 'De fuera' = 'De PH') => {
  await botonAnadir(page).click();
  const formulario = page.getByRole('dialog', { name: 'Añadir jugador' });
  // Entra por los de PH, que son los que ya tienen ficha.
  await expect(formulario.getByRole('tab', { name: 'De PH' })).toHaveAttribute('aria-selected', 'true');
  if (origen === 'De fuera') await formulario.getByRole('tab', { name: origen }).click();
  return formulario;
};

/** Abre el panel de un jugador de PH en el mercado desde la vista Jugadores. */
const abrirDePh = async (page: Page, nombre: string) => {
  await irAJugadores(page);
  // Por el nombre entero: «Jugador Prueba» va dentro de «Jugador Prueba Dos».
  await page.locator('[data-ph-market-player]').filter({ has: page.getByText(nombre, { exact: true }) }).click();
  return page.getByRole('dialog', { name: nombre, exact: true });
};

/**
 * Las lecturas del Mercado que hace la página desde ahora: cada recarga pide sus tablas.
 * Sirve para comprobar si algo recargó o no.
 */
const contarLecturas = (page: Page) => {
  const lecturas: string[] = [];
  page.on('request', (req) => {
    if (req.method() === 'GET' && /\/rest\/v1\/market_clubs/.test(req.url())) lecturas.push(req.url());
  });
  return lecturas;
};

/** Lo que mide el documento de más sobre el ancho de la pantalla: tiene que ser 0 o menos. */
const sobraDeAncho = (page: Page) => page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);

test.describe('Mercado, con datos inventados', () => {
  test.skip(!haySesion, 'Requiere sesión: define PLAYWRIGHT_USER y PLAYWRIGHT_PASS.');
  test.use({ storageState: haySesion ? RUTA_SESION : undefined, serviceWorkers: 'block' });

  test.beforeEach(async ({ page }) => {
    await vigilarEscrituras(page);
  });
  test.afterEach(() => {
    expect(escapadas, 'Escrituras sin simular: no pueden llegar a la base, que es la de producción.').toEqual([]);
  });

  test('empieza en la primera pestaña de país y solo enseña sus clubes', async ({ page }) => {
    await conMercadoInventado(page);
    const paises = page.getByRole('tablist', { name: 'País' });
    await expect(paises.getByRole('tab')).toHaveCount(2);
    await expect(paises.getByRole('tab', { name: 'País Uno 2' })).toHaveAttribute('aria-selected', 'true');
    await expect(paises.getByRole('tab', { name: 'País Dos 1' })).toHaveAttribute('aria-selected', 'false');

    await expect(page.locator('[data-market-club]')).toHaveCount(2);
    await expect(page.locator('[data-market-club]').filter({ hasText: 'Club Dos' })).toContainText('Sin datos aún');
    // Dentro de un país no se repite su nombre encima de la lista.
    await expect(page.getByRole('heading', { name: 'País Uno' })).toHaveCount(0);
  });

  test('un club sin necesidades pero con nota enseña la nota, no «Sin datos aún»', async ({ page }) => {
    await conMercadoInventado(page, '/mercado', {
      datos: { market_clubs: [club({ id: 'club_4', name: 'Club Cuatro', country: 'País Uno', notes: 'No buscan a nadie' })] },
    });
    const fila = page.locator('[data-market-club]').filter({ hasText: 'Club Cuatro' });
    await expect(fila).toContainText('No buscan a nadie');
    await expect(fila).not.toContainText('Sin datos aún');
    await expect(await abrirClub(page, 'Club Cuatro')).not.toContainText('Sin datos aún');
  });

  test('a un club no se le sugieren sus propios jugadores', async ({ page }) => {
    await conMercadoInventado(page, '/mercado', {
      datos: {
        portfolio_players: [jugadorPh({ id: 'ph_1', name: 'Jugador Prueba', position: 'MC', owner_club: 'CLUB UNO' })],
        market_players: [...DE_FUERA, { ...DE_FUERA[0], id: 'mp_2', name: 'Jugador De Casa', current_club: 'Club Uno' }],
      },
    });
    const panel = await abrirClub(page, 'Club Uno');
    await expect(panel.locator('[data-suggestion="market"]')).toHaveCount(1);
    await expect(panel.locator('[data-suggestion="market"]')).toContainText('Jugador De Fuera');
    await expect(panel.locator('[data-suggestion="ph"]')).toHaveCount(0);
  });

  test('tocar otra pestaña de país cambia la lista, y las flechas también', async ({ page }) => {
    await conMercadoInventado(page);
    const paises = page.getByRole('tablist', { name: 'País' });
    await paises.getByRole('tab', { name: 'País Dos 1' }).click();

    await expect(paises.getByRole('tab', { name: 'País Dos 1' })).toHaveAttribute('aria-selected', 'true');
    await expect(page.locator('[data-market-club]')).toHaveCount(1);
    await expect(page.locator('[data-market-club]')).toContainText('Club Tres');
    await expect(page.locator('[data-market-club]')).toContainText('1 ofrecido');

    await page.keyboard.press('ArrowLeft');
    await expect(paises.getByRole('tab', { name: 'País Uno 2' })).toHaveAttribute('aria-selected', 'true');
    await expect(page.locator('[data-market-club]')).toHaveCount(2);
  });

  test('una búsqueda encuentra un club de otro país, y al borrarla se vuelve a la pestaña elegida', async ({ page }) => {
    await conMercadoInventado(page);
    // Se parte de la pestaña que no es la de entrada: al borrar, tiene que volver a esta.
    const paises = page.getByRole('tablist', { name: 'País' });
    await paises.getByRole('tab', { name: 'País Dos 1' }).click();
    await page.getByRole('searchbox', { name: 'Buscar club' }).fill('uno');

    await expect(page.getByText('Buscando en todos los países')).toBeVisible();
    // Club Dos sale por su país, País Uno, aunque la fila no lo enseñe.
    await expect(page.locator('[data-market-club]')).toHaveCount(2);
    await expect(page.locator('[data-country-group="País Uno"]')).toContainText('Club Uno');
    // Lo escrito sale coloreado, como en WhatsApp: en el nombre y en la categoría.
    await expect(page.locator('[data-market-club] mark')).toHaveText(['Uno', 'Uno']);

    await page.getByRole('button', { name: 'Limpiar búsqueda' }).click();
    await expect(page.locator('[data-market-club] mark')).toHaveCount(0);
    await expect(page.getByText('Buscando en todos los países')).toHaveCount(0);
    await expect(paises.getByRole('tab', { name: 'País Dos 1' })).toHaveAttribute('aria-selected', 'true');
    await expect(page.locator('[data-market-club]')).toHaveCount(1);
    await expect(page.locator('[data-market-club]')).toContainText('Club Tres');
  });

  test('un club enseña quién encaja, de PH y de fuera', async ({ page }) => {
    await conMercadoInventado(page);
    const panel = await abrirClub(page, 'Club Uno');

    await expect(panel).toContainText('Encajan');
    // De PH, solo el que está en el mercado, con su nota debajo del nombre. Jugador Sin
    // Mercado también juega de MC, pero nadie lo ha puesto en el mercado.
    await expect(panel.locator('[data-suggestion="ph"]')).toHaveCount(1);
    await expect(panel.locator('[data-suggestion="ph"]')).toContainText('Jugador Prueba');
    await expect(panel.locator('[data-suggestion="ph"] [data-ph-note]')).toHaveText('Acaba contrato en junio');
    await expect(panel).not.toContainText('Jugador Sin Mercado');
    await expect(panel.locator('[data-suggestion="market"]')).toHaveCount(1);
    await expect(panel.locator('[data-suggestion="market"]')).toContainText('Jugador De Fuera');
    await expect(panel).toContainText('Ya ofrecidos');
    await expect(panel).toContainText('Nadie todavía');
  });

  test('una necesidad de cualquier posición enseña 8 por grupo y «Ver los N» enseña todos', async ({ page }) => {
    // Diez porteros en el mercado más los dos de siempre: doce de PH encajan en
    // «cualquier posición». Jugador Sin Mercado, no: sería el tercero y movería el orden.
    const porteros = Array.from({ length: 10 }, (_, i) =>
      jugadorPh({ id: `ph_p${i + 1}`, name: `Portero Prueba ${String(i + 1).padStart(2, '0')}`, position: 'POR' })
    );
    const enElMercado = [
      ...EN_EL_MERCADO,
      ...porteros.map((_, i) => ({ id: `mph_p${i + 1}`, portfolio_player_id: `ph_p${i + 1}`, notes: null })),
    ];
    const cualquiera = { id: 'need_any', club_id: 'club_2', positions: [], notes: null, conditions: null, status: 'open', sort_order: 1 };
    await conMercadoInventado(page, '/mercado', {
      datos: {
        portfolio_players: [...DE_PH, ...porteros],
        market_ph_players: enElMercado,
        market_needs: [...NECESIDADES, cualquiera],
      },
    });
    const panel = await abrirClub(page, 'Club Dos');
    const sugeridos = panel.locator('[data-suggestion="ph"]');

    await expect(sugeridos).toHaveCount(8);
    await expect(sugeridos.first()).toContainText('Jugador Prueba');
    await expect(sugeridos.nth(7)).toContainText('Portero Prueba 06');
    await panel.getByRole('button', { name: 'Ver los 12' }).click();
    await expect(sugeridos).toHaveCount(12);
    // El botón se va al pulsarlo: el foco pasa a la primera fila nueva, no al principio.
    // A su botón («Ofrecer») si la cuenta puede cambiar el Mercado, y si no, a la fila.
    await expect
      .poll(() => sugeridos.nth(8).evaluate((fila) => fila.contains(document.activeElement)))
      .toBe(true);
    // Mismo orden: los que ya se veían siguen arriba.
    await expect(sugeridos.nth(7)).toContainText('Portero Prueba 06');
    await expect(sugeridos.nth(8)).toContainText('Portero Prueba 07');
    await expect(panel.getByRole('button', { name: 'Ver los 12' })).toHaveCount(0);
  });

  test('de un club se pasa a un jugador de fuera y se vuelve', async ({ page }) => {
    await conMercadoInventado(page);
    const panel = await abrirClub(page, 'Club Uno');
    await panel.locator('[data-suggestion="market"]').getByRole('button', { name: /^Jugador De Fuera/ }).click();

    await expect(page.getByRole('dialog', { name: 'Jugador De Fuera' })).toContainText('Quién lo lleva');
    await page.getByRole('button', { name: 'Volver a Club Uno' }).click();
    await expect(page.getByRole('dialog', { name: 'Club Uno' })).toContainText('Encajan');
  });

  test('el filtro de posición deja solo los clubes del país que la buscan', async ({ page }) => {
    await conMercadoInventado(page);
    await expect(page.locator('[data-market-club]')).toHaveCount(2);
    await filtrar(page, 'Mediocentro');
    await expect(page.locator('[data-market-club]')).toHaveCount(1);
    await expect(page.locator('[data-market-club]')).toContainText('Club Uno');
    await expect(page.getByRole('status').filter({ hasText: '1 club' })).toBeVisible();

    // Club Tres busca un delantero, pero es de País Dos: en País Uno no sale nadie.
    await filtrar(page, 'Mediocentro', 'Delantero');
    await expect(page.locator('[data-market-club]')).toHaveCount(0);
    await expect(page.getByText('Ningún club encaja con la búsqueda.')).toBeVisible();
  });

  test('con varias posiciones sale quien busca cualquiera, y su fila enseña solo las marcadas', async ({ page }) => {
    const dePaisUno = (id: string, name: string) => club({ id, name, country: 'País Uno', category: 'Liga Uno' });
    const busca = (id: string, club_id: string, positions: string[]) => ({ ...NECESIDADES[0], id, club_id, positions });
    await conMercadoInventado(page, '/mercado', {
      datos: {
        market_clubs: [dePaisUno('a', 'Alfa'), dePaisUno('b', 'Beta'), dePaisUno('c', 'Gamma'), dePaisUno('d', 'Zeta')],
        market_needs: [
          busca('n1', 'a', []),
          busca('n2', 'b', ['LD', 'MC', 'POR']),
          busca('n3', 'c', ['POR']),
          busca('n4', 'd', ['DEL']),
        ],
        market_offers: [],
      },
    });
    const filas = page.locator('[data-market-club]');
    await expect(filas).toHaveCount(4);

    await filtrar(page, 'Lateral der.', 'Delantero');
    // Alfa acepta a cualquiera: sale, pero detrás de los que piden esas por su nombre.
    await expect(filas).toHaveCount(3);
    await expect(filas.nth(0)).toContainText('Beta');
    await expect(filas.nth(0)).toContainText('Lateral der.');
    await expect(filas.nth(0)).toContainText('y 2 más');
    await expect(filas.nth(0)).not.toContainText('POR');
    await expect(filas.nth(1)).toContainText('Zeta');
    await expect(filas.nth(2)).toContainText('Alfa');
    await expect(filas.nth(2)).toContainText('Cualquier posición');

    // Quitar una desde su botón: la otra sigue, y el foco no se pierde.
    await page.getByRole('button', { name: 'Quitar el filtro Delantero' }).click();
    await expect(filas).toHaveCount(2);
    await expect(page.getByRole('button', { name: 'Filtros, 1 puesto' })).toBeFocused();
    await page.getByRole('button', { name: 'Quitar el filtro Lateral der.' }).click();
    await expect(filas).toHaveCount(4);
    await expect(filas.nth(1)).toContainText('POR');
  });

  test('las categorías del filtro son las del país que se mira, y al cambiar de país se sueltan', async ({ page }) => {
    await conMercadoInventado(page);
    const panel = page.getByRole('dialog', { name: 'Filtros' });
    const filas = page.locator('[data-market-club]');

    await page.getByRole('button', { name: 'Filtros', exact: true }).click();
    await expect(panel.getByRole('group', { name: /^Categoría/ }).getByRole('checkbox')).toHaveText(['', '']);
    await expect(panel.getByRole('checkbox', { name: 'Liga Dos' })).toBeVisible();
    await expect(panel.getByRole('checkbox', { name: 'Liga Tres' })).toHaveCount(0);
    await page.keyboard.press('Escape');
    await expect(panel).toBeHidden();

    await filtrar(page, 'Liga Dos');
    await expect(filas).toHaveCount(1);
    await expect(filas).toContainText('Club Dos');

    // Con una categoría marcada, buscar no se va a otros países: es de este.
    const buscar = page.getByRole('searchbox', { name: 'Buscar club' });
    await buscar.fill('club');
    await expect(page.getByText('Buscando en País Uno')).toBeVisible();
    await expect(filas).toHaveCount(1);
    await buscar.fill('');

    // País Dos solo tiene una: no hay nada que elegir.
    await page.getByRole('tab', { name: /País Dos/ }).click();
    await expect(filas).toContainText('Club Tres');
    await expect(page.getByRole('button', { name: 'Quitar el filtro Liga Dos' })).toHaveCount(0);
    await page.getByRole('button', { name: 'Filtros', exact: true }).click();
    await expect(panel.getByRole('checkbox', { name: 'Delantero' })).toBeVisible();
    await expect(panel.getByRole('group', { name: /^Categoría/ })).toHaveCount(0);
  });

  test('el panel de filtros cabe en la pantalla y en el móvil dice cuántos quedan', async ({ page, isMobile }) => {
    await conMercadoInventado(page);
    await page.getByRole('button', { name: 'Filtros', exact: true }).click();
    const panel = page.getByRole('dialog', { name: 'Filtros' });
    await panel.getByText('Mediocentro', { exact: true }).click();
    await expect(panel.getByRole('checkbox', { name: 'Mediocentro' })).toBeChecked();
    const ver = panel.getByRole('button', { name: 'Ver 1 club' });
    if (isMobile) {
      await ver.click();
      await expect(panel).toBeHidden();
    } else {
      await expect(ver).toBeHidden();
      // Se aplica al momento, con el panel abierto.
      await expect(page.locator('[data-market-club]')).toHaveCount(1);
      await expect(panel).toBeVisible();
    }
    await expect(page.locator('[data-market-club]')).toHaveCount(1);
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
  });

  test('un jugador de fuera enseña qué clubes buscan su posición', async ({ page }) => {
    await conMercadoInventado(page);
    await irAJugadores(page);
    await expect(page).toHaveURL(/vista=jugadores/);

    await page.locator('[data-market-player]').filter({ hasText: 'Jugador De Fuera' }).click();
    const panel = page.getByRole('dialog', { name: 'Jugador De Fuera' });
    await expect(panel).toContainText('Clubes que buscan su posición');
    await expect(panel).toContainText('Club Uno');
    await expect(panel).toContainText('Zurdo');
  });

  test('la vista Jugadores enseña primero los de PH en el mercado y luego los de fuera, cada grupo con su número', async ({
    page,
  }) => {
    await conMercadoInventado(page);
    await irAJugadores(page);

    const dePh = page.locator('[data-players-group="ph"]');
    const deFuera = page.locator('[data-players-group="market"]');
    await expect(page.locator('[data-players-group]')).toHaveCount(2);
    await expect(page.locator('[data-players-group]').first()).toHaveAttribute('data-players-group', 'ph');
    await expect(dePh.getByRole('heading')).toHaveText('De PH en el mercado2');
    await expect(deFuera.getByRole('heading')).toHaveText('De fuera1');
    // Por nombre, con su posición, su club en la cartera y la nota. El que no está en el
    // mercado no sale.
    await expect(dePh.locator('[data-ph-market-player]')).toHaveCount(2);
    await expect(dePh.locator('[data-ph-market-player]').first()).toContainText('Jugador Prueba');
    await expect(dePh.locator('[data-ph-market-player]').first()).toContainText('MC');
    await expect(dePh.locator('[data-ph-market-player]').first()).toContainText('Club Seis');
    await expect(dePh.locator('[data-ph-market-player]').first()).toContainText('Acaba contrato en junio');
    await expect(dePh).not.toContainText('Jugador Sin Mercado');
  });

  test('en Jugadores, buscar y filtrar valen para los dos grupos; la búsqueda mira también la nota y el club', async ({
    page,
  }) => {
    const deOtroClub = { ...DE_PH[1], owner_club: 'Club Siete' };
    await conMercadoInventado(page, '/mercado', { datos: { portfolio_players: [DE_PH[0], deOtroClub, DE_PH[2]] } });
    await irAJugadores(page);
    const buscar = page.getByRole('searchbox', { name: 'Buscar jugador' });

    await buscar.fill('CONTRATO');
    await expect(page.locator('[data-ph-market-player]')).toHaveCount(1);
    await expect(page.locator('[data-ph-market-player] mark:visible')).toHaveText(['contrato']);
    await expect(page.locator('[data-players-group="market"]')).toContainText('Ninguno encaja con la búsqueda.');

    // El club que enseña la fila también se busca, y se colorea donde se ve.
    await buscar.fill('siete');
    await expect(page.locator('[data-ph-market-player]')).toHaveCount(1);
    await expect(page.locator('[data-ph-market-player]')).toContainText('Jugador Prueba Dos');
    await expect(page.locator('[data-ph-market-player] mark:visible')).toHaveText(['Siete']);

    await buscar.fill('');
    await filtrar(page, 'Delantero');
    await expect(page.locator('[data-ph-market-player]')).toHaveCount(1);
    await expect(page.locator('[data-ph-market-player]')).toContainText('Jugador Prueba Dos');
    await expect(page.locator('[data-market-player]')).toHaveCount(0);

    // Con los dos grupos vacíos se dice una vez, como antes.
    await buscar.fill('zzzz');
    await expect(page.locator('[data-players-group]')).toHaveCount(0);
    await expect(page.getByText('Ningún jugador encaja con la búsqueda.')).toBeVisible();
  });

  test('en un jugador de fuera solo se colorea lo que la búsqueda mira', async ({ page }) => {
    const zurdo = { ...DE_FUERA[0], notes: 'Zurdo cerrado' };
    await conMercadoInventado(page, '/mercado?vista=jugadores', { datos: { market_players: [zurdo] } });
    const buscar = page.getByRole('searchbox', { name: 'Buscar jugador' });

    // Sale por la anotación, que la fila no enseña: «Zurdo», el pie, no se colorea.
    await buscar.fill('zurdo');
    await expect(page.locator('[data-market-player]')).toHaveCount(1);
    await expect(page.locator('[data-market-player] mark')).toHaveCount(0);

    await buscar.fill('cinco');
    await expect(page.locator('[data-market-player] mark:visible')).toHaveText(['Cinco']);
  });

  test('el panel de un jugador de PH dice su posición, su nota, quién lo busca y a quién se ofreció', async ({ page }) => {
    // Otra necesidad de delantero, en Club Uno: lo busca, y Club Tres ya lo tiene ofrecido.
    const otra = { id: 'need_3', club_id: 'club_1', positions: ['DEL'], notes: null, conditions: null, status: 'open', sort_order: 2 };
    await conMercadoInventado(page, '/mercado', { datos: { market_needs: [...NECESIDADES, otra] } });
    const panel = await abrirDePh(page, 'Jugador Prueba Dos');

    await expect(panel).toContainText('De PH · en el mercado');
    await expect(panel).toContainText('Delantero');
    await expect(panel).toContainText('Sin nota');
    const secciones = panel.locator('section');
    await expect(secciones.filter({ hasText: 'Clubes que buscan su posición' })).toContainText('Club Uno');
    await expect(secciones.filter({ hasText: 'Clubes que buscan su posición' })).not.toContainText('Club Tres');
    await expect(secciones.filter({ hasText: 'Ofrecido a' })).toContainText('Club Tres');
    await expect(panel.getByRole('link', { name: 'Ver su ficha en el campograma' })).toHaveAttribute(
      'href',
      '/campograma/j/ph_2'
    );

    await secciones.filter({ hasText: 'Ofrecido a' }).getByRole('button', { name: /Club Tres/ }).click();
    await expect(page.getByRole('dialog', { name: 'Club Tres' })).toContainText('Ya ofrecidos');
    await page.getByRole('button', { name: 'Volver a Jugador Prueba Dos' }).click();
    await expect(page.getByRole('dialog', { name: 'Jugador Prueba Dos' })).toContainText('Ofrecido a');
  });

  test('un enlace a un club abre su panel, y uno roto lo dice', async ({ page }) => {
    await conMercadoInventado(page, '/mercado?club=club_3');
    await expect(page.getByRole('dialog', { name: 'Club Tres' })).toContainText('Jugador Prueba Dos');
    await expect(page).not.toHaveURL(/club=/);
    // Detrás de la hoja queda la pestaña del país del club, no la de entrada.
    await page.keyboard.press('Escape');
    await expect(page.getByRole('dialog', { name: 'Club Tres' })).toHaveCount(0);
    const paises = page.getByRole('tablist', { name: 'País' });
    await expect(paises.getByRole('tab', { name: 'País Dos 1' })).toHaveAttribute('aria-selected', 'true');
    await expect(page.locator('[data-market-club]')).toContainText('Club Tres');

    await page.goto('/mercado?club=no_existe');
    await expect(page.getByText('Ese enlace no lleva a ningún club del mercado.')).toBeVisible();
    await expect(page).not.toHaveURL(/club=/);
  });

  test('un enlace a un jugador de PH abre su panel, y uno que no está en el mercado lo dice', async ({ page }) => {
    await conMercadoInventado(page, '/mercado?ph=ph_1');
    const panel = page.getByRole('dialog', { name: 'Jugador Prueba', exact: true });
    await expect(panel).toContainText('De PH · en el mercado');
    await expect(panel).toContainText('Acaba contrato en junio');
    await expect(page).not.toHaveURL(/ph=/);

    // Jugador Sin Mercado está en la cartera, pero no en el mercado: no hay panel que abrir.
    await page.goto('/mercado?ph=ph_3');
    await expect(page.getByText('Ese enlace no lleva a ningún jugador de PH en el mercado.')).toBeVisible();
    await expect(page.getByRole('dialog', { name: 'Jugador Sin Mercado' })).toHaveCount(0);
    await expect(page).not.toHaveURL(/ph=/);
  });

  test('en el móvil, ni las filas ni las pestañas de país se salen de ancho', async ({ page, isMobile }) => {
    test.skip(!isMobile, 'Es el ancho del iPhone el que aprieta.');
    await page.setViewportSize({ width: 375, height: 812 });
    // Países de sobra para que la fila de pestañas no quepa y tenga que desplazarse.
    const masPaises = ['País Tres Largo', 'País Cuatro Largo', 'País Cinco Largo', 'País Seis Largo'].map((pais, i) =>
      club({ id: `club_x${i}`, name: `Club Extra ${i}`, country: pais, category: 'Liga Extra' })
    );
    // Una nota larga, para ver que la fila de PH la corta en vez de ensancharse.
    const notaLarga = { ...EN_EL_MERCADO[0], notes: 'Acaba contrato en junio y quiere una cesión en una liga con minutos '.repeat(3) };
    await conMercadoInventado(page, '/mercado', {
      datos: { market_clubs: [...CLUBES, ...masPaises], market_ph_players: [notaLarga, EN_EL_MERCADO[1]] },
    });
    await expect(page.locator('[data-market-club]')).toHaveCount(2);

    const paises = page.getByRole('tablist', { name: 'País' });
    await expect(paises.getByRole('tab')).toHaveCount(6);
    // Una sola fila que se desplaza de lado, no varias.
    const alturas = await paises.getByRole('tab').evaluateAll((tabs) => new Set(tabs.map((t) => t.getBoundingClientRect().top)).size);
    expect(alturas).toBe(1);
    expect(await sobraDeAncho(page)).toBeLessThanOrEqual(0);

    await irAJugadores(page);
    await expect(page.locator('[data-ph-market-player]')).toHaveCount(2);
    expect(await sobraDeAncho(page)).toBeLessThanOrEqual(0);

    // Un enlace a un club de la última pestaña la deja a la vista, no fuera por la derecha.
    await page.goto('/mercado?club=club_x3');
    await expect(page.getByRole('dialog', { name: 'Club Extra 3' })).toBeVisible();
    await page.keyboard.press('Escape');
    const elegida = paises.getByRole('tab', { selected: true });
    await expect(elegida).toContainText('País Seis Largo');
    const caja = await elegida.boundingBox();
    expect(caja && caja.x >= 0 && caja.x + caja.width <= 375).toBe(true);
  });

  test('en una tableta de pie, con la barra lateral abierta, las posiciones de un club caben', async ({ page, isMobile }) => {
    test.skip(isMobile, 'En el móvil no hay barra lateral que quite ancho.');
    await page.setViewportSize({ width: 820, height: 1180 });
    const positions = ['DEL', 'EI', 'ED', 'MCOI', 'MCOD', 'MC', 'LI', 'DFCI'];
    await conMercadoInventado(page, '/mercado', {
      datos: { market_needs: [{ ...NECESIDADES[0], positions }, NECESIDADES[1]] },
    });
    const fila = page.locator('[data-market-club]').filter({ hasText: 'Club Uno' });
    await expect(fila).toContainText('MCO-I');
    const { filas, seSale } = await fila.evaluate((boton) => {
      const chips = [...boton.querySelectorAll('span.border')].map((c) => c.getBoundingClientRect());
      return {
        filas: new Set(chips.map((c) => c.top)).size,
        seSale: Math.max(...chips.map((c) => c.right)) > boton.getBoundingClientRect().right,
      };
    });
    expect(filas).toBeLessThanOrEqual(2);
    expect(seSale).toBe(false);
  });

  for (const width of [820, 1024]) {
    test(`en una tableta (${width} px), con la barra lateral abierta, el club de un jugador se lee entero`, async ({
      page,
      isMobile,
    }) => {
      test.skip(isMobile, 'En el móvil no hay barra lateral que quite ancho.');
      await page.setViewportSize({ width, height: 1180 });
      await conMercadoInventado(page);
      await irAJugadores(page);
      const club = page.locator('[data-market-player] span:visible').filter({ hasText: 'Club Cinco' }).last();
      await expect(club).toBeVisible();
      const { cabe, ancho } = await club.evaluate((el) => ({
        cabe: el.scrollWidth <= el.clientWidth,
        ancho: el.clientWidth,
      }));
      expect(ancho).toBeGreaterThan(60);
      expect(cabe).toBe(true);
    });
  }

  test('si no carga, se puede reintentar', async ({ page }) => {
    await servirMercado(page);
    await page.unroute('**/rest/v1/market_clubs*');
    await page.route('**/rest/v1/market_clubs*', (ruta) => ruta.abort());
    await page.goto('/mercado');

    await expect(page.getByText('No se ha podido cargar el mercado')).toBeVisible();
    await expect(page.getByRole('button', { name: 'Reintentar' })).toBeVisible();
  });

  test('sin editar_mercado no sale ningún botón de cambiar', async ({ page }) => {
    await conMercadoInventado(page);
    await expect(page.locator('[data-market-club]').first()).toBeVisible();
    // Releer el perfil es lo mismo que hacen las de Responsable, pero sin añadir nada.
    const perfil = await releerPerfil(page);
    expect(
      deriveAccess(toProfile(perfil)).can('editar_mercado'),
      'La cuenta de e2e debe probar un rol sin editar_mercado (Agente, en la página Debug).'
    ).toBe(false);

    await expect(page.getByRole('button', { name: 'Nuevo club' })).toHaveCount(0);
    const panel = await abrirClub(page, 'Club Uno');
    await expect(panel).toContainText('Encajan');
    for (const nombre of [/^Editar/, /^Nueva necesidad/, /^Borrar/, /^Marcar cubierta/, /^Ofrecer/]) {
      await expect(panel.getByRole('button', { name: nombre })).toHaveCount(0);
    }

    await page.goto('/mercado?club=club_3');
    const conOfrecido = page.getByRole('dialog', { name: 'Club Tres' });
    await expect(conOfrecido.locator('[data-offer]')).toHaveCount(1);
    await expect(conOfrecido.getByRole('button', { name: /^Quitar/ })).toHaveCount(0);

    await page.keyboard.press('Escape');
    await irAJugadores(page);
    await expect(page.locator('[data-market-player]')).toHaveCount(1);
    await expect(botonAnadir(page)).toHaveCount(0);

    await page.locator('[data-market-player]').click();
    const deFuera = page.getByRole('dialog', { name: 'Jugador De Fuera' });
    await expect(deFuera).toContainText('Quién lo lleva');
    for (const nombre of [/^Editar/, /^Borrar/]) {
      await expect(deFuera.getByRole('button', { name: nombre })).toHaveCount(0);
    }
    await page.keyboard.press('Escape');

    await page.locator('[data-ph-market-player]').filter({ hasText: 'Jugador Prueba Dos' }).click();
    const dePh = page.getByRole('dialog', { name: 'Jugador Prueba Dos' });
    await expect(dePh).toContainText('Ofrecido a');
    await expect(dePh.getByRole('link', { name: 'Ver su ficha en el campograma' })).toBeVisible();
    await expect(dePh.getByRole('button', { name: 'Editar nota' })).toHaveCount(0);
    await expect(dePh.getByRole('button', { name: 'Quitar del mercado' })).toHaveCount(0);
  });
});

test.describe('Mercado, editar como Responsable sin escribir en la base', () => {
  test.skip(!haySesion, 'Requiere sesión: define PLAYWRIGHT_USER y PLAYWRIGHT_PASS.');
  test.use({ storageState: haySesion ? RUTA_SESION : undefined, serviceWorkers: 'block' });

  test.beforeEach(async ({ page }) => {
    await vigilarEscrituras(page);
  });
  test.afterEach(() => {
    expect(escapadas, 'Escrituras sin simular: no pueden llegar a la base, que es la de producción.').toEqual([]);
  });

  test('un responsable da de alta una necesidad con lo escrito', async ({ page }) => {
    const escrituras = await abrirComoResponsable(page);
    const panel = await abrirClub(page, 'Club Uno');
    await panel.getByRole('button', { name: 'Nueva necesidad' }).click();

    const formulario = page.getByRole('dialog', { name: 'Nueva necesidad' });
    await formulario.getByRole('checkbox', { name: 'Mediocentro' }).check();
    await formulario.getByLabel('Anotaciones').fill(' Zurdo ');
    await formulario.getByRole('button', { name: 'Guardar', exact: true }).click();

    // Vuelve al club, que ya enseña la necesidad nueva.
    await expect(page.getByRole('dialog', { name: 'Club Uno' }).locator('[data-need]')).toHaveCount(2);
    expect(escrituras).toHaveLength(1);
    expect(escrituras[0]).toMatchObject({ tabla: 'market_needs', metodo: 'POST' });
    expect(escrituras[0].cuerpo).toEqual({
      club_id: 'club_1',
      positions: ['MC'],
      notes: 'Zurdo',
      conditions: null,
      status: 'open',
      sort_order: 2,
    });
  });

  test('ofrecer un jugador lo pasa a Ya ofrecidos', async ({ page }) => {
    const escrituras = await abrirComoResponsable(page);
    const panel = await abrirClub(page, 'Club Uno');
    const necesidad = panel.locator('[data-need]').first();
    await necesidad.getByRole('button', { name: 'Ofrecer a Jugador Prueba' }).click();

    await expect(necesidad.locator('[data-offer="ph"]')).toContainText('Jugador Prueba');
    await expect(necesidad.locator('[data-suggestion="ph"]')).toHaveCount(0);
    expect(escrituras).toHaveLength(1);
    expect(escrituras[0]).toMatchObject({ tabla: 'market_offers', metodo: 'POST' });
    expect(escrituras[0].cuerpo).toEqual({ need_id: 'need_1', portfolio_player_id: 'ph_1' });
  });

  test('quitar un ofrecido lo devuelve a las sugerencias', async ({ page }) => {
    const escrituras = await abrirComoResponsable(page);
    await page.getByRole('tablist', { name: 'País' }).getByRole('tab', { name: 'País Dos 1' }).click();
    const panel = await abrirClub(page, 'Club Tres');
    await panel.getByRole('button', { name: /^Quitar a Jugador Prueba Dos/ }).click();

    await expect(panel.locator('[data-suggestion="ph"]')).toContainText('Jugador Prueba Dos');
    expect(escrituras).toHaveLength(1);
    expect(escrituras[0]).toMatchObject({ tabla: 'market_offers', metodo: 'DELETE' });
    expect(escrituras[0].url).toContain('id=eq.off_1');
  });

  test('marcar cubierta manda solo el estado, y se puede reabrir', async ({ page }) => {
    const escrituras = await abrirComoResponsable(page);
    const panel = await abrirClub(page, 'Club Uno');
    // El botón dice de qué necesidad es: con varias, el lector no oye tres iguales.
    await panel.getByRole('button', { name: 'Marcar cubierta la necesidad de Mediocentro' }).click();

    await expect(panel.locator('[data-need]')).toContainText('Cubierta');
    expect(escrituras[0]).toMatchObject({ tabla: 'market_needs', metodo: 'PATCH' });
    expect(escrituras[0].url).toContain('id=eq.need_1');
    // Nada más que el estado: si otro cambió la nota mientras tanto, no se le pisa.
    expect(escrituras[0].cuerpo).toEqual({ status: 'covered' });

    await panel.getByRole('button', { name: 'Reabrir la necesidad de Mediocentro' }).click();
    await expect(panel.locator('[data-need]')).not.toContainText('Cubierta');
    expect(escrituras[1].cuerpo).toEqual({ status: 'open' });
  });

  test('editar una necesidad manda solo lo que cambia: ni el estado ni lo demás', async ({ page }) => {
    const escrituras = await abrirComoResponsable(page);
    const panel = await abrirClub(page, 'Club Uno');
    await panel.getByRole('button', { name: 'Editar la necesidad de Mediocentro' }).click();
    const formulario = page.getByRole('dialog', { name: 'Editar necesidad' });
    await formulario.getByLabel('Anotaciones').fill('Nota cambiada');
    await formulario.getByRole('button', { name: 'Guardar cambios' }).click();

    // Lo demás (las condiciones, que siguen ahí) no viaja: si otro lo cambió con este
    // formulario abierto, no se le pisa.
    await expect(page.getByRole('dialog', { name: 'Club Uno' })).toContainText('Nota cambiada');
    await expect(page.getByRole('dialog', { name: 'Club Uno' })).toContainText('Cesión');
    expect(escrituras).toHaveLength(1);
    expect(escrituras[0]).toMatchObject({ tabla: 'market_needs', metodo: 'PATCH' });
    expect(escrituras[0].url).toContain('id=eq.need_1');
    expect(escrituras[0].cuerpo).toEqual({ notes: 'Nota cambiada' });
  });

  test('editar un club manda solo lo que cambia, y lo que queda igual al guardar no envía nada', async ({ page }) => {
    const escrituras = await abrirComoResponsable(page);
    const panel = await abrirClub(page, 'Club Uno');

    // Escrito de otra forma, el país es el mismo: no hay nada que guardar y se vuelve al club.
    const formulario = page.locator('[data-club-form]');
    await panel.getByRole('button', { name: 'Editar club' }).click();
    await formulario.getByLabel('País').fill('pais uno ');
    await formulario.getByRole('button', { name: 'Guardar cambios' }).click();
    await expect(formulario).toHaveCount(0);
    await expect(panel).toContainText('Encajan');
    expect(escrituras).toHaveLength(0);

    await panel.getByRole('button', { name: 'Editar club' }).click();
    await formulario.getByLabel('Categoría').fill('Liga Nueva');
    await formulario.getByRole('button', { name: 'Guardar cambios' }).click();

    await expect(formulario).toHaveCount(0);
    // La base falsa junta lo enviado con lo que había: categoría nueva, notas de siempre.
    await expect(panel).toContainText('Liga Nueva');
    await expect(panel).toContainText('Anotación inventada.');
    expect(escrituras).toHaveLength(1);
    expect(escrituras[0]).toMatchObject({ tabla: 'market_clubs', metodo: 'PATCH' });
    expect(escrituras[0].url).toContain('id=eq.club_1');
    expect(escrituras[0].cuerpo).toEqual({ category: 'Liga Nueva' });
  });

  test('editar un jugador de fuera manda solo lo que cambia, con las posiciones enteras', async ({ page }) => {
    const escrituras = await abrirComoResponsable(page);
    await irAJugadores(page);
    await page.locator('[data-market-player]').filter({ hasText: 'Jugador De Fuera' }).click();
    await page.getByRole('dialog', { name: 'Jugador De Fuera' }).getByRole('button', { name: 'Editar jugador' }).click();

    const formulario = page.locator('[data-market-player-form]');
    await formulario.getByRole('checkbox', { name: 'Delantero' }).check();
    await formulario.getByLabel('Altura (cm)').fill('185');
    await formulario.getByRole('button', { name: 'Guardar cambios' }).click();

    await expect(formulario).toHaveCount(0);
    await expect(page.getByRole('dialog', { name: 'Jugador De Fuera' })).toContainText('185 cm');
    expect(escrituras).toHaveLength(1);
    expect(escrituras[0]).toMatchObject({ tabla: 'market_players', metodo: 'PATCH' });
    expect(escrituras[0].url).toContain('id=eq.mp_1');
    // Las posiciones van todas, en el orden del campo: es un solo campo de la fila.
    expect(escrituras[0].cuerpo).toEqual({ positions: ['DEL', 'MCOI', 'MC'], height_cm: 185 });
  });

  test('si otro ya lo había ofrecido, avisa y la pantalla se pone al día sola', async ({ page }) => {
    // La base ya tiene el ofrecimiento (lo hizo otra persona) y el de aquí da duplicado.
    const duplicado = { code: '23505', message: 'duplicate key value violates unique constraint', details: null, hint: null };
    const escrituras = await abrirComoResponsable(page, {
      respuestas: { 'POST market_offers': { estado: 409, json: duplicado, aplicar: true } },
    });
    const panel = await abrirClub(page, 'Club Uno');
    const necesidad = panel.locator('[data-need]').first();
    await necesidad.getByRole('button', { name: 'Ofrecer a Jugador Prueba' }).click();

    await expect(page.getByText('Ya estaba apuntado.')).toBeVisible();
    expect(escrituras).toHaveLength(1);
    // Sin esperar a otra recarga: ya sale en «Ya ofrecidos» y no en «Encajan».
    await expect(necesidad.locator('[data-offer="ph"]')).toContainText('Jugador Prueba');
    await expect(necesidad.locator('[data-suggestion="ph"]')).toHaveCount(0);
  });

  test('si la base no devuelve fila, avisa sin culpar al permiso', async ({ page }) => {
    const escrituras = await abrirComoResponsable(page, { respuestas: { 'PATCH market_clubs': { json: [] } } });
    const panel = await abrirClub(page, 'Club Uno');
    await panel.getByRole('button', { name: 'Editar club' }).click();
    await page.getByLabel('Nombre').fill('Club Uno Cambiado');
    const lecturas = contarLecturas(page);
    await page.getByRole('button', { name: 'Guardar cambios' }).click();

    // Cero filas es también lo que da una fila que otro acaba de borrar, y quien lo ve sí
    // puede tener el permiso.
    await expect(
      page.getByText('No se ha podido guardar. Puede que alguien lo haya cambiado: recarga y prueba.')
    ).toBeVisible();
    expect(escrituras).toHaveLength(1);
    // Y el Mercado se recarga: si otro lo borró, la pantalla se corrige sola.
    await expect.poll(() => lecturas.length).toBeGreaterThan(0);
    expect(escrituras[0]).toMatchObject({ tabla: 'market_clubs', metodo: 'PATCH' });
    expect(escrituras[0].cuerpo).toEqual({ name: 'Club Uno Cambiado' });
    // El formulario sigue abierto con lo escrito: no se pierde.
    await expect(page.getByLabel('Nombre')).toHaveValue('Club Uno Cambiado');
  });

  test('dar de alta un club envía lo escrito, con lo vacío a nulo, y abre su panel', async ({ page }) => {
    const escrituras = await abrirComoResponsable(page);
    await page.getByRole('button', { name: 'Nuevo club' }).click();
    const formulario = page.getByRole('dialog', { name: 'Nuevo club' });
    await formulario.getByRole('button', { name: 'Guardar', exact: true }).click();
    await expect(formulario).toContainText('Pon el nombre del club.');
    expect(escrituras).toHaveLength(0);

    // Los países que ya hay se sugieren al escribir.
    await expect(formulario.locator('#club-countries option')).toHaveCount(2);
    await formulario.getByLabel('Nombre').fill('  Club Nuevo ');
    // Escrito a la ligera: se guarda como el que ya existe, para no partir su pestaña.
    await formulario.getByLabel('País').fill('pais dos ');
    await formulario.getByRole('button', { name: 'Guardar', exact: true }).click();

    await expect(page.getByRole('dialog', { name: 'Club Nuevo' })).toContainText('Sin datos aún');
    expect(escrituras[0]).toMatchObject({ tabla: 'market_clubs', metodo: 'POST' });
    expect(escrituras[0].cuerpo).toEqual({ name: 'Club Nuevo', team: null, country: 'País Dos', category: null, notes: null });

    // Detrás de la hoja queda su país, que no era el que se miraba: al cerrar, se le ve.
    await page.keyboard.press('Escape');
    const paises = page.getByRole('tablist', { name: 'País' });
    await expect(paises.getByRole('tab', { name: 'País Dos 2' })).toHaveAttribute('aria-selected', 'true');
    await expect(page.locator('[data-market-club]').filter({ hasText: 'Club Nuevo' })).toHaveCount(1);
  });

  test('mientras se guarda, cerrar no hace nada y no pregunta', async ({ page }) => {
    const escrituras = await abrirComoResponsable(page);
    // La base tarda en contestar, como con mala cobertura.
    let soltar = () => {};
    const contesta = new Promise<void>((r) => (soltar = r));
    await page.route('**/rest/v1/market_clubs*', async (ruta) => {
      if (ruta.request().method() === 'POST') await contesta;
      return ruta.fallback();
    });
    await page.getByRole('button', { name: 'Nuevo club' }).click();
    const formulario = page.getByRole('dialog', { name: 'Nuevo club' });
    await formulario.getByLabel('Nombre').fill('Club Lento');
    const enviada = page.waitForRequest((r) => r.url().includes('/rest/v1/market_clubs') && r.method() === 'POST');
    await formulario.getByRole('button', { name: 'Guardar', exact: true }).click();
    await enviada;

    await page.keyboard.press('Escape');
    await expect(page.getByRole('alertdialog', { name: '¿Descartar lo escrito?' })).toHaveCount(0);
    await expect(formulario).toBeVisible();

    soltar();
    await expect(page.getByRole('dialog', { name: 'Club Lento' })).toContainText('Sin datos aún');
    expect(escrituras).toHaveLength(1);
  });

  test('borrar un club pide confirmación y avisa de lo que se lleva', async ({ page }) => {
    const escrituras = await abrirComoResponsable(page);
    const panel = await abrirClub(page, 'Club Uno');
    await panel.getByRole('button', { name: 'Borrar club' }).click();

    const confirmar = page.getByRole('alertdialog', { name: '¿Borrar Club Uno?' });
    await expect(confirmar).toContainText('Se borran también sus necesidades y a quién se ofreció. No se puede deshacer.');
    expect(escrituras).toHaveLength(0);
    await confirmar.getByRole('button', { name: 'Borrar' }).click();

    await expect(page.locator('[data-market-club]').filter({ hasText: 'Club Uno' })).toHaveCount(0);
    expect(escrituras[0]).toMatchObject({ tabla: 'market_clubs', metodo: 'DELETE' });
    expect(escrituras[0].url).toContain('id=eq.club_1');
  });

  test('borrar una necesidad pide confirmación y avisa de lo que se lleva', async ({ page }) => {
    const escrituras = await abrirComoResponsable(page);
    const panel = await abrirClub(page, 'Club Uno');
    await panel.getByRole('button', { name: 'Borrar la necesidad de Mediocentro' }).click();

    const confirmar = page.getByRole('alertdialog', { name: '¿Borrar esta necesidad?' });
    await expect(confirmar).toContainText('Se borra también a quién se ofreció para ella. No se puede deshacer.');
    expect(escrituras).toHaveLength(0);
    await confirmar.getByRole('button', { name: 'Borrar' }).click();

    // Club Uno tiene una nota: sin necesidades, queda ella y no «Sin datos aún».
    const uno = page.getByRole('dialog', { name: 'Club Uno' });
    await expect(uno.locator('[data-need]')).toHaveCount(0);
    await expect(uno).toContainText('Anotación inventada.');
    await expect(uno).not.toContainText('Sin datos aún');
    expect(escrituras[0]).toMatchObject({ tabla: 'market_needs', metodo: 'DELETE' });
    expect(escrituras[0].url).toContain('id=eq.need_1');
  });

  test('borrar un jugador de fuera pide confirmación y lo quita de la lista', async ({ page }) => {
    const escrituras = await abrirComoResponsable(page);
    await irAJugadores(page);
    await page.locator('[data-market-player]').filter({ hasText: 'Jugador De Fuera' }).click();
    await page.getByRole('dialog', { name: 'Jugador De Fuera' }).getByRole('button', { name: 'Borrar jugador' }).click();

    const confirmar = page.getByRole('alertdialog', { name: '¿Borrar a Jugador De Fuera?' });
    await expect(confirmar).toContainText('Se borra también a qué clubes se ofreció. No se puede deshacer.');
    expect(escrituras).toHaveLength(0);
    await confirmar.getByRole('button', { name: 'Borrar' }).click();

    await expect(page.locator('[data-market-player]')).toHaveCount(0);
    expect(escrituras[0]).toMatchObject({ tabla: 'market_players', metodo: 'DELETE' });
    expect(escrituras[0].url).toContain('id=eq.mp_1');
  });

  test('un jugador de fuera se da de alta desde su vista, con año y altura validados', async ({ page }) => {
    const escrituras = await abrirComoResponsable(page);
    await irAJugadores(page);
    const formulario = await abrirAnadir(page, 'De fuera');
    await formulario.getByLabel('Nombre').fill('Fuera Nuevo');
    await formulario.getByRole('checkbox', { name: 'Delantero' }).check();
    await formulario.getByLabel('Año').fill('89');
    await formulario.getByLabel('Altura (cm)').fill('300');
    await formulario.getByRole('button', { name: 'Guardar', exact: true }).click();
    await expect(formulario).toContainText('El año va con cuatro cifras.');
    await expect(formulario).toContainText('La altura va en centímetros, entre 140 y 220.');
    expect(escrituras).toHaveLength(0);

    await formulario.getByLabel('Año').fill('2004');
    await formulario.getByLabel('Altura (cm)').fill('181');
    await formulario.getByRole('button', { name: 'Guardar', exact: true }).click();

    await expect(page.getByRole('dialog', { name: 'Fuera Nuevo' })).toContainText('Quién lo lleva');
    expect(escrituras[0]).toMatchObject({ tabla: 'market_players', metodo: 'POST' });
    expect(escrituras[0].cuerpo).toEqual({
      name: 'Fuera Nuevo',
      positions: ['DEL'],
      current_club: null,
      birth_year: 2004,
      foot: null,
      height_cm: 181,
      agent: null,
      notes: null,
    });
  });
  test('añadir uno de PH pone en el mercado a uno de la cartera, con su nota, y abre su panel', async ({ page }) => {
    const escrituras = await abrirComoResponsable(page);
    await irAJugadores(page);
    const formulario = await abrirAnadir(page);

    await formulario.getByRole('button', { name: 'Poner en el mercado' }).click();
    await expect(formulario).toContainText('Elige un jugador de la cartera.');
    expect(escrituras).toHaveLength(0);

    // Busca sin tildes ni mayúsculas, y solo entre los que aún no están en el mercado.
    await formulario.getByLabel('Buscar en la cartera').fill('JUGADÓR');
    await expect(formulario.locator('[data-ph-candidate]')).toHaveCount(1);
    await formulario.locator('[data-ph-candidate]').filter({ hasText: 'Jugador Sin Mercado' }).click();
    await formulario.getByLabel('Nota', { exact: true }).fill('  Busca cesión ');
    await formulario.getByRole('button', { name: 'Poner en el mercado' }).click();

    const panel = page.getByRole('dialog', { name: 'Jugador Sin Mercado' });
    await expect(panel).toContainText('De PH · en el mercado');
    await expect(panel).toContainText('Busca cesión');
    expect(escrituras).toHaveLength(1);
    expect(escrituras[0]).toMatchObject({ tabla: 'market_ph_players', metodo: 'POST' });
    expect(escrituras[0].cuerpo).toEqual({ portfolio_player_id: 'ph_3', notes: 'Busca cesión' });

    await page.keyboard.press('Escape');
    await expect(page.locator('[data-ph-market-player]').filter({ hasText: 'Jugador Sin Mercado' })).toHaveCount(1);
    // Y ya se sugiere a quien busca su posición.
    await page.getByRole('tab', { name: 'Clubes', exact: true }).click();
    const club = await abrirClub(page, 'Club Uno');
    await expect(club.locator('[data-suggestion="ph"]').filter({ hasText: 'Jugador Sin Mercado' })).toContainText('Busca cesión');
  });

  test('si otro lo puso en el mercado antes, añadirlo lo dice y abre su panel', async ({ page }) => {
    // La base ya lo tiene (lo puso otra persona) y el alta de aquí da duplicado.
    const duplicado = { code: '23505', message: 'duplicate key value violates unique constraint', details: null, hint: null };
    const escrituras = await abrirComoResponsable(page, {
      respuestas: { 'POST market_ph_players': { estado: 409, json: duplicado, aplicar: true } },
    });
    await irAJugadores(page);
    const formulario = await abrirAnadir(page);
    await formulario.getByLabel('Buscar en la cartera').fill('sin mercado');
    await formulario.locator('[data-ph-candidate]').click();
    await formulario.getByRole('button', { name: 'Poner en el mercado' }).click();

    await expect(page.getByText('Ya estaba apuntado.')).toBeVisible();
    // Ni el botón para repetir lo que fallaría otra vez: su panel, que ya está.
    await expect(page.getByRole('dialog', { name: 'Jugador Sin Mercado' })).toContainText('De PH · en el mercado');
    await expect(page.getByRole('button', { name: 'Poner en el mercado' })).toHaveCount(0);
    expect(escrituras).toHaveLength(1);
  });

  test('al añadir uno de PH el foco no se pierde al elegir ni al cambiar, e Intro al buscar no envía', async ({ page }) => {
    const escrituras = await abrirComoResponsable(page);
    await irAJugadores(page);
    const formulario = await abrirAnadir(page);
    const buscar = formulario.getByLabel('Buscar en la cartera');

    await buscar.fill('sin mercado');
    await buscar.press('Enter');
    await expect(formulario.locator('[data-ph-candidate]')).toHaveCount(1);
    await expect(formulario).not.toContainText('Elige un jugador de la cartera.');

    // El botón pulsado desaparece: el foco pasa a lo que ocupa su sitio.
    await formulario.locator('[data-ph-candidate]').click();
    await expect(formulario.getByRole('button', { name: 'Cambiar' })).toBeFocused();
    await formulario.getByRole('button', { name: 'Cambiar' }).click();
    await expect(formulario.getByLabel('Buscar en la cartera')).toBeFocused();
    expect(escrituras).toHaveLength(0);
  });

  test('guardar la nota sin cambios vuelve a su panel sin escribir ni recargar', async ({ page }) => {
    const escrituras = await abrirComoResponsable(page);
    const panel = await abrirDePh(page, 'Jugador Prueba');
    await panel.getByRole('button', { name: 'Editar nota' }).click();
    await expect(page.locator('[data-ph-note-form]')).toBeVisible();
    const lecturas = contarLecturas(page);
    await page.getByRole('button', { name: 'Guardar cambios' }).click();

    // Antes recargaba primero, y en esa espera Esc cerraba la hoja y luego se reabría.
    await expect(page.locator('[data-ph-note-form]')).toHaveCount(0);
    await expect(panel.locator('dl')).toContainText('Acaba contrato en junio');
    expect(lecturas).toHaveLength(0);
    expect(escrituras).toHaveLength(0);
  });

  test('«Editar nota» manda solo la nota, recortada, y vacía la deja en nulo', async ({ page }) => {
    const escrituras = await abrirComoResponsable(page);
    const panel = await abrirDePh(page, 'Jugador Prueba');

    await panel.getByRole('button', { name: 'Editar nota' }).click();
    await page.getByRole('dialog').getByLabel('Nota').fill('  Libre en verano ');
    await page.getByRole('button', { name: 'Guardar cambios' }).click();
    // De vuelta en su panel (el formulario lleva el mismo título), ya con la nota nueva.
    await expect(page.locator('[data-ph-note-form]')).toHaveCount(0);
    await expect(panel.locator('dl')).toContainText('Libre en verano');
    expect(escrituras[0]).toMatchObject({ tabla: 'market_ph_players', metodo: 'PATCH' });
    expect(escrituras[0].url).toContain('id=eq.mph_1');
    expect(escrituras[0].cuerpo).toEqual({ notes: 'Libre en verano' });

    await panel.getByRole('button', { name: 'Editar nota' }).click();
    await page.getByRole('dialog').getByLabel('Nota').fill('   ');
    await page.getByRole('button', { name: 'Guardar cambios' }).click();
    await expect(page.locator('[data-ph-note-form]')).toHaveCount(0);
    await expect(panel.locator('dl')).toContainText('Sin nota');
    expect(escrituras[1].cuerpo).toEqual({ notes: null });
  });

  test('«Quitar del mercado» pide confirmación; deja de encajar, pero lo ofrecido se queda', async ({ page }) => {
    // Club Tres busca otro delantero: ahí encaja Jugador Prueba Dos hasta que se le quita.
    const otra = { id: 'need_3', club_id: 'club_3', positions: ['DEL'], notes: null, conditions: null, status: 'open', sort_order: 2 };
    const escrituras = await abrirComoResponsable(page, { datos: { market_needs: [...NECESIDADES, otra] } });
    // Antes de quitarlo, encaja en Club Tres: si no, que luego no salga no probaría nada.
    await page.getByRole('tablist', { name: 'País' }).getByRole('tab', { name: 'País Dos 1' }).click();
    const antes = await abrirClub(page, 'Club Tres');
    await expect(antes.locator('[data-suggestion="ph"]').filter({ hasText: 'Jugador Prueba Dos' })).toHaveCount(1);
    await page.keyboard.press('Escape');
    await expect(antes).toHaveCount(0);

    const panel = await abrirDePh(page, 'Jugador Prueba Dos');
    await panel.getByRole('button', { name: 'Quitar del mercado' }).click();

    const confirmar = page.getByRole('alertdialog', { name: '¿Quitar a Jugador Prueba Dos del mercado?' });
    await expect(confirmar).toContainText('Se borra su nota, pero sigue en la cartera.');
    expect(escrituras).toHaveLength(0);
    await confirmar.getByRole('button', { name: 'Quitar', exact: true }).click();

    // Vuelve a la lista, ya sin él.
    await expect(page.getByRole('dialog', { name: 'Jugador Prueba Dos' })).toHaveCount(0);
    await expect(page.locator('[data-ph-market-player]').filter({ hasText: 'Jugador Prueba Dos' })).toHaveCount(0);
    expect(escrituras[0]).toMatchObject({ tabla: 'market_ph_players', metodo: 'DELETE' });
    expect(escrituras[0].url).toContain('id=eq.mph_2');

    await page.getByRole('tab', { name: 'Clubes', exact: true }).click();
    await page.getByRole('tablist', { name: 'País' }).getByRole('tab', { name: 'País Dos 1' }).click();
    const club = await abrirClub(page, 'Club Tres');
    await expect(club.locator('[data-suggestion="ph"]')).toHaveCount(0);
    await expect(club).toContainText('Ningún jugador de PH en el mercado encaja.');
    await expect(club.locator('[data-offer="ph"]')).toContainText('Jugador Prueba Dos');
  });

  test('añadir jugador guarda lo escrito al cambiar entre PH y fuera, y pregunta antes de cerrar', async ({ page }) => {
    const escrituras = await abrirComoResponsable(page);
    await irAJugadores(page);
    const formulario = await abrirAnadir(page, 'De fuera');
    await formulario.getByLabel('Nombre', { exact: true }).fill('Fuera A Medias');

    // Mirar el otro lado no borra lo escrito, y solo se ve un formulario a la vez.
    await formulario.getByRole('tab', { name: 'De PH' }).click();
    await expect(formulario.getByLabel('Nombre', { exact: true })).toBeHidden();
    await expect(formulario.getByLabel('Buscar en la cartera')).toBeVisible();

    // Lo escrito en el lado que no se ve también cuenta: cerrar pregunta.
    await page.keyboard.press('Escape');
    const aviso = page.getByRole('alertdialog', { name: '¿Descartar lo escrito?' });
    await expect(aviso).toBeVisible();
    await aviso.getByRole('button', { name: 'Seguir editando' }).click();

    await formulario.getByRole('tab', { name: 'De fuera' }).click();
    await expect(formulario.getByLabel('Nombre', { exact: true })).toHaveValue('Fuera A Medias');
    expect(escrituras).toHaveLength(0);
  });

  test('en el móvil, el botón de añadir ocupa su fila y no se sale de ancho', async ({ page, isMobile }) => {
    test.skip(!isMobile, 'Es el ancho del iPhone el que aprieta.');
    await page.setViewportSize({ width: 375, height: 812 });
    await abrirComoResponsable(page);
    const cabe = async (nombre: string) => {
      const boton = page.getByRole('button', { name: nombre, exact: true });
      await expect(boton).toBeVisible();
      const caja = await boton.boundingBox();
      expect(caja && caja.x >= 0 && caja.x + caja.width <= 375).toBe(true);
      // Se toca con el dedo: 44 px de alto como mínimo. Redondeado: a veces mide 43,99999.
      expect(Math.round(caja?.height ?? 0)).toBeGreaterThanOrEqual(44);
      expect(await sobraDeAncho(page)).toBeLessThanOrEqual(0);
    };
    await cabe('Nuevo club');
    await irAJugadores(page);
    await cabe('Añadir jugador');
    await abrirAnadir(page, 'De fuera');
    expect(await sobraDeAncho(page)).toBeLessThanOrEqual(0);
  });
});
