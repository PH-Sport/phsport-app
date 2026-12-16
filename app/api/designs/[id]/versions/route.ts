import { NextResponse } from 'next/server';
import { createClient } from '@/lib/supabase/server';
import { createVersionSchema } from '@/lib/api/schemas';
import {
  validationErrorResponse,
  internalErrorResponse,
  unauthorizedResponse,
  notFoundResponse,
} from '@/lib/api/errors';
import { afterUpload, nextVersionNumber, pathsMatch } from '@/lib/utils/review';

/**
 * Registra una versión nueva de un diseño y lo pone a esperar revisión.
 *
 * Los archivos ya están en el cubo: el navegador los sube directo, porque Vercel
 * corta los cuerpos de más de 4,5 MB. Aquí solo se comprueba que las rutas son las
 * de esta versión y se apunta. Quién puede lo dice la RLS: todo creativo.
 */
export async function POST(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const reqId = crypto.randomUUID();
  const { id } = await params;

  const rawBody = await request.json().catch(() => ({}));
  const parsed = createVersionSchema.safeParse(rawBody);
  if (!parsed.success) return validationErrorResponse(parsed.error, reqId);
  const input = parsed.data;

  if (!pathsMatch(id, input.version_id, input.mime_type, input)) {
    return NextResponse.json({ error: 'Las rutas del archivo no son de esta versión' }, { status: 400 });
  }

  const supabase = await createClient();
  const { data: { user }, error: userError } = await supabase.auth.getUser();
  if (userError || !user) return unauthorizedResponse();

  const { data: design, error: designError } = await supabase
    .from('designs')
    .select('id, status, delivered_at')
    .eq('id', id)
    .single();
  if (designError || !design) return notFoundResponse('Diseño');

  const { data: versions, error: versionsError } = await supabase
    .from('design_versions')
    .select('version')
    .eq('design_id', id);
  if (versionsError) return internalErrorResponse(versionsError, 'versions read', reqId);

  const { data: version, error: insertError } = await supabase
    .from('design_versions')
    .insert({
      id: input.version_id,
      design_id: id,
      version: nextVersionNumber(versions ?? []),
      storage_path: input.storage_path,
      preview_path: input.preview_path,
      mime_type: input.mime_type,
      size_bytes: input.size_bytes,
      width: input.width,
      height: input.height,
      uploaded_by: user.id,
    })
    .select('id, version')
    .single();

  // Dos subidas a la vez del mismo diseño chocan en el número de versión.
  if (insertError?.code === '23505') {
    return NextResponse.json({ error: 'Otra subida se ha adelantado; vuelve a intentarlo' }, { status: 409 });
  }
  if (insertError || !version) return internalErrorResponse(insertError, 'version insert', reqId);

  const { data: updated, error: updateError } = await supabase
    .from('designs')
    .update(afterUpload(design, new Date()))
    .eq('id', id)
    .select()
    .single();
  if (updateError) return internalErrorResponse(updateError, 'design after upload', reqId);

  return NextResponse.json({ version, design: updated }, { status: 201 });
}
