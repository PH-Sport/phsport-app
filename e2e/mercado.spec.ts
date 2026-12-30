import { deriveAccess, toProfile } from '../lib/utils/access';
import type { Locator } from '@playwright/test';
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

// Los códigos son los de verdad (051): con ellos se sabe cuál es el nivel de cada club.
const CATEGORIAS = [
  { id: 'elite', name: 'Élite', short_name: '1ª · 2ªA · Intl', coach: null },
  { id: 'rfef', name: 'RFEF', short_name: 'RFEF', coach: null },
  { id: 'cantera', name: 'Cantera', short_name: 'Cantera', coach: null },
];
const jugadorPh = (fila: Fila) => ({
  birth_year: 2005,
  owner_club: 'Club Seis',
  situation: null,
  loaned_to: null,
  photo_url: null,
  division: null,
  deactivated_at: null,
  category_id: 'elite',
  ...fila,
});
// Los clubes inventados no son de RFEF ni de cantera, así que su nivel es «1ª y 2ª»: de
// los dos mediocentros, solo Jugador Prueba es del nivel de Club Uno.
const DE_PH = [
  jugadorPh({ id: 'ph_1', name: 'Jugador Prueba', position: 'MC' }),
  jugadorPh({ id: 'ph_2', name: 'Jugador Prueba Dos', position: 'DEL' }),
  jugadorPh({ id: 'ph_3', name: 'Otro De Rfef', position: 'MC', category_id: 'rfef' }),
];

/** Abre «Filtros», marca o desmarca lo que se le diga y lo cierra. Se pulsa la fila, que tapa la casilla. */
async function filtrar(page: Page, ...opciones: string[]) {
  await page.getByRole('button', { name: /^Filtros/ }).click();
  const panel = page.getByRole('dialog', { name: 'Filtros' });
  for (const nombre of opciones) await panel.getByText(nombre, { exact: true }).click();
  await page.keyboard.press('Escape');
  await expect(panel).toBeHidden();
}

const TABLAS = ['market_clubs', 'market_needs', 'market_players', 'market_offers'] as const;
type Tabla = (typeof TABLAS)[number];

interface Escritura {
  tabla: Tabla;
  metodo: string;
  url: string;
  /** Una fila, o varias si se guardan de una vez. */
  cuerpo: Fila | Fila[] | null;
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
  /** Lo que cambia otra persona justo antes de que llegue esa escritura, por «MÉTODO tabla». */
  entretanto?: Partial<Record<string, (filas: Record<Tabla, Fila[]>) => void>>;
}

/**
 * Sirve el Mercado inventado y hace de base: lo que se da de alta, se cambia o se
 * borra queda en estas listas, así que la recarga de después de guardar lo enseña.
 * Devuelve las escrituras, en orden, para mirar qué envió la app.
 */
