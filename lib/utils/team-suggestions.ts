/**
 * Sugerencias de equipo al crear diseños — lógica pura, sin React.
 *
 * Los equipos salen de lo ya escrito en Local y Visitante de los matchdays, que
 * se teclean a mano desde enero de 2026. El mismo equipo aparece de muchas
 * formas («CD LUGO» y «LUGO», «D. FABRIL» y «DEPORTIVO FABRIL», erratas
 * sueltas), y aquí se juntan para sugerir cada uno una sola vez, con su forma
 * más usada. Solo ayuda a escribir: el diseño sigue guardando el texto tal cual.
 *
 * Nada se junta solo por parecerse: se probó y metía «Marsella» en Marbella y
 * «UD Arenal» en Arsenal. Las erratas conocidas van en `TEAM_ALIASES`; una
 * nueva sale como una opción más, que es mejor que mezclar dos clubes.
 */

import { normalizeName } from './normalize-name';

export interface TeamName {
  /** La forma que se sugiere: la más escrita de las suyas. */
  name: string;
  /** Veces que se ha escrito, sumando todas sus formas. */
  count: number;
  /** Todas sus formas, normalizadas: se busca en cualquiera de ellas. */
  variants: string[];
}

/** Con una sola letra sale media lista: no ayuda a elegir, estorba. */
const MIN_QUERY_LENGTH = 2;
const MAX_SUGGESTIONS = 6;

/** Abreviaturas que se escriben de varias formas. «II» es el filial, como «B». */
const ABBREVIATIONS: Record<string, string> = {
  at: 'atletico',
  atl: 'atletico',
  atco: 'atletico',
  ath: 'athletic',
  d: 'deportivo',
  dep: 'deportivo',
  depor: 'deportivo',
  ii: 'b',
};

/**
 * Siglas de la forma del club. «CD LUGO» y «LUGO» son el mismo, pero no
 * siempre: ver `buildTeamNames`. CF y FC cuentan como la misma sigla.
 */
const LEGAL_FORMS: Record<string, string> = {
  ac: 'ac', ad: 'ad', cd: 'cd', cda: 'cda', cdf: 'cdf', ce: 'ce', cf: 'cf', fc: 'cf',
  dfc: 'dfc', fk: 'fk', nk: 'nk', rc: 'rc', rcd: 'rcd', sc: 'sc', sd: 'sd', ub: 'ub',
  ud: 'ud', udc: 'udc', uds: 'uds', ue: 'ue',
};

const STOPWORDS = new Set(['de', 'del']);

/**
 * Formas que no se pueden deducir del texto: siglas propias, apodos, nombres
 * cortos y erratas. Clave y valor van ya normalizados (minúsculas, sin tildes,
 * sin siglas de forma). Salen de lo escrito hasta noviembre de 2026; si aparece
 * una forma nueva del mismo equipo, se añade aquí.
 */
