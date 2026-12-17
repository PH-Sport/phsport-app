/**
 * El campograma — lógica pura, sin React.
 *
 * Las tablas de demarcaciones y la colocación vienen tal cual del campograma
 * suelto (`campograma-ph/src/app.js`): PH las dio por buenas y la colocación se
 * calibró a ojo. Las once demarcaciones son las de la migración 051.
 */

import { normalizeName } from './normalize-name';

export const POSITIONS = ['POR', 'DFCI', 'DFCD', 'LI', 'LD', 'MC', 'MCOI', 'MCOD', 'EI', 'ED', 'DEL'] as const;
export type Position = (typeof POSITIONS)[number];

export type PositionLine = 'por' | 'def' | 'med' | 'ata';

export const POSITION_LINE: Record<Position, PositionLine> = {
  POR: 'por',
  DFCI: 'def',
  DFCD: 'def',
  LI: 'def',
  LD: 'def',
  MC: 'med',
  MCOI: 'med',
  MCOD: 'med',
  EI: 'ata',
  ED: 'ata',
  DEL: 'ata',
};

export const POSITION_LABEL: Record<Position, string> = {
  POR: 'Portero',
  DFCI: 'Central izq.',
  DFCD: 'Central der.',
  LI: 'Lateral izq.',
  LD: 'Lateral der.',
  MC: 'Mediocentro',
  MCOI: 'Mediapunta izq.',
  MCOD: 'Mediapunta der.',
  EI: 'Extremo izq.',
  ED: 'Extremo der.',
  DEL: 'Delantero',
};

export const POSITION_SHORT: Record<Position, string> = {
  POR: 'POR',
  DFCI: 'DFC-I',
  DFCD: 'DFC-D',
  LI: 'LI',
  LD: 'LD',
  MC: 'MC',
  MCOI: 'MCO-I',
  MCOD: 'MCO-D',
  EI: 'EI',
  ED: 'ED',
  DEL: 'DEL',
};

/** Del ataque a la portería: es el orden en que se lee el campo, no el alfabético. */
export const POSITION_ORDER: readonly Position[] = [
  'DEL',
  'EI',
  'ED',
  'MCOI',
  'MCOD',
  'MC',
  'LI',
  'DFCI',
  'DFCD',
  'LD',
  'POR',
];

/** Dónde va cada demarcación, en %, con el campo de pie y atacando hacia arriba. */
export const PITCH_XY: Record<Position, readonly [number, number]> = {
  DEL: [50, 13],
  EI: [19, 21],
  ED: [81, 21],
  MCOI: [22, 48],
  MCOD: [77, 48],
  MC: [50, 56],
  LI: [12, 72],
  DFCI: [37, 77],
  DFCD: [63, 77],
  LD: [88, 72],
  POR: [50, 91],
};

/**
 * El campo tumbado es el de pie girado un cuarto de vuelta: el ataque pasa de
 * arriba a la derecha y el costado izquierdo del equipo queda ARRIBA. No es una
 * elección de estilo. Colocarlo a ojo reintroduce el error de lados que traía
 * el Numbers original.
 */
export function rotate([x, y]: readonly [number, number]): [number, number] {
  return [100 - y, x];
}

export interface PortfolioPlayer {
  id: string;
  name: string;
  birthYear: number | null;
  ownerClub: string | null;
  situation: 'loaned' | 'pending' | null;
  loanedTo: string | null;
  position: Position;
  categoryId: string;
  photoUrl: string | null;
  /** No está en el origen y no se inventa: vacía hasta que alguien la sepa. */
  division: string | null;
}

export interface PortfolioCategory {
  id: string;
  name: string;
  shortName: string;
  coach: string | null;
}

/** Una fila de `portfolio_players`, solo con lo que usa la pantalla. */
export interface PortfolioPlayerRow {
  id: string;
  name: string;
  birth_year: number | null;
  owner_club: string | null;
  situation: 'loaned' | 'pending' | null;
  loaned_to: string | null;
  position: Position;
  category_id: string;
  photo_url: string | null;
  division: string | null;
  deactivated_at: string | null;
}