async function servirMercado(page: Page, { datos = {}, respuestas = {}, entretanto = {} }: Opciones = {}) {
  const filas: Record<Tabla, Fila[]> = {
    market_clubs: structuredClone(datos.market_clubs ?? CLUBES),
    market_needs: structuredClone(datos.market_needs ?? NECESIDADES),
    market_players: structuredClone(datos.market_players ?? DE_FUERA),
    market_offers: structuredClone(datos.market_offers ?? OFRECIDOS),
  };
  const escrituras: Escritura[] = [];
  for (const tabla of TABLAS) {
    await page.route(`**/rest/v1/${tabla}*`, (ruta) => {
      const req = ruta.request();
      const metodo = req.method();
      if (metodo === 'GET' || metodo === 'HEAD') return ruta.fulfill({ json: filas[tabla] });
      const cuerpo = (req.postDataJSON() as Fila | Fila[] | null) ?? null;
      escrituras.push({ tabla, metodo, url: req.url(), cuerpo });
      entretanto[`${metodo} ${tabla}`]?.(filas);
      const fija = respuestas[`${metodo} ${tabla}`];
      if (fija && !fija.aplicar) return ruta.fulfill({ status: fija.estado ?? 200, json: fija.json });
      let contestar: { status: number; json: unknown };
      if (metodo === 'POST') {
        const nuevas = [cuerpo ?? {}].flat().map((f, i) => ({ ...f, id: `${tabla}_nueva_${escrituras.length}_${i}` }));
        filas[tabla].push(...nuevas);
        contestar = { status: 201, json: nuevas.map(({ id }) => ({ id })) };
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
 * Da o quita `editar_mercado` en el perfil que lee el navegador, en el rol que cuenta: el
 * de prueba si lo hay, y si no, los suyos. Así las pruebas no dependen del rol que tenga
 * puesto la cuenta de e2e en la página Debug. Sin rol de prueba, la marca de desarrollador
 * lo da todo: para quitarlo se finge uno. La cuenta y la base no se tocan: es solo la
 * respuesta.
 */
async function conPermisoDeEditar(page: Page, puede: boolean) {
  await page.route('**/rest/v1/profiles*', async (ruta) => {
    if (ruta.request().method() !== 'GET') return ruta.fallback();
    const respuesta = await ruta.fetch();
    const cuerpo = await respuesta.json();
    const perfiles: Fila[] = Array.isArray(cuerpo) ? cuerpo : [cuerpo];
    for (const perfil of perfiles) {
      if (!puede && perfil.is_dev && !perfil.dev_role) {
        perfil.dev_role = {
          id: 'rol_inventado',
          name: 'Agente',
          department: 'agentes',
          role_permissions: [{ permission: 'ver_mercado' }],
        };
      }
      const devRole = perfil.dev_role as Fila | null | undefined;
      const roles = devRole ? [devRole] : ((perfil.profile_roles as { role: Fila | null }[] | undefined) ?? []).map((r) => r.role);
      for (const rol of roles) {
        if (!rol) continue;
        const otros = ((rol.role_permissions as Fila[] | null) ?? []).filter((r) => r.permission !== 'editar_mercado');
        rol.role_permissions = puede ? [...otros, { permission: 'editar_mercado' }] : otros;
      }
    }
    return ruta.fulfill({ response: respuesta, json: cuerpo });
  });
}

/** Abre el Mercado inventado como Responsable y espera a que se note. */
async function abrirComoResponsable(page: Page, opciones: Opciones = {}) {
  await conPermisoDeEditar(page, true);
  const escrituras = await conMercadoInventado(page, '/mercado', opciones);
  await expect(page.locator('[data-market-club]').first()).toBeVisible();
  await releerPerfil(page);
  await expect(page.getByRole('button', { name: estrecho(page) ? 'Añadir' : 'Nuevo club', exact: true })).toBeVisible();
  return escrituras;
}

const abrirClub = async (page: Page, nombre: string) => {
  await page.locator('[data-market-club]').filter({ hasText: nombre }).click();
  return page.getByRole('dialog', { name: nombre });
};

/** Por debajo de 768 px los mandos van de otra forma: el país es un menú, buscar una lupa y añadir, el «+». */
const estrecho = (page: Page) => (page.viewportSize()?.width ?? 1280) < 768;

/** El menú del móvil. Mientras se abre o se cierra, Mochi deja una copia inerte del botón. */
const menuDeCuenta = (page: Page) => page.locator('[data-count-menu]:not([inert])');

/** Cambia de país o de nivel: con las pestañas o, en el móvil, con el menú. */
async function elegir(page: Page, cual: 'País' | 'Nivel', nombre: string) {
  if (estrecho(page)) {
    await menuDeCuenta(page).click();
    await page.getByRole('menuitem', { name: new RegExp(`^${nombre} · \\d+$`) }).click();
  } else {
    await page.getByRole('tablist', { name: cual }).getByRole('tab', { name: new RegExp(`^${nombre} \\d+$`) }).click();
  }
}

/** Comprueba cuál está elegido, y cuántos dice que hay. */
async function vaElegido(page: Page, cual: 'País' | 'Nivel', nombre: string, cuantos: number) {
  if (estrecho(page)) {
    await expect(menuDeCuenta(page)).toHaveAttribute('aria-label', `${cual}: ${nombre}, ${cuantos}`);
  } else {
    const pestana = page.getByRole('tablist', { name: cual }).getByRole('tab', { name: `${nombre} ${cuantos}` });
    await expect(pestana).toHaveAttribute('aria-selected', 'true');
  }
}

/** El buscador, abriéndolo antes si es la lupa. */
async function buscador(page: Page, nombre: 'Buscar club' | 'Buscar jugador') {
  const campo = page.getByRole('searchbox', { name: nombre });
  if (estrecho(page) && !(await campo.isVisible())) await page.getByRole('button', { name: 'Buscar', exact: true }).click();
  return campo;
}

/** El alta: su botón en el ordenador, el «+» de la barra de abajo en el móvil. */
async function anadir(page: Page, que: 'club' | 'jugador') {
  if (estrecho(page)) {
    await page.getByRole('button', { name: 'Añadir', exact: true }).click();
    await page.getByRole('menuitem', { name: que === 'club' ? 'Club' : 'Jugador de fuera', exact: true }).click();
  } else {
    await page.getByRole('button', { name: que === 'club' ? 'Nuevo club' : 'Añadir jugador', exact: true }).click();
  }
  return page.getByRole('dialog', { name: que === 'club' ? 'Nuevo club' : 'Añadir jugador' });
}

const irAJugadores = (page: Page) => page.getByRole('tab', { name: 'Jugadores', exact: true }).click();

/** Las pestañas de Jugadores: un grupo a la vez. */
const irAGrupo = (page: Page, nombre: string) => elegir(page, 'Nivel', nombre);

/** El alta de jugador, que es solo para los que no son de PH. */
const botonAnadir = (page: Page) =>
  page.getByRole('button', { name: estrecho(page) ? 'Añadir' : 'Añadir jugador', exact: true });
const abrirAnadir = (page: Page) => anadir(page, 'jugador');

/** Abre el panel de un jugador de PH de 1ª y 2ª desde la vista Jugadores. */
const abrirDePh = async (page: Page, nombre: string) => {
  await irAJugadores(page);
  // Por el nombre entero: «Jugador Prueba» va dentro de «Jugador Prueba Dos».
  await page.locator('[data-person="ph"]').filter({ has: page.getByText(nombre, { exact: true }) }).click();
  return page.getByRole('dialog', { name: nombre, exact: true });
};

/** Abre el panel de un jugador de fuera desde la vista Jugadores. */
const abrirDeFuera = async (page: Page, nombre: string) => {
  await irAJugadores(page);
  await irAGrupo(page, 'De fuera');
  await page.locator('[data-person="market"]').filter({ hasText: nombre }).click();
  return page.getByRole('dialog', { name: nombre });
};

/** De la ficha de un club a elegir a quién se ofrece para una de sus necesidades. */
const abrirOfrecer = async (page: Page, ficha: Locator, necesidad: string) => {
  await ficha.getByRole('button', { name: new RegExp(`^Ofrecer .*la necesidad de ${necesidad}$`) }).click();
  const hoja = page.getByRole('dialog', { name: necesidad });
  // Lo que había sigue pintado un momento mientras se desvanece.
  await expect(hoja.locator('[data-leaving]')).toHaveCount(0);
  await expect(hoja.locator('[data-offer-picker]')).toBeVisible();
  return hoja;
};

/**
 * Los que se ven al elegir: los de un grupo plegado están en la página, pero escondidos. No
 * vale `:visible`: en Safari da por visible lo que Mochi pliega (`hidden="until-found"`).
 */
const candidatos = (hoja: Locator) => hoja.locator('[data-candidate]:not([hidden] *)');

/** Marca a alguien. Se pulsa su nombre: la fila entera es suya y tapa la casilla. */
const marcar = (hoja: Locator, nombre: string) =>
  candidatos(hoja).filter({ has: hoja.page().getByText(nombre, { exact: true }) }).click();

/** Las opciones de una necesidad están en su botón de tres puntos. */
const opcionDeNecesidad = async (page: Page, ficha: Locator, necesidad: string, opcion: string) => {
  await ficha.getByRole('button', { name: `Opciones de la necesidad de ${necesidad}` }).click();
  await page.getByRole('menuitem', { name: opcion, exact: true }).click();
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
    await vaElegido(page, 'País', 'País Uno', 2);
    if (!estrecho(page)) {
      const paises = page.getByRole('tablist', { name: 'País' });
      await expect(paises.getByRole('tab')).toHaveCount(2);
      await expect(paises.getByRole('tab', { name: 'País Dos 1' })).toHaveAttribute('aria-selected', 'false');
    }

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

  test('la ficha de un club dice a quién se ofreció, y no lista a quién se le podría ofrecer', async ({ page }) => {
    await conMercadoInventado(page);
    const uno = await abrirClub(page, 'Club Uno');
    await expect(uno).toContainText('Nota inventada');
    // Con la cartera entera serían decenas de nombres: salen al pedirlos.
    await expect(uno).not.toContainText('Jugador Prueba');
    await expect(uno.locator('[data-offer], [data-candidate]')).toHaveCount(0);

    await page.goto('/mercado?club=club_3');
    const tres = page.getByRole('dialog', { name: 'Club Tres' });
    await expect(tres.locator('[data-offer="ph"]')).toHaveCount(1);
    await expect(tres.locator('[data-offer="ph"]')).toContainText('Jugador Prueba Dos');
  });

  test('tocar otra pestaña de país cambia la lista, y las flechas también', async ({ page }) => {
    await conMercadoInventado(page);
    await elegir(page, 'País', 'País Dos');
    await vaElegido(page, 'País', 'País Dos', 1);
    await expect(page.locator('[data-market-club]')).toHaveCount(1);
    await expect(page.locator('[data-market-club]')).toContainText('Club Tres');
    await expect(page.locator('[data-market-club]')).toContainText('1 ofrecido');

    if (estrecho(page)) await elegir(page, 'País', 'País Uno');
    else await page.keyboard.press('ArrowLeft');
    await vaElegido(page, 'País', 'País Uno', 2);
    await expect(page.locator('[data-market-club]')).toHaveCount(2);
  });

  test('una búsqueda encuentra un club de otro país, y al borrarla se vuelve a la pestaña elegida', async ({ page }) => {
    await conMercadoInventado(page);
    // Se parte de la pestaña que no es la de entrada: al borrar, tiene que volver a esta.
    await elegir(page, 'País', 'País Dos');
    await (await buscador(page, 'Buscar club')).fill('uno');

    await expect(page.getByText('Buscando en todos los países')).toBeVisible();
    // Club Dos sale por su país, País Uno, aunque la fila no lo enseñe.
    await expect(page.locator('[data-market-club]')).toHaveCount(2);
    await expect(page.locator('[data-country-group="País Uno"]')).toContainText('Club Uno');
    // Lo escrito sale coloreado, como en WhatsApp: en el nombre y en la categoría.
    await expect(page.locator('[data-market-club] mark')).toHaveText(['Uno', 'Uno']);

    await page.getByRole('button', { name: 'Limpiar búsqueda' }).click();
    await expect(page.locator('[data-market-club] mark')).toHaveCount(0);
    await expect(page.getByText('Buscando en todos los países')).toHaveCount(0);
    await vaElegido(page, 'País', 'País Dos', 1);
    await expect(page.locator('[data-market-club]')).toHaveCount(1);
    await expect(page.locator('[data-market-club]')).toContainText('Club Tres');
  });

  test('de un club se pasa a un jugador ya ofrecido y se vuelve', async ({ page }) => {
    await conMercadoInventado(page, '/mercado?club=club_3');
    await page.getByRole('dialog', { name: 'Club Tres' }).getByRole('button', { name: 'Jugador Prueba Dos', exact: true }).click();

    await expect(page.getByRole('dialog', { name: 'Jugador Prueba Dos' })).toContainText('Ofrecido a');
    await page.getByRole('button', { name: 'Volver a Club Tres' }).click();
    await expect(page.getByRole('dialog', { name: 'Club Tres' }).locator('[data-offer="ph"]')).toHaveCount(1);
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
    const buscar = await buscador(page, 'Buscar club');
    await buscar.fill('club');
    await expect(page.getByText('Buscando en País Uno')).toBeVisible();
    await expect(filas).toHaveCount(1);
    await buscar.fill('');

    // País Dos solo tiene una: no hay nada que elegir.
    await elegir(page, 'País', 'País Dos');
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
    const panel = await abrirDeFuera(page, 'Jugador De Fuera');
    await expect(page).toHaveURL(/vista=jugadores/);
    await expect(panel.locator('[data-seeking]')).toContainText('Clubes que buscan su posición');
    await expect(panel.locator('[data-seeking] [data-panel-club]')).toHaveCount(1);
    await expect(panel.locator('[data-seeking] [data-panel-club]')).toContainText('Club Uno');
    await expect(panel).toContainText('Zurdo');
  });

  test('Jugadores enseña la cartera entera por grupos, uno a la vez, y los de fuera en el suyo', async ({ page }) => {
    await conMercadoInventado(page);
    await irAJugadores(page);

    // Cantera no tiene a nadie: no sale.
    if (estrecho(page)) {
      await menuDeCuenta(page).click();
      await expect(page.getByRole('menuitem')).toHaveText([/^1ª y 2ª · 2$/, /^RFEF · 1$/, /^De fuera · 1$/]);
      await page.keyboard.press('Escape');
    } else {
      await expect(page.getByRole('tablist', { name: 'Nivel' }).getByRole('tab')).toHaveText([/^1ª y 2ª 2$/, /^RFEF 1$/, /^De fuera 1$/]);
    }
    await vaElegido(page, 'Nivel', '1ª y 2ª', 2);
    const filas = page.locator('[data-person]');
    await expect(filas).toHaveCount(2);
    // Por nombre, con su posición, su año y su club.
    await expect(filas.first()).toContainText('Jugador Prueba');
    await expect(filas.first()).toContainText('MC');
    await expect(filas.first()).toContainText('2005');
    await expect(filas.first()).toContainText('Club Seis');

    await irAGrupo(page, 'RFEF');
    await expect(filas).toHaveCount(1);
    await expect(filas).toContainText('Otro De Rfef');
    await irAGrupo(page, 'De fuera');
    await expect(filas).toHaveCount(1);
    await expect(filas).toContainText('Jugador De Fuera');
  });

  test('sin nadie de fuera, su pestaña sale igual y lo dice', async ({ page }) => {
    await conMercadoInventado(page, '/mercado?vista=jugadores', { datos: { market_players: [] } });
    await irAGrupo(page, 'De fuera');
    await expect(page.getByText('Todavía no hay jugadores de fuera.')).toBeVisible();
  });

  test('en Jugadores, buscar mira en todos los grupos y la posición filtra el que se ve', async ({ page }) => {
    await conMercadoInventado(page, '/mercado', {
      datos: { portfolio_players: [DE_PH[0], { ...DE_PH[1], owner_club: 'Club Siete' }, DE_PH[2]] },
    });
    await irAJugadores(page);
    const buscar = await buscador(page, 'Buscar jugador');
    const filas = page.locator('[data-person]');

    // Uno de cada grupo, con el nombre del suyo encima.
    await buscar.fill('de ');
    await expect(page.getByText('Buscando en todos los jugadores')).toBeVisible();
    await expect(page.locator('[data-players-group="rfef"]').getByRole('heading')).toHaveText('RFEF');
    await expect(page.locator('[data-players-group="rfef"]')).toContainText('Otro De Rfef');
    await expect(page.locator('[data-players-group="fuera"]')).toContainText('Jugador De Fuera');

    // El club que enseña la fila también se busca, y se colorea donde se ve.
    await buscar.fill('siete');
    await expect(filas).toHaveCount(1);
    await expect(filas).toContainText('Jugador Prueba Dos');
    await expect(filas.locator('mark:visible')).toHaveText(['Siete']);

    await buscar.fill('');
    await filtrar(page, 'Delantero');
    await expect(filas).toHaveCount(1);
    await expect(filas).toContainText('Jugador Prueba Dos');
    await irAGrupo(page, 'RFEF');
    await expect(filas).toHaveCount(0);
    await expect(page.getByText('Ningún jugador encaja con la búsqueda.')).toBeVisible();
  });

  test('en un jugador de fuera solo se colorea lo que la búsqueda mira', async ({ page }) => {
    const zurdo = { ...DE_FUERA[0], notes: 'Zurdo cerrado' };
    await conMercadoInventado(page, '/mercado?vista=jugadores', { datos: { market_players: [zurdo] } });
    const buscar = await buscador(page, 'Buscar jugador');

    // Sale por la anotación, que la fila no enseña: «Zurdo», el pie, no se colorea.
    await buscar.fill('zurdo');
    await expect(page.locator('[data-person]')).toHaveCount(1);
    await expect(page.locator('[data-person] mark')).toHaveCount(0);

    await buscar.fill('cinco');
    await expect(page.locator('[data-person] mark:visible')).toHaveText(['Cinco']);
  });

  test('el panel de un jugador de PH dice su posición, quién lo busca y a quién se ofreció', async ({ page }) => {
    // Otra necesidad de delantero, en Club Uno: lo busca, y Club Tres ya lo tiene ofrecido.
    const otra = { id: 'need_3', club_id: 'club_1', positions: ['DEL'], notes: null, conditions: null, status: 'open', sort_order: 2 };
    await conMercadoInventado(page, '/mercado', { datos: { market_needs: [...NECESIDADES, otra] } });
    const panel = await abrirDePh(page, 'Jugador Prueba Dos');

    await expect(panel).toContainText('De PH');
    await expect(panel).toContainText('Delantero');
    await expect(panel.locator('[data-seeking] [data-panel-club]')).toHaveCount(1);
    await expect(panel.locator('[data-seeking] [data-panel-club]')).toContainText('Club Uno');
    await expect(panel.locator('[data-offered-to] [data-panel-club]')).toHaveCount(1);
    await expect(panel.locator('[data-offered-to] [data-panel-club]')).toContainText('Club Tres');
    await expect(panel.getByRole('link', { name: 'Ver su ficha en el campograma' })).toHaveAttribute(
      'href',
      '/campograma/j/ph_2'
    );

    await panel.locator('[data-offered-to] [data-panel-club]').click();
    await expect(page.getByRole('dialog', { name: 'Club Tres' }).locator('[data-offer="ph"]')).toHaveCount(1);
    await page.getByRole('button', { name: 'Volver a Jugador Prueba Dos' }).click();
    await expect(page.getByRole('dialog', { name: 'Jugador Prueba Dos' })).toContainText('Ofrecido a');
  });

  test('con muchos clubes salen unos pocos, y «Ver los N que faltan» enseña el resto', async ({ page }) => {
    const clubes = Array.from({ length: 12 }, (_, i) =>
      club({ id: `c${i}`, name: `Club ${String(i + 1).padStart(2, '0')}`, country: 'País Uno', category: 'Liga Uno' })
    );
    await conMercadoInventado(page, '/mercado', {
      datos: {
        market_clubs: clubes,
        market_needs: clubes.map((_, i) => ({ ...NECESIDADES[0], id: `n${i}`, club_id: `c${i}` })),
        market_offers: [],
      },
    });
    const panel = await abrirDePh(page, 'Jugador Prueba');
    const filas = panel.locator('[data-seeking] [data-panel-club]');
    await expect(filas).toHaveCount(6);
    await panel.getByRole('button', { name: 'Ver los 6 que faltan' }).click();
    await expect(filas).toHaveCount(12);
    // El botón se va al pulsarlo: el foco pasa a la primera fila nueva, no al principio.
    await expect(filas.nth(6)).toBeFocused();
    await expect(filas.nth(6)).toContainText('Club 07');
  });

  test('un enlace a un club abre su panel, y uno roto lo dice', async ({ page }) => {
    await conMercadoInventado(page, '/mercado?club=club_3');
    await expect(page.getByRole('dialog', { name: 'Club Tres' })).toContainText('Jugador Prueba Dos');
    await expect(page).not.toHaveURL(/club=/);
    // Detrás de la hoja queda la pestaña del país del club, no la de entrada.
    await page.keyboard.press('Escape');
    await expect(page.getByRole('dialog', { name: 'Club Tres' })).toHaveCount(0);
    await vaElegido(page, 'País', 'País Dos', 1);
    await expect(page.locator('[data-market-club]')).toContainText('Club Tres');

    await page.goto('/mercado?club=no_existe');
    await expect(page.getByText('Ese enlace no lleva a ningún club del mercado.')).toBeVisible();
    await expect(page).not.toHaveURL(/club=/);
  });

  test('un enlace a un jugador de PH abre su panel, y uno roto lo dice', async ({ page }) => {
    await conMercadoInventado(page, '/mercado?ph=ph_3');
    await expect(page.getByRole('dialog', { name: 'Otro De Rfef' })).toContainText('Clubes que buscan su posición');
    await expect(page).not.toHaveURL(/ph=/);

    await page.goto('/mercado?ph=no_existe');
    await expect(page.getByText('Ese enlace no lleva a ningún jugador de PH.')).toBeVisible();
    await expect(page).not.toHaveURL(/ph=/);
  });

  test('en el móvil, ni las filas ni el menú de país se salen de ancho', async ({ page, isMobile }) => {
    test.skip(!isMobile, 'Es el ancho del iPhone el que aprieta.');
    await page.setViewportSize({ width: 375, height: 812 });
    // Países de sobra, con nombres largos.
    const masPaises = ['País Tres Largo', 'País Cuatro Largo', 'País Cinco Largo', 'País Seis Largo'].map((pais, i) =>
      club({ id: `club_x${i}`, name: `Club Extra ${i}`, country: pais, category: 'Liga Extra' })
    );
    // Y un club larguísimo, para ver que la fila del jugador lo corta en vez de ensancharse.
    const clubLargo = { ...DE_PH[0], owner_club: 'Club De Nombre Interminable '.repeat(4) };
    await conMercadoInventado(page, '/mercado', {
      datos: { market_clubs: [...CLUBES, ...masPaises], portfolio_players: [clubLargo, DE_PH[1]] },
    });
    await expect(page.locator('[data-market-club]')).toHaveCount(2);

    await menuDeCuenta(page).click();
    await expect(page.getByRole('menuitem')).toHaveCount(6);
    expect(await sobraDeAncho(page)).toBeLessThanOrEqual(0);
    await page.keyboard.press('Escape');

    await irAJugadores(page);
    await expect(page.locator('[data-person]')).toHaveCount(2);
    expect(await sobraDeAncho(page)).toBeLessThanOrEqual(0);

    // Un enlace a un club deja puesto su país.
    await page.goto('/mercado?club=club_x3');
    await expect(page.getByRole('dialog', { name: 'Club Extra 3' })).toBeVisible();
    await page.keyboard.press('Escape');
    await vaElegido(page, 'País', 'País Seis Largo', 1);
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
      await irAGrupo(page, 'De fuera');
      const club = page.locator('[data-person] span:visible').filter({ hasText: 'Club Cinco' }).last();
      await expect(club).toBeVisible();
      const { cabe, ancho } = await club.evaluate((el) => ({
        cabe: el.scrollWidth <= el.clientWidth,
        ancho: el.clientWidth,
      }));
      expect(ancho).toBeGreaterThan(60);
      expect(cabe).toBe(true);
    });
  }

  // Mario, 2026-12-30: el título se quedaba en «Mer…» y la lista saltaba 11 px con la barra.
  // 800 y no 768: Safari descuenta la barra del ancho, y a 768 ya sale la versión de móvil.
  for (const width of [800, 845, 1440]) {
    test(`con ${width} px, el título cabe y la lista no se mueve al pasar de Clubes a Jugadores`, async ({
      page,
      isMobile,
    }) => {
      test.skip(isMobile, 'En el móvil no hay barra lateral que quite ancho.');
      await page.setViewportSize({ width, height: 1024 });
      await conPermisoDeEditar(page, true);
      await conMercadoInventado(page);
      const titulo = page.getByRole('heading', { level: 1, name: 'Mercado' }).locator('span');
      const cabe = () => titulo.evaluate((el) => el.scrollWidth <= el.clientWidth);
      const buscador = page.getByRole('searchbox').or(page.getByRole('textbox')).locator('visible=true').first();
      const alto = async () => (await buscador.boundingBox())?.y;

      await expect(page.getByRole('button', { name: 'Nuevo club', exact: true })).toBeVisible();
      expect(await cabe()).toBe(true);
      const antes = await alto();
      await irAJugadores(page);
      await expect(page.getByRole('button', { name: 'Añadir jugador', exact: true })).toBeVisible();
      await expect.poll(cabe).toBe(true);
      expect(await alto()).toBe(antes);
    });
  }

  // Mario, 2026-12-30: el selector saltaba 24 px de golpe y el botón crecía después.
  test('el selector y el botón de añadir se mueven a la vez, en los dos sentidos', async ({ page, isMobile }) => {
    test.skip(isMobile, 'En el móvil el botón de añadir es el «+» de abajo.');
    await page.setViewportSize({ width: 1440, height: 900 });
    await conPermisoDeEditar(page, true);
    await conMercadoInventado(page);
    const boton = page.getByRole('button', { name: /^(Nuevo club|Añadir jugador)$/ }).locator('visible=true');
    await expect(boton).toHaveText(/Nuevo club/);

    for (const [vista, rotulo] of [['Jugadores', /Añadir jugador/], ['Clubes', /Nuevo club/]] as const) {
      // Fotograma a fotograma: el hueco entre los dos no puede cambiar mientras el botón crece.
      const medida = boton.evaluate(async (el) => {
        const selector = [...document.querySelectorAll('[role=tablist]')].find((e) => e.checkVisibility())!;
        const huecos: number[] = [];
        const anchos: number[] = [];
        const inicio = performance.now();
        while (performance.now() - inicio < 1500) {
          await new Promise(requestAnimationFrame);
          const caja = el.getBoundingClientRect();
          huecos.push(caja.left - selector.getBoundingClientRect().right);
          anchos.push(caja.width);
        }
        return {
          hueco: Math.max(...huecos) - Math.min(...huecos),
          cambio: Math.max(...anchos) - Math.min(...anchos),
        };
      });
      await page.getByRole('tab', { name: vista, exact: true }).locator('visible=true').click();
      const { hueco, cambio } = await medida;
      await expect(boton).toHaveText(rotulo);
      expect(cambio).toBeGreaterThan(5);
      expect(hueco).toBeLessThan(1);
    }
  });

  test('si no carga, se puede reintentar', async ({ page }) => {
    await servirMercado(page);
    await page.unroute('**/rest/v1/market_clubs*');
    await page.route('**/rest/v1/market_clubs*', (ruta) => ruta.abort());
    await page.goto('/mercado');

    await expect(page.getByText('No se ha podido cargar el mercado')).toBeVisible();
    await expect(page.getByRole('button', { name: 'Reintentar' })).toBeVisible();
  });

  test('sin editar_mercado no sale ningún botón de cambiar', async ({ page }) => {
    await conPermisoDeEditar(page, false);
    await conMercadoInventado(page);
    await expect(page.locator('[data-market-club]').first()).toBeVisible();
    const perfil = await releerPerfil(page);
    expect(deriveAccess(toProfile(perfil)).can('editar_mercado')).toBe(false);

    // «Añadir», con ese nombre solo, es el «+» que ofrece varias cosas.
    await expect(page.getByRole('button', { name: /^(Nuevo club|Añadir)$/ })).toHaveCount(0);
    const panel = await abrirClub(page, 'Club Uno');
    await expect(panel).toContainText('Nota inventada');
    for (const nombre of [/^Editar/, /^Nueva necesidad/, /^Borrar/, /^Opciones/, /^Ofrecer/]) {
      await expect(panel.getByRole('button', { name: nombre })).toHaveCount(0);
    }
    await page.keyboard.press('Escape');
    await expect(panel).toHaveCount(0);

    await elegir(page, 'País', 'País Dos');
    const conOfrecido = await abrirClub(page, 'Club Tres');
    await expect(conOfrecido.locator('[data-offer]')).toHaveCount(1);
    await expect(conOfrecido.getByRole('button', { name: /^Quitar/ })).toHaveCount(0);
    await page.keyboard.press('Escape');
    await expect(conOfrecido).toHaveCount(0);

    const dePh = await abrirDePh(page, 'Jugador Prueba Dos');
    await expect(botonAnadir(page)).toHaveCount(0);
    await expect(dePh).toContainText('Ofrecido a');
    await expect(dePh.getByRole('link', { name: 'Ver su ficha en el campograma' })).toBeVisible();
    await expect(dePh.getByRole('button', { name: /^Quitar/ })).toHaveCount(0);
    await page.keyboard.press('Escape');
    await expect(dePh).toHaveCount(0);

    const deFuera = await abrirDeFuera(page, 'Jugador De Fuera');
    await expect(deFuera).toContainText('Quién lo lleva');
    for (const nombre of [/^Editar/, /^Borrar/, /^Ofrecer/]) {
      await expect(deFuera.getByRole('button', { name: nombre })).toHaveCount(0);
    }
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

  test('ofrecer se abre por los de su nivel, con los demás plegados y su número', async ({ page }) => {
    await abrirComoResponsable(page);
    const hoja = await abrirOfrecer(page, await abrirClub(page, 'Club Uno'), 'Mediocentro');

    await expect(hoja).toContainText('Para Club Uno');
    await expect(hoja.getByRole('button', { name: /^De su nivel/ })).toHaveAttribute('aria-expanded', 'true');
    await expect(candidatos(hoja)).toHaveCount(1);
    await expect(candidatos(hoja)).toContainText('Jugador Prueba');
    await expect(candidatos(hoja)).toContainText('2005 · Club Seis');
    // El delantero no sale en ningún grupo, y sin marcar a nadie no hay botón.
    await expect(hoja).not.toContainText('Jugador Prueba Dos');
    await expect(hoja.getByRole('button', { name: /^Ofrecer/ })).toHaveCount(0);

    const rfef = hoja.getByRole('button', { name: /^De RFEF\s*1$/ });
    await expect(rfef).toHaveAttribute('aria-expanded', 'false');
    await rfef.click();
    await expect(candidatos(hoja).filter({ hasText: 'Otro De Rfef' })).toBeVisible();
    await hoja.getByRole('button', { name: /^De fuera de PH\s*1$/ }).click();
    await expect(candidatos(hoja).filter({ hasText: 'Jugador De Fuera' })).toBeVisible();
  });

  test('se ofrecen varios de una vez, de PH y de fuera, y se vuelve a la ficha con ellos', async ({ page }) => {
    const escrituras = await abrirComoResponsable(page);
    const ficha = await abrirClub(page, 'Club Uno');
    const hoja = await abrirOfrecer(page, ficha, 'Mediocentro');
    await marcar(hoja, 'Jugador Prueba');
    await expect(hoja.getByRole('button', { name: 'Ofrecer a 1 jugador' })).toBeVisible();
    await hoja.getByRole('button', { name: /^De fuera de PH/ }).click();
    await marcar(hoja, 'Jugador De Fuera');
    await hoja.getByRole('button', { name: 'Ofrecer a 2 jugadores' }).click();

    await expect(ficha.locator('[data-offer]')).toHaveCount(2);
    await expect(ficha.locator('[data-offer="ph"]')).toContainText('Jugador Prueba');
    await expect(ficha.locator('[data-offer="market"]')).toContainText('Jugador De Fuera');
    // El foco vuelve al botón del que se salió, que ahora dice otra cosa.
    await expect(ficha.getByRole('button', { name: /^Ofrecer a otro para/ })).toBeFocused();
    // Una sola escritura: o se guardan todos o ninguno.
    expect(escrituras).toHaveLength(1);
    expect(escrituras[0]).toMatchObject({ tabla: 'market_offers', metodo: 'POST' });
    expect(escrituras[0].cuerpo).toEqual([
      { need_id: 'need_1', portfolio_player_id: 'ph_1', market_player_id: null },
      { need_id: 'need_1', portfolio_player_id: null, market_player_id: 'mp_1' },
    ]);
  });

  test('buscando se ofrece a cualquiera, aunque juegue de otra cosa, y no se pierde lo marcado', async ({ page }) => {
    const escrituras = await abrirComoResponsable(page);
    const ficha = await abrirClub(page, 'Club Uno');
    const hoja = await abrirOfrecer(page, ficha, 'Mediocentro');
    const buscar = hoja.getByRole('searchbox', { name: 'Buscar a cualquier jugador' });

    await buscar.fill('zzzz');
    await expect(hoja).toContainText('Nadie con ese nombre.');
    await buscar.fill('PRUEBA DOS');
    await expect(candidatos(hoja)).toHaveCount(1);
    await marcar(hoja, 'Jugador Prueba Dos');
    await buscar.fill('');
    // No está en ningún grupo de mediocentros: sale aparte, o el botón contaría a quien no se ve.
    await expect(hoja).toContainText('De otra posición');
    await expect(hoja.getByRole('checkbox', { name: /^Jugador Prueba Dos/ })).toBeChecked();
    await hoja.getByRole('button', { name: 'Ofrecer a 1 jugador' }).click();

    await expect(ficha.locator('[data-offer="ph"]')).toContainText('Jugador Prueba Dos');
    expect(escrituras).toHaveLength(1);
  });

  test('a quien se marca buscando en un grupo plegado se le cuenta en su título', async ({ page }) => {
    await abrirComoResponsable(page);
    const hoja = await abrirOfrecer(page, await abrirClub(page, 'Club Uno'), 'Mediocentro');
    const buscar = hoja.getByRole('searchbox', { name: 'Buscar a cualquier jugador' });
    await buscar.fill('otro');
    await marcar(hoja, 'Otro De Rfef');
    await buscar.fill('');
    const grupo = hoja.getByRole('button', { name: /^De RFEF/ });
    await expect(grupo).toContainText('1 marcado');
    await grupo.click();
    await expect(hoja.getByRole('checkbox', { name: /^Otro De Rfef/ })).toBeChecked();
    await expect(grupo).not.toContainText('marcado');
  });

  test('a un club no se le puede ofrecer quien ya es suyo ni repetir a quien ya se le ofreció', async ({ page }) => {
    await abrirComoResponsable(page, {
      datos: {
        portfolio_players: [jugadorPh({ id: 'ph_1', name: 'Jugador Prueba', position: 'MC', owner_club: 'CLUB UNO' }), DE_PH[2]],
        market_offers: [{ id: 'off_9', need_id: 'need_1', portfolio_player_id: 'ph_3', market_player_id: null }],
      },
    });
    const hoja = await abrirOfrecer(page, await abrirClub(page, 'Club Uno'), 'Mediocentro');
    await expect(hoja).toContainText('Nadie más de su nivel.');
    await expect(hoja.getByRole('button', { name: /^De RFEF/ })).toHaveCount(0);

    // Al buscarlos salen, con el porqué y sin casilla: si no, parecería que faltan.
    const buscar = hoja.getByRole('searchbox', { name: 'Buscar a cualquier jugador' });
    await buscar.fill('jugador prueba');
    await expect(hoja.locator('[data-blocked="own"]')).toContainText('Ya es de este club');
    await buscar.fill('otro');
    await expect(hoja.locator('[data-blocked="offered"]')).toContainText('Ya ofrecido');
    await expect(hoja.getByRole('checkbox')).toHaveCount(0);
  });

  test('con muchos de su nivel salen diez, y «Ver los N que faltan» enseña el resto', async ({ page }) => {
    const porteros = Array.from({ length: 13 }, (_, i) =>
      jugadorPh({ id: `ph_p${i + 1}`, name: `Portero Prueba ${String(i + 1).padStart(2, '0')}`, position: 'POR' })
    );
    const cualquiera = { id: 'need_any', club_id: 'club_2', positions: [], notes: null, conditions: null, status: 'open', sort_order: 1 };
    await abrirComoResponsable(page, {
      datos: { portfolio_players: [...DE_PH, ...porteros], market_needs: [...NECESIDADES, cualquiera] },
    });
    const hoja = await abrirOfrecer(page, await abrirClub(page, 'Club Dos'), 'Cualquier posición');
    // Quince de su nivel: los trece porteros y los dos de siempre.
    await expect(candidatos(hoja)).toHaveCount(10);
    await hoja.getByRole('button', { name: 'Ver los 5 que faltan' }).click();
    await expect(candidatos(hoja)).toHaveCount(15);
    await expect(candidatos(hoja).nth(10)).toContainText('Portero Prueba 09');
    await expect.poll(() => candidatos(hoja).nth(10).evaluate((fila) => fila.contains(document.activeElement))).toBe(true);
  });

  test('salir con alguien marcado pregunta; sin nadie, no', async ({ page }) => {
    const escrituras = await abrirComoResponsable(page);
    const ficha = await abrirClub(page, 'Club Uno');
    let hoja = await abrirOfrecer(page, ficha, 'Mediocentro');
    await hoja.getByRole('button', { name: 'Volver a Club Uno' }).click();
    await expect(ficha).toContainText('Nota inventada');

    hoja = await abrirOfrecer(page, ficha, 'Mediocentro');
    await marcar(hoja, 'Jugador Prueba');
    await hoja.getByRole('button', { name: 'Volver a Club Uno' }).click();
    const aviso = page.getByRole('alertdialog', { name: '¿Salir sin ofrecer a los marcados?' });
    await aviso.getByRole('button', { name: 'Seguir' }).click();
    await expect(hoja.getByRole('checkbox', { name: /^Jugador Prueba/ })).toBeChecked();

    await hoja.getByRole('button', { name: 'Volver a Club Uno' }).click();
    await aviso.getByRole('button', { name: 'Salir' }).click();
    await expect(ficha).toContainText('Nota inventada');
    // Al volver a entrar no queda nadie marcado.
    hoja = await abrirOfrecer(page, ficha, 'Mediocentro');
    await expect(hoja.getByRole('checkbox', { name: /^Jugador Prueba/ })).not.toBeChecked();
    expect(escrituras).toHaveLength(0);
  });

  test('desde un jugador se ofrece a un club sin salir de su ficha, y se deshace en el mismo botón', async ({ page }) => {
    const escrituras = await abrirComoResponsable(page);
    const panel = await abrirDePh(page, 'Jugador Prueba');
    await panel.getByRole('button', { name: 'Ofrecer a Club Uno' }).click();

    const ofrecido = panel.getByRole('button', { name: 'Ofrecido a Club Uno. Quitar' });
    await expect(ofrecido).toBeVisible();
    // Se queda en su fila: si saltara a otra lista, el siguiente toque caería en otro club.
    await expect(panel.locator('[data-offered-to]')).toHaveCount(0);
    expect(escrituras[0]).toMatchObject({ tabla: 'market_offers', metodo: 'POST' });
    expect(escrituras[0].cuerpo).toEqual([{ need_id: 'need_1', portfolio_player_id: 'ph_1', market_player_id: null }]);

    await ofrecido.click();
    await expect(panel.getByRole('button', { name: 'Ofrecer a Club Uno' })).toBeVisible();
    expect(escrituras).toHaveLength(2);
    expect(escrituras[1]).toMatchObject({ tabla: 'market_offers', metodo: 'DELETE' });
  });

  test('quitar un ofrecido lo quita de la ficha y se le puede volver a ofrecer', async ({ page }) => {
    const escrituras = await abrirComoResponsable(page);
    await elegir(page, 'País', 'País Dos');
    const panel = await abrirClub(page, 'Club Tres');
    await panel.getByRole('button', { name: /^Quitar a Jugador Prueba Dos/ }).click();

    await expect(panel.locator('[data-offer]')).toHaveCount(0);
    expect(escrituras).toHaveLength(1);
    expect(escrituras[0]).toMatchObject({ tabla: 'market_offers', metodo: 'DELETE' });
    expect(escrituras[0].url).toContain('id=eq.off_1');
    const hoja = await abrirOfrecer(page, panel, 'Delantero');
    await expect(candidatos(hoja)).toContainText('Jugador Prueba Dos');
  });

  test('al quitar un ofrecido, el foco no se sale de la ficha', async ({ page }) => {
    await abrirComoResponsable(page);
    const panel = await abrirDePh(page, 'Jugador Prueba Dos');
    await panel.getByRole('button', { name: /^Quitar a Club Tres/ }).focus();
    await page.keyboard.press('Enter');
    await expect(panel.locator('[data-offered-to]')).toHaveCount(0);
    await expect(panel.locator('[data-seeking]')).toBeFocused();
  });

  test('ofrecido a un club para dos necesidades, cada fila dice cuál es', async ({ page }) => {
    const escrituras = await abrirComoResponsable(page, {
      datos: {
        market_needs: [
          ...NECESIDADES,
          { id: 'need_3', club_id: 'club_3', positions: ['EI'], notes: null, conditions: null, status: 'open', sort_order: 2 },
        ],
        market_offers: [...OFRECIDOS, { id: 'off_2', need_id: 'need_3', portfolio_player_id: 'ph_2', market_player_id: null }],
      },
    });
    const panel = await abrirDePh(page, 'Jugador Prueba Dos');
    const filas = panel.locator('[data-offered-to] li');
    await expect(filas).toHaveCount(2);
    await expect(filas.filter({ hasText: 'Delantero' })).toHaveCount(1);
    await panel.getByRole('button', { name: 'Quitar a Club Tres, Extremo izq. de los ofrecidos' }).click();
    await expect(filas).toHaveCount(1);
    expect(escrituras[0].url).toContain('id=eq.off_2');
  });

  test('al guardar otra necesidad no se vuelve a la última a la que se ofreció', async ({ page }) => {
    await abrirComoResponsable(page, {
      datos: {
        market_needs: [
          ...NECESIDADES,
          { id: 'need_3', club_id: 'club_1', positions: ['POR'], notes: null, conditions: null, status: 'open', sort_order: 2 },
        ],
      },
    });
    const ficha = await abrirClub(page, 'Club Uno');
    const hoja = await abrirOfrecer(page, ficha, 'Mediocentro');
    await hoja.getByRole('button', { name: /^Volver/ }).click();
    const primera = ficha.getByRole('button', { name: /^Ofrecer .*la necesidad de Mediocentro$/ });
    await expect(primera).toBeFocused();
    await opcionDeNecesidad(page, ficha, 'Portero', 'Editar');
    await page.getByRole('textbox', { name: /^Condiciones/ }).fill('Traspaso');
    await page.getByRole('button', { name: 'Guardar cambios' }).click();
    await expect(ficha).toContainText('Traspaso');
    await expect(primera).not.toBeFocused();
  });

  test('marcar cubierta manda solo el estado, y se puede reabrir', async ({ page }) => {
    const escrituras = await abrirComoResponsable(page);
    const panel = await abrirClub(page, 'Club Uno');
    await opcionDeNecesidad(page, panel, 'Mediocentro', 'Marcar cubierta');

    await expect(panel.locator('[data-need]')).toContainText('Cubierta');
    expect(escrituras[0]).toMatchObject({ tabla: 'market_needs', metodo: 'PATCH' });
    expect(escrituras[0].url).toContain('id=eq.need_1');
    // Nada más que el estado: si otro cambió la nota mientras tanto, no se le pisa.
    expect(escrituras[0].cuerpo).toEqual({ status: 'covered' });
    // Cubierta ya no se ofrece.
    await expect(panel.getByRole('button', { name: /^Ofrecer/ })).toHaveCount(0);

    await opcionDeNecesidad(page, panel, 'Mediocentro', 'Reabrir');
    await expect(panel.locator('[data-need]')).not.toContainText('Cubierta');
    expect(escrituras[1].cuerpo).toEqual({ status: 'open' });
  });

  test('editar una necesidad manda solo lo que cambia: ni el estado ni lo demás', async ({ page }) => {
    const escrituras = await abrirComoResponsable(page);
    const panel = await abrirClub(page, 'Club Uno');
    await opcionDeNecesidad(page, panel, 'Mediocentro', 'Editar');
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
    await expect(panel).toContainText('Nota inventada');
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
    await (await abrirDeFuera(page, 'Jugador De Fuera')).getByRole('button', { name: 'Editar jugador' }).click();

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
    const hoja = await abrirOfrecer(page, await abrirClub(page, 'Club Uno'), 'Mediocentro');
    await marcar(hoja, 'Jugador Prueba');
    await hoja.getByRole('button', { name: 'Ofrecer a 1 jugador' }).click();

    await expect(page.getByText('Ya estaba apuntado.')).toBeVisible();
    expect(escrituras).toHaveLength(1);
    // Sin esperar a otra recarga: ya no sale para ofrecer, ni cuenta como marcado.
    await expect(hoja).toContainText('Nadie más de su nivel.');
    await expect(hoja.getByRole('button', { name: /^Ofrecer/ })).toHaveCount(0);
  });

  test('si otro borra a uno de los marcados, se dice, deja de contar y el resto se ofrece', async ({ page }) => {
    const borrado = { code: '23503', message: 'violates foreign key constraint', details: null, hint: null };
    const respuestas: Opciones['respuestas'] = { 'POST market_offers': { estado: 409, json: borrado } };
    const escrituras = await abrirComoResponsable(page, {
      respuestas,
      entretanto: { 'POST market_offers': (filas) => void (filas.market_players = []) },
    });
    const ficha = await abrirClub(page, 'Club Uno');
    const hoja = await abrirOfrecer(page, ficha, 'Mediocentro');
    await marcar(hoja, 'Jugador Prueba');
    await hoja.getByRole('button', { name: /^De fuera de PH/ }).click();
    await marcar(hoja, 'Jugador De Fuera');
    await hoja.getByRole('button', { name: 'Ofrecer a 2 jugadores' }).click();
    await expect(page.getByText('Algo de esto ya no está. Repásalo y vuelve a probar.')).toBeVisible();

    delete respuestas['POST market_offers'];
    await hoja.getByRole('button', { name: 'Ofrecer a 1 jugador' }).click();
    await expect(ficha.locator('[data-offer="ph"]')).toContainText('Jugador Prueba');
    expect(escrituras[1].cuerpo).toEqual([{ need_id: 'need_1', portfolio_player_id: 'ph_1', market_player_id: null }]);
  });

  test('si otro cubre la necesidad mientras se elige, se dice y salir no pregunta', async ({ page }) => {
    await abrirComoResponsable(page, {
      respuestas: { 'POST market_offers': { estado: 500, json: { message: 'inventado' } } },
      entretanto: { 'POST market_offers': (filas) => void (filas.market_needs[0].status = 'covered') },
    });
    const ficha = await abrirClub(page, 'Club Uno');
    const hoja = await abrirOfrecer(page, ficha, 'Mediocentro');
    await marcar(hoja, 'Jugador Prueba');
    await hoja.getByRole('button', { name: 'Ofrecer a 1 jugador' }).click();
    const cubierta = page.getByRole('dialog', { name: 'Mediocentro' });
    await expect(cubierta).toContainText('Esta necesidad ya está cubierta.');
    await cubierta.getByRole('button', { name: /^Volver/ }).click();
    await expect(ficha).toContainText('Cubierta');
  });

  test('si la cartera no carga, sus reintentos no borran lo que se está escribiendo', async ({ page }) => {
    await conPermisoDeEditar(page, true);
    await servirMercado(page);
    let lecturas = 0;
    await page.route('**/rest/v1/portfolio_players*', (ruta) => {
      lecturas += 1;
      return ruta.fulfill({ status: 500, json: { message: 'inventado' } });
    });
    await page.goto('/mercado');
    await expect(page.locator('[data-market-club]').first()).toBeVisible();
    await releerPerfil(page);
    await irAJugadores(page);
    const hoja = await abrirAnadir(page);
    await hoja.getByRole('textbox', { name: /^Nombre/ }).fill('A medias');
    const antes = lecturas;
    await expect.poll(() => lecturas, { timeout: 20_000 }).toBeGreaterThan(antes);
    await expect(hoja.getByRole('textbox', { name: /^Nombre/ })).toHaveValue('A medias');
  });

  test('si falla al ofrecer a varios, se dice y siguen marcados', async ({ page }) => {
    const duplicado = { code: '23505', message: 'duplicate key value violates unique constraint', details: null, hint: null };
    await abrirComoResponsable(page, { respuestas: { 'POST market_offers': { estado: 409, json: duplicado } } });
    const hoja = await abrirOfrecer(page, await abrirClub(page, 'Club Uno'), 'Mediocentro');
    await marcar(hoja, 'Jugador Prueba');
    await hoja.getByRole('button', { name: /^De RFEF/ }).click();
    await marcar(hoja, 'Otro De Rfef');
    await hoja.getByRole('button', { name: 'Ofrecer a 2 jugadores' }).click();

    await expect(page.getByText('A alguno ya se le había ofrecido. Repásalos y vuelve a probar.')).toBeVisible();
    await expect(hoja.getByRole('button', { name: 'Ofrecer a 2 jugadores' })).toBeEnabled();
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
    const formulario = await anadir(page, 'club');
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
    await vaElegido(page, 'País', 'País Dos', 2);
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
    const formulario = await anadir(page, 'club');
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
    await opcionDeNecesidad(page, panel, 'Mediocentro', 'Borrar');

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
    await (await abrirDeFuera(page, 'Jugador De Fuera')).getByRole('button', { name: 'Borrar jugador' }).click();

    const confirmar = page.getByRole('alertdialog', { name: '¿Borrar a Jugador De Fuera?' });
    await expect(confirmar).toContainText('Se borra también a qué clubes se ofreció. No se puede deshacer.');
    expect(escrituras).toHaveLength(0);
    await confirmar.getByRole('button', { name: 'Borrar' }).click();

    await expect(page.locator('[data-person="market"]')).toHaveCount(0);
    expect(escrituras[0]).toMatchObject({ tabla: 'market_players', metodo: 'DELETE' });
    expect(escrituras[0].url).toContain('id=eq.mp_1');
  });

  test('«Añadir jugador» es solo para los de fuera, con año y altura validados', async ({ page }) => {
    const escrituras = await abrirComoResponsable(page);
    await irAJugadores(page);
    const formulario = await abrirAnadir(page);
    await expect(formulario).toContainText('De fuera de PH');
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

    // Detrás de la hoja queda la pestaña de los de fuera, que no era la que se miraba.
    await page.keyboard.press('Escape');
    await expect(page.locator('[data-person="market"]').filter({ hasText: 'Fuera Nuevo' })).toHaveCount(1);
  });

  test('cerrar el alta de un jugador con algo escrito pregunta antes', async ({ page }) => {
    const escrituras = await abrirComoResponsable(page);
    await irAJugadores(page);
    const formulario = await abrirAnadir(page);
    await formulario.getByLabel('Nombre', { exact: true }).fill('Fuera A Medias');
    await page.keyboard.press('Escape');
    await page.getByRole('alertdialog', { name: '¿Descartar lo escrito?' }).getByRole('button', { name: 'Seguir editando' }).click();
    await expect(formulario.getByLabel('Nombre', { exact: true })).toHaveValue('Fuera A Medias');
    expect(escrituras).toHaveLength(0);
  });

  test('en el móvil, el botón de añadir se alcanza con el dedo y no se sale de ancho', async ({ page, isMobile }) => {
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
    await cabe('Añadir');
    await irAJugadores(page);
    await cabe('Añadir');
    await abrirAnadir(page);
    expect(await sobraDeAncho(page)).toBeLessThanOrEqual(0);
  });

  test('en el móvil, el botón de ofrecer se queda abajo aunque la lista sea larga', async ({ page, isMobile }) => {
    test.skip(!isMobile, 'Es la altura del móvil la que aprieta.');
    await page.setViewportSize({ width: 375, height: 667 });
    const muchos = Array.from({ length: 12 }, (_, i) => jugadorPh({ id: `ph_m${i}`, name: `Medio Prueba ${i + 10}`, position: 'MC' }));
    await abrirComoResponsable(page, { datos: { portfolio_players: muchos } });
    const hoja = await abrirOfrecer(page, await abrirClub(page, 'Club Uno'), 'Mediocentro');
    await marcar(hoja, 'Medio Prueba 10');
    const boton = hoja.getByRole('button', { name: 'Ofrecer a 1 jugador' });
    await expect(boton).toBeInViewport({ ratio: 1 });
    // La última fila se alcanza, y el botón no se ha movido de sitio ni la tapa.
    const ultima = candidatos(hoja).last();
    await ultima.scrollIntoViewIfNeeded();
    await expect
      .poll(async () => {
        const [fila, pie] = await Promise.all([ultima.boundingBox(), boton.boundingBox()]);
        return Boolean(fila && pie && fila.y + fila.height <= pie.y);
      })
      .toBe(true);
    await expect(boton).toBeInViewport({ ratio: 1 });
    expect(await sobraDeAncho(page)).toBeLessThanOrEqual(0);
  });
});