const TEAM_ALIASES: Record<string, string> = {
  'madrid c': 'real madrid c',
  'rm c': 'real madrid c',
  'rm castilla': 'real madrid castilla',
  'madrid castilla': 'real madrid castilla',
  'madrid u19': 'real madrid u19',
  'atletico mad': 'atletico madrid',
  'atletico madrid c': 'atletico c',
  'a madrileno': 'atletico madrileno',
  madrileno: 'atletico madrileno',
  malagueno: 'atletico malagueno',
  cultu: 'cultural leonesa',
  cultural: 'cultural leonesa',
  'cultural l': 'cultural leonesa',
  ponfe: 'ponferradina',
  lega: 'leganes',
  'v mestalla': 'valencia mestalla',
  'valencia m': 'valencia mestalla',
  'r portuense': 'portuense',
  'r granada': 'recreativo granada',
  'r sporting': 'real sporting',
  'sporting gijon': 'real sporting',
  'r racing club': 'real racing club',
  'racing club': 'real racing club',
  'racing santander': 'real racing club',
  santander: 'real racing club',
  'real union club': 'real union',
  'real aviles industrial': 'real aviles',
  'r vallecano b': 'rayo vallecano b',
  'nastic tarragona': 'nastic',
  'gimnastic tarragona': 'nastic',
  'g segoviana': 'gimnastica segoviana',
  'athletic bilbao': 'athletic club',
  'cp cacereno': 'cacereno',
  'celta b': 'celta fortuna',
  'real betis': 'betis',
  'real betis b': 'betis deportivo',
  murcia: 'real murcia',
  zaragoza: 'real zaragoza',
  valladolid: 'real valladolid',
  'valladolid b': 'valladolid promesas',
  jaen: 'real jaen',
  'getafe be': 'getafe b',
  oporto: 'porto',
  'aek athens': 'aek',
  'aris thessaloniki': 'aris',
  'asteras tripolis': 'asteras',
  'ofi creta': 'ofi',
  'iraklis 1908': 'iraklis',
  'utc cajamarca': 'utc',
  'a lima': 'alianza lima',
  'vitoria g b': 'vitoria guimaraes b',
  dordretch: 'dordrecht',
  drodrecht: 'dordrecht',
  // Erratas
  mirnades: 'mirandes',
  'pont4evedra': 'pontevedra',
  cordona: 'cordoba',
  cartegena: 'cartagena',
  alcrocon: 'alcorcon',
  tlavera: 'talavera',
  origuela: 'orihuela',
  torrense: 'torreense',
  sabadel: 'sabadell',
  panafiel: 'penafiel',
  cheves: 'chaves',
  sturga: 'struga',
  murica: 'real murcia',
  ferencvarosi: 'ferencvaros',
  'deportivo fabrl': 'deportivo fabril',
  'rayo majadahona': 'rayo majadahonda',
  'bilbao atheltic': 'bilbao athletic',
  'ginastic tarragona': 'nastic',
  'victoria guimaraes b': 'vitoria guimaraes b',
  'real valladid promesas': 'valladolid promesas',
};

/** Minúsculas, sin tildes y sin signos: «ATL. MADRILEÑO» → «atl madrileno». */
function plain(text: string): string {
  return normalizeName(text).replace(/[^a-z0-9]+/g, ' ').trim();
}

/** Nombre sin siglas de forma, con abreviaturas y categorías unificadas. */
function analyse(text: string): { base: string; forms: string[] } | null {
  // «SUB 19», «SUB19» y «U 19» son la misma categoría que «U19».
  const unified = plain(text).replace(/\b(?:sub|u) ?(\d{2})\b/g, 'u$1');
  const base: string[] = [];
  const forms = new Set<string>();
  for (const raw of unified.split(' ')) {
    if (!raw) continue;
    const word = ABBREVIATIONS[raw] ?? raw;
    if (STOPWORDS.has(word)) continue;
    const form = LEGAL_FORMS[word];
    if (form) forms.add(form);
    else base.push(word);
  }
  // «.» o solo siglas: es relleno, no un equipo.
  if (base.length === 0) return null;
  return { base: base.join(' '), forms: [...forms].sort() };
}

function isSubset(a: readonly string[], b: readonly string[]): boolean {
  return a.every((form) => b.includes(form));
}

interface Group {
  key: string;
  count: number;
  /** Claves propias de cada forma antes de los alias: también se busca en ellas. */
  keys: Set<string>;
  spellings: { text: string; count: number; key: string }[];
}

/**
 * Agrupa lo escrito en equipos, ordenados de más a menos usados.
 *
 * Las siglas de forma se quitan para comparar, salvo cuando dos formas del
 * mismo nombre no encajan entre sí: UD y SD Logroñés, o Xerez CD y Xerez DFC,
 * son clubes distintos y se quedan separados.
 */