export function toPortfolioPlayer(row: PortfolioPlayerRow): PortfolioPlayer {
  return {
    id: row.id,
    name: row.name,
    birthYear: row.birth_year,
    ownerClub: row.owner_club,
    situation: row.situation,
    loanedTo: row.loaned_to,
    position: row.position,
    categoryId: row.category_id,
    photoUrl: row.photo_url,
    division: row.division,
  };
}

/** Un jugador de baja sale del campo, de la lista, de la búsqueda y de los contadores. */
export function isActiveRow(row: Pick<PortfolioPlayerRow, 'deactivated_at'>): boolean {
  return row.deactivated_at === null;
}

/** Busca en nombre, club y destino de la cesión, con o sin acentos («munoz» encuentra a Muñoz). */
export function matchesSearch(player: PortfolioPlayer, query: string): boolean {
  const q = normalizeName(query.trim());
  if (!q) return true;
  return normalizeName(`${player.name} ${player.ownerClub ?? ''} ${player.loanedTo ?? ''}`).includes(q);
}

/** Coincidencias por categoría: la búsqueda abarca toda la cartera, no solo la elegida. */
export function countByCategory(players: PortfolioPlayer[], query: string): Record<string, number> {
  const counts: Record<string, number> = {};
  for (const p of players) {
    counts[p.categoryId] = (counts[p.categoryId] ?? 0) + (matchesSearch(p, query) ? 1 : 0);
  }
  return counts;
}

/**
 * Lo que el lector de pantalla dice de un disco del campo: lo mismo que su cifra, que
 * buscando es la de las coincidencias.
 */
export function positionCountLabel(position: Position, count: number): string {
  return withCount(POSITION_LABEL[position], count);
}

const withCount = (title: string, count: number) => `${title}, ${count} jugador${count === 1 ? '' : 'es'}`;

/** Las demás categorías con coincidencias: a ellas se ofrece saltar. */
export function otherCategoriesWithHits(
  categories: PortfolioCategory[],
  counts: Record<string, number>,
  activeId: string | undefined
): PortfolioCategory[] {
  return categories.filter((c) => c.id !== activeId && (counts[c.id] ?? 0) > 0);
}

export type PlayerFilter = 'loaned' | 'pending' | 'noClub' | 'inactive';

/**
 * Los filtros de Lista, en el orden del panel (Mario, P4.3 de la auditoría de cierre,
 * 2026-12-07). El nombre de cada uno sale solo de aquí: con una lista en el botón y otra
 * en el panel, «Sin club» se llamaba de dos maneras (F4.9).
 */
const FILTER_TITLE: Record<PlayerFilter, string> = {
  loaned: 'En cesión',
  pending: 'Pendiente de movimiento',
  noClub: 'Sin club',
  inactive: 'De baja',
};

export function filterTitle(filter: PlayerFilter): string {
  return FILTER_TITLE[filter];
}

/** Lo que va en el sitio de la cuenta cuando no se sabe. */
export const NOT_LOADED = 'sin cargar';

/** A los de baja solo los ve quien puede recuperarlos. */
export function availableFilters(canReactivate: boolean): PlayerFilter[] {
  return (Object.keys(FILTER_TITLE) as PlayerFilter[]).filter((f) => f !== 'inactive' || canReactivate);
}

/** Los de baja no son de ningún otro filtro, aunque se fueran cedidos o sin club. */
export function filterPlayers(
  players: PortfolioPlayer[],
  inactive: InactivePlayer[],
  filter: PlayerFilter | null
): (PortfolioPlayer | InactivePlayer)[] {
  if (filter === null) return players;
  if (filter === 'inactive') return inactive;
  return players.filter((p) => (filter === 'noClub' ? !p.ownerClub : p.situation === filter));
}

/**
 * Cuántos se verían al elegir cada filtro: los de la categoría que encajan con la
 * búsqueda. Sin los de baja (`inactive` nulo: no han cargado), esa cuenta es nula y no
 * cero, que diría que no hay ninguno (V16).
 */
