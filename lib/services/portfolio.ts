import { createClient } from '@/lib/supabase/client';
import { portfolioErrorMessage, type PlayerWrite } from '@/lib/utils/campograma';

/**
 * Escribir en la cartera. Va directo a la base, sin ruta de servidor: quién puede
 * hacer qué, las fechas y el autor de la baja y el historial ya los deciden la RLS y
 * los triggers de la migración 051. El mensaje de error sale en llano.
 */
export class PortfolioWriteError extends Error {}

/**
 * Sin permiso, un UPDATE no falla: la RLS lo deja en cero filas. Por eso se pide la
 * fila de vuelta, y que no llegue también es un error.
 */
async function writeOne(
  query: PromiseLike<{ data: { id: string }[] | null; error: { code?: string; message?: string } | null }>
): Promise<string> {
  const { data, error } = await query;
  if (error) throw new PortfolioWriteError(portfolioErrorMessage(error));
  const id = data?.[0]?.id;
  if (!id) throw new PortfolioWriteError('No tienes permiso para cambiar la cartera.');
  return id;
}

export function createPlayer(write: PlayerWrite): Promise<string> {
  return writeOne(createClient().from('portfolio_players').insert(write).select('id'));
}

export function updatePlayer(id: string, write: PlayerWrite): Promise<string> {
  return writeOne(createClient().from('portfolio_players').update(write).eq('id', id).select('id'));
}

/** La fecha y el autor los pone la base: aquí solo cuenta que hay baja y su motivo. */
export function deactivatePlayer(id: string, reason: string): Promise<string> {
  return writeOne(
    createClient()
      .from('portfolio_players')
      .update({ deactivated_at: new Date().toISOString(), deactivation_reason: reason.trim() })
      .eq('id', id)
      .select('id')
  );
}

export function reactivatePlayer(id: string): Promise<string> {
  return writeOne(
    createClient()
      .from('portfolio_players')
      .update({ deactivated_at: null, deactivation_reason: null })
      .eq('id', id)
      .select('id')
  );
}

/** Para el aviso de duplicado: todos, también los de baja, solo con lo que hace falta. */
export async function listPlayerNames(): Promise<{ id: string; name: string; birth_year: number | null }[]> {
  const { data, error } = await createClient().from('portfolio_players').select('id, name, birth_year');
  if (error) throw new PortfolioWriteError(portfolioErrorMessage(error));
  return data ?? [];
}
