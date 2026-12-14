import { createClient } from '@/lib/supabase/client';
import {
  marketErrorMessage,
  type ClubWrite,
  type MarketPlayerWrite,
  type NeedStatus,
  type NeedWrite,
  type OfferTarget,
  type PhAddWrite,
  type PhNoteWrite,
} from '@/lib/utils/mercado';

/**
 * Escribir en el Mercado. Va directo a la base, sin ruta de servidor, como la
 * cartera (`portfolio.ts`): quién puede lo decide la RLS de la 058 y la 059 (`editar_mercado`)
 * y el autor y las fechas los pone la base, así que aquí no se mandan nunca.
 *
 * No revalida: la app usa una caché de SWR propia (`SWRProvider`) y el `mutate`
 * global de SWR no llega a ella. Quien llama revalida con `useSWRConfig().mutate`
 * y `MARKET_KEY`, como el panel del campograma tras escribir en la cartera.
 */
export class MarketWriteError extends Error {
  /** El código de Postgres, si lo hubo: con 23505 quien llama sabe que ya estaba. */
  readonly code: string | undefined;
  constructor(message: string, code?: string) {
    super(message);
    this.code = code;
  }
}

/**
 * Sin permiso, un UPDATE o un DELETE no falla: la RLS lo deja en cero filas. Por eso
 * se pide la fila de vuelta, también al borrar, y que no llegue es un error.
 *
 * Cero filas también es lo que da una fila que otra persona acaba de borrar, y desde
 * aquí no se distingue de la falta de permiso. El aviso no culpa al permiso: quien lo
 * tiene y choca con un borrado no debe creer que se lo han quitado (Minor 2 de la
 * revisión final). La recarga de después enseña cuál de las dos era.
 */
const ZERO_ROWS =
  'No se ha podido guardar: puede que otra persona lo haya cambiado o borrado, o que no tengas permiso.';

async function writeOne(
  query: PromiseLike<{ data: { id: string }[] | null; error: { code?: string; message?: string } | null }>
): Promise<string> {
  const { data, error } = await query;
  if (error) throw new MarketWriteError(marketErrorMessage(error), error.code);
  const id = data?.[0]?.id;
  if (!id) throw new MarketWriteError(ZERO_ROWS);
  return id;
}

const db = () => createClient();

export function createClub(write: ClubWrite): Promise<string> {
  return writeOne(db().from('market_clubs').insert(write).select('id'));
}

/**
 * Solo lo que cambia (`changedFields`): lo que no se ha tocado en el formulario puede
 * haberlo guardado otro mientras tanto. Lo mismo al editar una necesidad o un jugador de
 * fuera. Quien llama no manda nunca una fila vacía: sin cambios, no escribe.
 */
export function updateClub(id: string, write: Partial<ClubWrite>): Promise<string> {
  return writeOne(db().from('market_clubs').update(write).eq('id', id).select('id'));
}

/** La base borra con él sus necesidades y sus ofrecimientos (on delete cascade). */
export function deleteClub(id: string): Promise<string> {
  return writeOne(db().from('market_clubs').delete().eq('id', id).select('id'));
}

/**
 * `sortOrder` solo al dar de alta: al editar, la necesidad se queda donde estaba. Una
 * necesidad nueva siempre está abierta.
 */
export function createNeed(write: NeedWrite, sortOrder: number): Promise<string> {
  return writeOne(
    db()
      .from('market_needs')
      .insert({ ...write, status: 'open', sort_order: sortOrder })
      .select('id')
  );
}

/** Sin el estado (ver `NeedForm`), y solo lo que cambia: editar no cubre ni reabre. */
export function updateNeed(id: string, write: Partial<NeedWrite>): Promise<string> {
  return writeOne(db().from('market_needs').update(write).eq('id', id).select('id'));
}

/** Solo el estado: lo demás de la necesidad puede haberlo cambiado otro desde que se cargó. */
export function setNeedStatus(id: string, status: NeedStatus): Promise<string> {
  return writeOne(db().from('market_needs').update({ status }).eq('id', id).select('id'));
}

export function deleteNeed(id: string): Promise<string> {
  return writeOne(db().from('market_needs').delete().eq('id', id).select('id'));
}

export function createMarketPlayer(write: MarketPlayerWrite): Promise<string> {
  return writeOne(db().from('market_players').insert(write).select('id'));
}

/** Solo lo que cambia, como `updateClub`. */
export function updateMarketPlayer(id: string, write: Partial<MarketPlayerWrite>): Promise<string> {
  return writeOne(db().from('market_players').update(write).eq('id', id).select('id'));
}

export function deleteMarketPlayer(id: string): Promise<string> {
  return writeOne(db().from('market_players').delete().eq('id', id).select('id'));
}

/**
 * Un INSERT normal, nunca un upsert: `market_offers` no tiene UPDATE (058) y un
 * `on conflict do update` fallaría con 42501. Repetir el mismo jugador da 23505.
 */
export function addOffer(needId: string, target: OfferTarget): Promise<string> {
  const player =
    target.kind === 'ph' ? { portfolio_player_id: target.playerId } : { market_player_id: target.playerId };
  return writeOne(
    db()
      .from('market_offers')
      .insert({ need_id: needId, ...player })
      .select('id')
  );
}

export function removeOffer(id: string): Promise<string> {
  return writeOne(db().from('market_offers').delete().eq('id', id).select('id'));
}

/**
 * Poner a un jugador de PH en el mercado. Uno por jugador: si ya estaba, la base da
 * 23505 («Ya estaba apuntado.»).
 */
export function addPhPlayer(write: PhAddWrite): Promise<string> {
  return writeOne(db().from('market_ph_players').insert(write).select('id'));
}

/** Solo la nota: el jugador de una entrada no cambia. */
export function updatePhPlayerNote(id: string, write: PhNoteWrite): Promise<string> {
  return writeOne(db().from('market_ph_players').update(write).eq('id', id).select('id'));
}

/**
 * Quitarlo del mercado borra la entrada y su nota. Lo que ya se le ofreció se queda:
 * `market_offers` no depende de esta tabla (059).
 */
export function removePhPlayer(id: string): Promise<string> {
  return writeOne(db().from('market_ph_players').delete().eq('id', id).select('id'));
}
