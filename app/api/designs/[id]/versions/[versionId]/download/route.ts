import { NextResponse } from 'next/server';
import { createClient } from '@/lib/supabase/server';
import { internalErrorResponse, unauthorizedResponse, notFoundResponse } from '@/lib/api/errors';
import { downloadName } from '@/lib/utils/review';
import { REVIEW_BUCKET } from '@/lib/services/designs/review';

/**
 * Descarga el original de una versión, con un nombre que se entiende
 * («Jugador - Título v2.jpg»). Redirige a un enlace firmado de un minuto: basta
 * para empezar la descarga y no sirve de nada si se comparte.
 */
export async function GET(
  _request: Request,
  { params }: { params: Promise<{ id: string; versionId: string }> }
) {
  const reqId = crypto.randomUUID();
  const { id, versionId } = await params;

  const supabase = await createClient();
  const { data: { user }, error: userError } = await supabase.auth.getUser();
  if (userError || !user) return unauthorizedResponse();

  const { data: version } = await supabase
    .from('design_versions')
    .select('version, storage_path, mime_type, design:designs(player, title)')
    .eq('id', versionId)
    .eq('design_id', id)
    .maybeSingle();
  if (!version) return notFoundResponse('Versión');

  const design = Array.isArray(version.design) ? version.design[0] : version.design;
  const { data: signed, error } = await supabase.storage
    .from(REVIEW_BUCKET)
    .createSignedUrl(version.storage_path, 60, {
      download: downloadName(design ?? {}, version.version, version.mime_type),
    });
  if (error || !signed) return internalErrorResponse(error, 'sign download', reqId);

  return NextResponse.redirect(signed.signedUrl);
}