export function buildTeamNames(spellings: readonly string[]): TeamName[] {
  const counts = new Map<string, number>();
  for (const raw of spellings) {
    const text = raw.trim();
    if (text) counts.set(text, (counts.get(text) ?? 0) + 1);
  }

  const parsed = [...counts].flatMap(([text, count]) => {
    const analysed = analyse(text);
    return analysed ? [{ text, count, ...analysed }] : [];
  });

  const formsByBase = new Map<string, string[][]>();
  for (const { base, forms } of parsed) {
    if (forms.length === 0) continue;
    formsByBase.set(base, [...(formsByBase.get(base) ?? []), forms]);
  }
  const ambiguous = new Set(
    [...formsByBase]
      .filter(([, sets]) =>
        sets.some((a) => sets.some((b) => !isSubset(a, b) && !isSubset(b, a)))
      )
      .map(([base]) => base)
  );

  const groups = new Map<string, Group>();
  for (const { text, count, base, forms } of parsed) {
    const ownKey =
      ambiguous.has(base) && forms.length > 0 ? `${forms.join(' ')} ${base}` : base;
    const key = TEAM_ALIASES[ownKey] ?? ownKey;
    const group = groups.get(key) ?? { key, count: 0, keys: new Set(), spellings: [] };
    group.count += count;
    group.keys.add(ownKey);
    group.spellings.push({ text, count, key: ownKey });
    groups.set(key, group);
  }

  return [...groups.values()]
    .map((group) => ({
      name: displayName(group),
      count: group.count,
      variants: [...new Set([...group.keys, ...group.spellings.map((s) => plain(s.text))])],
    }))
    .sort((a, b) => b.count - a.count || a.name.localeCompare(b.name, 'es'));
}

/**
 * La forma que se enseña: la más escrita de las que ya eran ese equipo antes de
 * los alias. Así gana «DORDRECHT» aunque «DORDRETCH» se haya escrito más. En un
 * empate, la que va en mayúsculas, como escribe Jota, y la más completa
 * («BILBAO ATHLETIC» antes que «BILBAO ATH.»).
 */
function displayName(group: Group): string {
  const own = group.spellings.filter((s) => s.key === group.key);
  const pool = own.length > 0 ? own : group.spellings;
  const upper = (text: string) => (text === text.toUpperCase() ? 0 : 1);
  // Más completa = más letras; los puntos y espacios de más no cuentan.
  const letters = (text: string) => text.replace(/[^\p{L}\p{N}]/gu, '').length;
  return [...pool].sort(
    (a, b) =>
      b.count - a.count ||
      upper(a.text) - upper(b.text) ||
      letters(b.text) - letters(a.text) ||
      a.text.localeCompare(b.text, 'es')
  )[0].text;
}

/**
 * Equipos que encajan con lo escrito. Igual que con los jugadores: cada palabra
 * escrita tiene que ser el principio de alguna palabra del equipo, en
 * cualquiera de sus formas. Primero van los que empiezan por lo escrito, luego
 * los que lo contienen en el nombre que se ve y al final los que solo encajan
 * por otra forma (con «madrid c», REAL MADRID C antes que ATLETICO C, que
 * alguna vez se escribió «ATLETICO MADRID C»). Cada grupo, de más a menos usado.
 */
export function suggestTeams(
  teams: readonly TeamName[],
  value: string,
  limit: number = MAX_SUGGESTIONS
): TeamName[] {
  const terms = plain(value).split(' ').filter(Boolean);
  if (terms.join('').length < MIN_QUERY_LENGTH) return [];

  const fits = (text: string) => {
    const words = text.split(' ');
    return terms.every((t) => words.some((w) => w.startsWith(t)));
  };

  const first: TeamName[] = [];
  const inName: TeamName[] = [];
  const rest: TeamName[] = [];
  for (const team of teams) {
    if (!team.variants.some(fits)) continue;
    // El nombre que se ve, tal cual y con las abreviaturas desplegadas: «atletico
    // mad» encaja con «ATL. MADRILEÑO».
    const name = [plain(team.name), analyse(team.name)?.base ?? ''].filter(fits);
    if (name.length === 0) rest.push(team);
    else if (name.some((n) => n.startsWith(terms[0]))) first.push(team);
    else inName.push(team);
  }
  return [...first, ...inName, ...rest].slice(0, limit);
}
