'use client';

/**
 * Las dos acciones del feed de revisión que escriben: subir una versión y opinar.
 * Lanzan un Error con el mensaje del servidor, ya en castellano, para el toast.
 */

import { createClient } from '@/lib/supabase/client';
import { logger } from '@/lib/utils/logger';
import { makeReviewPreview } from '@/lib/utils/image';
import {
  storagePaths,
  uploadProblem,
  type AcceptedMime,
  type ReviewReason,
  type ReviewStatus,
  type ReviewVerdict,
} from '@/lib/utils/review';

const BUCKET = 'revision';

async function errorFrom(response: Response, fallback: string): Promise<Error> {
  const body = (await response.json().catch(() => ({}))) as { error?: string };
  return new Error(body.error || fallback);
}

/**
 * Sube una versión: el original tal cual y una vista previa ligera, directos al
 * cubo desde el navegador, y luego la apunta en el servidor. Si el servidor la
 * rechaza, borra lo subido para no dejar archivos huérfanos.
 */
export async function uploadDesignVersion(designId: string, file: File): Promise<void> {
  const problem = uploadProblem(file);
  if (problem) throw new Error(problem);

  const mime = file.type as AcceptedMime;
  const versionId = crypto.randomUUID();
  const paths = storagePaths(designId, versionId, mime);
  const preview = await makeReviewPreview(file).catch(() => {
    throw new Error('No se ha podido leer la imagen. ¿Está dañada?');
  });

  const bucket = createClient().storage.from(BUCKET);
  const [original, small] = await Promise.all([
    bucket.upload(paths.original, file, { contentType: mime, upsert: false }),
    bucket.upload(paths.preview, preview.blob, { contentType: 'image/jpeg', upsert: false }),
  ]);
  if (original.error || small.error) {
    await bucket.remove([paths.original, paths.preview]);
    throw new Error('No se ha podido subir la imagen. Revisa la conexión.');
  }

  const response = await fetch(`/api/designs/${designId}/versions`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      version_id: versionId,
      storage_path: paths.original,
      preview_path: paths.preview,
      mime_type: mime,
      size_bytes: file.size,
      width: preview.width,
      height: preview.height,
    }),
  });
  if (!response.ok) {
    await bucket.remove([paths.original, paths.preview]);
    throw await errorFrom(response, 'No se ha podido guardar la versión');
  }
}

/** Una opinión sobre la última versión. Devuelve en qué estado queda el diseño. */
export async function submitReview(
  designId: string,
  input: { version_id: string; verdict: ReviewVerdict; reasons?: ReviewReason[]; note?: string | null }
): Promise<ReviewStatus> {
  const response = await fetch(`/api/designs/${designId}/reviews`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(input),
  });
  if (!response.ok) throw await errorFrom(response, 'No se ha podido guardar tu revisión');
  const body = (await response.json()) as { review_status: ReviewStatus };
  return body.review_status;
}

/**
 * Apunta hasta dónde has visto el feed: de lo que ya has visto no se te recuerda (063). Si
 * falla no se dice nada: lo peor que pasa es un recordatorio de más.
 */
export async function markReviewFeedSeen(until: string): Promise<void> {
  const { error } = await createClient().rpc('mark_review_feed_seen', { p_until: until });
  if (error) logger.error('No se ha podido apuntar la visita al feed:', error);
}
