import { NextResponse } from 'next/server';
import { logger } from '@/lib/utils/logger';
import { createClient } from '@/lib/supabase/server';
import { weekFiltersSchema } from '@/lib/api/schemas';
import { designSearchTerm, SEARCH_LIMIT } from '@/lib/utils/design-list';
import { endOfDayInTeamZone, startOfDayInTeamZone } from '@/lib/utils/week';
import {
  validationErrorResponse,
  internalErrorResponse,
  unauthorizedResponse,
} from '@/lib/api/errors';

export async function GET(request: Request) {
  const reqId = crypto.randomUUID();
  const { searchParams } = new URL(request.url);

  const parsed = weekFiltersSchema.safeParse({
    weekStart: searchParams.get('weekStart') ?? undefined,
    weekEnd: searchParams.get('weekEnd') ?? undefined,
    q: searchParams.get('q') ?? undefined,
    status: searchParams.get('status') ?? undefined,
    designerId: searchParams.get('designerId') ?? undefined,
    formerDesignerId: searchParams.get('formerDesignerId') ?? undefined,
  });

  if (!parsed.success) return validationErrorResponse(parsed.error, reqId);
  const filters = parsed.data;

  const supabase = await createClient();
  const { data, error: userError } = await supabase.auth.getUser();
  if (userError || !data.user) return unauthorizedResponse();

  let query = supabase.from('designs').select('*');

  // Un `q` vacío o que se queda en nada al limpiarlo no es una búsqueda: si viene
  // la semana, se devuelve la semana.
  const term = filters.q !== undefined ? designSearchTerm(filters.q) : null;
  if (term) {
    // Búsqueda en todas las fechas: título, jugador y los dos equipos. Lo más
    // reciente primero y con tope, que la base tiene años de diseños.
    const like = `"%${term}%"`;
    query = query
      .or(`title.ilike.${like},player.ilike.${like},match_home.ilike.${like},match_away.ilike.${like}`)
      .order('deadline_at', { ascending: false })
      .limit(SEARCH_LIMIT);
  } else if (filters.weekStart && filters.weekEnd) {
    // Los días se cortan con la hora de España, no con la del servidor (F2.5).
    query = query
      .gte('deadline_at', startOfDayInTeamZone(filters.weekStart).toISOString())
      .lte('deadline_at', endOfDayInTeamZone(filters.weekEnd).toISOString());
  }

  if (filters.status) query = query.eq('status', filters.status);
  if (filters.designerId) query = query.eq('designer_id', filters.designerId);
  if (filters.formerDesignerId)
    query = query.eq('former_designer_id', filters.formerDesignerId).is('designer_id', null);

  const { data: items, error } = await query;

  if (error) {
    logger.serverError('[API designs GET] Supabase error', { reqId, error });
    return internalErrorResponse(error, 'designs GET', reqId);
  }

  return NextResponse.json({ items: items ?? [], count: items?.length ?? 0 });
}