export function countByFilter(
  players: PortfolioPlayer[],
  inactive: InactivePlayer[] | null,
  categoryId: string | undefined,
  query: string
): Record<PlayerFilter, number | null> {
  const count = (filter: PlayerFilter) =>
    filterPlayers(players, inactive ?? [], filter).filter((p) => p.categoryId === categoryId && matchesSearch(p, query))
      .length;
  return {
    loaned: count('loaned'),
    pending: count('pending'),
    noClub: count('noClub'),
    inactive: inactive && count('inactive'),
  };
}

/** Lo que el lector de pantalla dice de una opción del panel. */
export function filterCountLabel(filter: PlayerFilter, count: number | null): string {
  return count === null ? `${FILTER_TITLE[filter]}, ${NOT_LOADED}` : withCount(FILTER_TITLE[filter], count);
}

export function emptyFilterText(filter: PlayerFilter): string {
  return `Nadie ${FILTER_TITLE[filter].toLowerCase()} en esta categoría`;
}

export type PlayerSortKey = 'name' | 'year' | 'club' | 'position';

const SORT_VALUE: Record<PlayerSortKey, (p: PortfolioPlayer) => string | number | null> = {
  name: (p) => normalizeName(p.name),
  year: (p) => p.birthYear,
  club: (p) => (p.ownerClub ? normalizeName(p.ownerClub) : null),
  position: (p) => POSITION_ORDER.indexOf(p.position),
};

/** Lo que falta va al final en los dos sentidos: un hueco no es «el más joven» ni «el más viejo». */
export function sortPlayers<T extends PortfolioPlayer>(players: T[], key: PlayerSortKey, dir: 1 | -1): T[] {
  const value = SORT_VALUE[key];
  return [...players].sort((x, y) => {
    const a = value(x);
    const b = value(y);
    if (a === null || b === null) return a === b ? 0 : a === null ? 1 : -1;
    return a < b ? -dir : a > b ? dir : 0;
  });
}

/** Un dato que falta se enseña como hueco, nunca se rellena (regla del campograma). */
const UNCONFIRMED = 'sin confirmar';

export function yearLabel(year: number | null): string {
  return year === null ? UNCONFIRMED : `'${String(year).slice(2)}`;
}

export function clubLabel(club: string | null): string {
  return club ?? UNCONFIRMED;
}

/** En la base el técnico es una sola línea: «Nombre — Equipo». */
export function splitCoach(coach: string): { name: string; team: string | null } {
  const [name, team] = coach.split('—').map((part) => part.trim());
  return { name, team: team || null };
}

// ─── Alta y edición (fase 4) ─────────────────────────────────────────────

/** Lo que se escribe en el formulario: todo texto, como llega de los campos. */
/**
 * Sin la foto a propósito (Mario, 2026-12-09): de momento las añade PH por su cuenta,
 * no los agentes. Al no estar en el formulario tampoco se escribe al guardar, así que
 * editar a un jugador nunca borra una foto puesta por otra vía. La ficha la sigue
 * enseñando si existe.
 */
export interface PlayerForm {
  name: string;
  position: Position | '';
  categoryId: string;
  birthYear: string;
  ownerClub: string;
  situation: '' | 'loaned' | 'pending';
  loanedTo: string;
  division: string;
}

export const EMPTY_PLAYER_FORM: PlayerForm = {
  name: '',
  position: '',
  categoryId: '',
  birthYear: '',
  ownerClub: '',
  situation: '',
  loanedTo: '',
  division: '',
};

export function formFromPlayer(p: PortfolioPlayer): PlayerForm {
  return {
    name: p.name,
    position: p.position,
    categoryId: p.categoryId,
    birthYear: p.birthYear === null ? '' : String(p.birthYear),
    ownerClub: p.ownerClub ?? '',
    situation: p.situation ?? '',
    loanedTo: p.loanedTo ?? '',
    division: p.division ?? '',
  };
}

export type PlayerFormErrors = Partial<Record<keyof PlayerForm, string>>;

/**
 * Lo que la base rechazaría, dicho antes y en llano. El año, además, no se deja a la
 * base: «03» sería un año válido para ella y el Numbers original ya trajo años de dos
 * cifras que acabaron mostrando 2098.
 */
