import { NextResponse } from 'next/server';
import { createClient } from '@/lib/supabase/server';
import { updateStatusSchema } from '@/lib/api/schemas';
import {
  validationErrorResponse,
  internalErrorResponse,
  unauthorizedResponse,
  notFoundResponse,
} from '@/lib/api/errors';
import { DESIGN_STATUS_COPY } from '@/lib/utils/design-status-copy';
import { afterDelivery } from '@/lib/utils/review';

export async function PATCH(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const reqId = crypto.randomUUID();
  const { id } = await params;
  if (!id) return NextResponse.json({ error: 'id requerido' }, { status: 400 });

  const rawBody = await request.json().catch(() => ({}));
  const parsed = updateStatusSchema.safeParse(rawBody);
  if (!parsed.success) return validationErrorResponse(parsed.error, reqId);
  const { status, review_seen: reviewSeen } = parsed.data;

  const supabase = await createClient();
  const { data: { user }, error: userError } = await supabase.auth.getUser();
  if (userError || !user) return unauthorizedResponse();

  const { data: originalDesign, error: originalError } = await supabase
    .from('designs')
    .select('status, delivered_at')
    .eq('id', id)
    .single();

  if (originalError || !originalDesign) return notFoundResponse('Diseño');

  // Cualquier usuario autenticado puede cambiar el estado de cualquier diseño.
  const updateData: Record<string, unknown> = { status };
  if (status === 'DELIVERED') {
    updateData.delivered_at = new Date().toISOString();
  } else if (originalDesign.status === 'DELIVERED') {
    updateData.delivered_at = null;
  }

  // Entregar sin revisión, desde la ventana de entregar: quita la que hubiera, y solo si sigue
  // siendo la que se veía. Si entretanto alguien ha subido o revisado, no se borra: se avisa.
  const skipsReview = status === 'DELIVERED' && reviewSeen !== undefined;
  if (skipsReview) Object.assign(updateData, afterDelivery({ ...originalDesign, review_status: reviewSeen }, new Date()));

  let query = supabase.from('designs').update(updateData).eq('id', id);
  if (skipsReview) query = reviewSeen === null ? query.is('review_status', null) : query.eq('review_status', reviewSeen);
  const { data: updated, error: updateError } = await query.select().maybeSingle();

  if (updateError) return internalErrorResponse(updateError, 'status update', reqId);
  if (!updated) {
    return NextResponse.json({ error: DESIGN_STATUS_COPY.changed }, { status: 409 });
  }
  return NextResponse.json(updated);
}