export function validatePlayerForm(form: PlayerForm): PlayerFormErrors {
  const errors: PlayerFormErrors = {};
  if (!form.name.trim()) errors.name = 'Falta el nombre.';
  if (!form.position || !(POSITIONS as readonly string[]).includes(form.position)) {
    errors.position = 'Falta la demarcación.';
  }
  if (!form.categoryId) errors.categoryId = 'Falta la categoría.';
  const year = form.birthYear.trim();
  if (year && (!/^\d{4}$/.test(year) || Number(year) < 1930 || Number(year) > 2030)) {
    errors.birthYear = 'El año va con cuatro cifras, entre 1930 y 2030.';
  }
  if (form.situation === 'loaned' && !form.loanedTo.trim()) errors.loanedTo = 'Falta a qué club está cedido.';
  return errors;
}

/** La fila que se escribe en `portfolio_players`. */
export interface PlayerWrite {
  name: string;
  position: Position;
  category_id: string;
  birth_year: number | null;
  owner_club: string | null;
  situation: 'loaned' | 'pending' | null;
  loaned_to: string | null;
  division: string | null;
}

const orNull = (s: string) => s.trim() || null;

/**
 * Sin destino si no está cedido: la base exige las dos cosas a la vez, y pasar de
 * «cedido» a otra situación no debe dejar un destino colgado. Solo con un formulario
 * que haya pasado `validatePlayerForm`.
 */
export function toPlayerWrite(form: PlayerForm): PlayerWrite {
  const situation = form.situation || null;
  return {
    name: form.name.trim(),
    position: form.position as Position,
    category_id: form.categoryId,
    birth_year: form.birthYear.trim() ? Number(form.birthYear.trim()) : null,
    owner_club: orNull(form.ownerClub),
    situation,
    loaned_to: situation === 'loaned' ? orNull(form.loanedTo) : null,
    division: orNull(form.division),
  };
}

/**
 * Guardar sin haber cambiado nada no envía nada: ni ensucia el historial (la base
 * tampoco lo haría) ni hace esperar. Compara lo que se escribiría.
 */
export function hasPlayerChanges(player: PortfolioPlayer, form: PlayerForm): boolean {
  return JSON.stringify(toPlayerWrite(formFromPlayer(player))) !== JSON.stringify(toPlayerWrite(form));
}

/**
 * ¿Se perdería algo escrito al cerrar el alta o la edición? (Mario, P4.6 de la
 * auditoría de cierre, 2026-12-04: tocar fuera no cierra, y Esc o arrastrar la hoja
 * preguntan si lo hay). En la edición, lo que se guardaría distinto; en el alta,
 * cualquier campo distinto de como se abrió, sin contar espacios.
 */
export function isPlayerFormDirty(player: PortfolioPlayer | null, initial: PlayerForm, form: PlayerForm): boolean {
  if (player) return hasPlayerChanges(player, form);
  return (Object.keys(initial) as (keyof PlayerForm)[]).some((k) => form[k].trim() !== initial[k].trim());
}

const sameName = (s: string) => normalizeName(s.trim().replace(/\s+/g, ' '));

/**
 * Quien ya está con el mismo nombre (sin tildes, mayúsculas ni espacios de más) y el
 * mismo año, también entre los de baja. Solo avisa: hay apellidos repetidos que son
 * personas distintas, así que nunca se bloquea ni se junta.
 */
export function findDuplicates<T extends { id: string; name: string; birth_year: number | null }>(
  rows: T[],
  form: PlayerForm,
  excludeId?: string
): T[] {
  const name = sameName(form.name);
  const year = form.birthYear.trim() ? Number(form.birthYear.trim()) : null;
  return rows.filter((r) => r.id !== excludeId && r.birth_year === year && sameName(r.name) === name);
}

/** Una fila de `portfolio_changes`, con el nombre de quien la hizo. */
export interface PortfolioChange {
  id: number;
  action: 'create' | 'update' | 'deactivate' | 'reactivate';
  changes: Record<string, { old: unknown; new: unknown }>;
  actorName: string | null;
  createdAt: string;
}

const FIELD_LABEL: Record<string, string> = {
  name: 'Nombre',
  birth_year: 'Año',
  owner_club: 'Club',
  situation: 'Situación',
  loaned_to: 'Cedido a',
  position: 'Demarcación',
  category_id: 'Categoría',
  photo_url: 'Foto',
  division: 'División',
  deactivation_reason: 'Motivo',
};

const SITUATION_LABEL: Record<string, string> = { loaned: 'Cedido', pending: 'Movimiento pendiente' };

function valueLabel(field: string, value: unknown, categories: PortfolioCategory[]): string {
  if (field === 'situation') return value ? (SITUATION_LABEL[String(value)] ?? String(value)) : 'Ninguna';
  if (field === 'photo_url') return value ? 'con foto' : 'sin foto';
  // Sin destino no es un dato que falte: la cesión se acabó.
  if (field === 'loaned_to' && !value) return '—';
  if (value === null || value === undefined || value === '') return 'sin confirmar';
  if (field === 'position') return POSITION_LABEL[value as Position] ?? String(value);
  if (field === 'category_id') return categories.find((c) => c.id === value)?.name ?? String(value);
  return String(value);
}

/**
 * El historial en llano: un título y una línea por dato. El alta no detalla nada (la
 * ficha ya enseña lo que tiene); la baja dice su motivo. `creative_player_id` no se
 * enseña: es un enlace interno.
 */
export function describeChange(
  change: PortfolioChange,
  categories: PortfolioCategory[]
): { title: string; lines: string[] } {
  if (change.action === 'create') return { title: 'Alta', lines: [] };
  if (change.action === 'reactivate') return { title: 'Recuperado', lines: [] };
  if (change.action === 'deactivate') {
    const reason = change.changes.deactivation_reason?.new;
    return { title: 'Baja', lines: reason ? [`Motivo: ${String(reason)}`] : [] };
  }
  const lines = Object.entries(change.changes)
    .filter(([field]) => FIELD_LABEL[field])
    .map(
      ([field, { old, new: next }]) =>
        `${FIELD_LABEL[field]}: ${valueLabel(field, old, categories)} → ${valueLabel(field, next, categories)}`
    );
  return { title: 'Cambios', lines };
}

/** Un jugador de baja, con cuándo y por qué salió. */
export interface InactivePlayer extends PortfolioPlayer {
  deactivatedAt: string;
  deactivationReason: string;
}

/**
 * Dónde está ahora un jugador que se estaba mirando: puede que otra persona lo haya dado
 * de baja mientras tanto. Quien no recibe la lista de bajas lo ve como `gone`.
 */
export function playerPresence(
  id: string,
  players: PortfolioPlayer[],
  inactive: InactivePlayer[]
): 'active' | 'inactive' | 'gone' {
  if (players.some((p) => p.id === id)) return 'active';
  return inactive.some((p) => p.id === id) ? 'inactive' : 'gone';
}

export function toInactivePlayer(
  row: PortfolioPlayerRow & { deactivated_at: string; deactivation_reason: string }
): InactivePlayer {
  return {
    ...toPortfolioPlayer(row),
    deactivatedAt: row.deactivated_at,
    deactivationReason: row.deactivation_reason,
  };
}

/**
 * El error de la base, en llano. El de la baja sin permiso lo escribe el trigger de
 * la 051 (con el texto de la 058) pensando en quien lo lee, así que se enseña tal cual.
 */
export function portfolioErrorMessage(error: { code?: string; message?: string }): string {
  if (error.code === '42501') {
    // «Solo un responsable…» desde la 058; antes, «Solo un director…».
    return /^Solo un (responsable|director)\b/.test(error.message ?? '')
      ? `${error.message}.`
      : 'No tienes permiso para cambiar la cartera.';
  }
  if (error.code === '23514' || error.code === '23502' || error.code === '23503') {
    return 'Algún dato no es válido. Revisa el formulario.';
  }
  return 'No se ha podido guardar. Inténtalo de nuevo.';
}

