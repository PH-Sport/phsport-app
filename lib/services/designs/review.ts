/**
 * Feed de revisión — lo que comparten las rutas de servidor: qué columnas se
 * leen, cómo se firman los enlaces del cubo privado y cómo se dan forma las filas.
 * La lógica que decide está en `lib/utils/review.ts`, que es pura y tiene pruebas.
 */

import type { SupabaseClient } from '@supabase/supabase-js';
import type { ReviewVersion, ReviewVote } from '@/lib/types/review';
import type { AcceptedMime, ReviewReason, ReviewVerdict } from '@/lib/utils/review';

export const REVIEW_BUCKET = 'revision';

/** Una hora: lo que dura de sobra una sesión revisando. */
const SIGNED_URL_TTL = 60 * 60;

export const VERSION_COLUMNS =
  'id, design_id, version, mime_type, width, height, size_bytes, created_at, uploaded_by, storage_path, preview_path';

export const REVIEW_COLUMNS =
  'design_id, version_id, reviewer_id, verdict, reasons, note, updated_at, reviewer:profiles!design_reviews_reviewer_id_fkey(display_name, avatar_url)';

export interface RawVersion {
  id: string;
  design_id: string;
  version: number;
  mime_type: AcceptedMime;
  width: number | null;
  height: number | null;
  size_bytes: number | null;
  created_at: string;
  uploaded_by: string | null;
  storage_path: string;
  preview_path: string;
}

interface PersonRef {
  display_name: string | null;
  avatar_url: string | null;
}

export interface RawReview {
  design_id: string;
  version_id: string;
  reviewer_id: string;
  verdict: ReviewVerdict;
  reasons: ReviewReason[] | null;
  note: string | null;
  updated_at: string;
  // PostgREST devuelve la relación como objeto, pero sin tipos generados puede
  // venir tipada como lista: se aceptan las dos.
  reviewer: PersonRef | PersonRef[] | null;
}

export function firstPerson(ref: PersonRef | PersonRef[] | null | undefined): PersonRef | null {
  if (!ref) return null;
  return Array.isArray(ref) ? (ref[0] ?? null) : ref;
}

export function toVote(r: RawReview): ReviewVote {
  const person = firstPerson(r.reviewer);
  return {
    reviewer_id: r.reviewer_id,
    reviewer_name: person?.display_name ?? 'Alguien',
    reviewer_avatar: person?.avatar_url ?? null,
    verdict: r.verdict,
    reasons: r.reasons ?? [],
    note: r.note,
    updated_at: r.updated_at,
  };
}

/**
 * Firma la vista previa y el original de cada versión en dos peticiones, no en
 * dos por versión. Un enlace que no se pueda firmar se queda en nulo: la pantalla
 * lo enseña como imagen no disponible en vez de romperse.
 */
export async function signVersions(
  supabase: SupabaseClient,
  versions: ReadonlyArray<RawVersion>
): Promise<Map<string, { preview_url: string | null; original_url: string | null }>> {
  const out = new Map<string, { preview_url: string | null; original_url: string | null }>();
  if (versions.length === 0) return out;

  const bucket = supabase.storage.from(REVIEW_BUCKET);
  const [previews, originals] = await Promise.all([
    bucket.createSignedUrls(versions.map((v) => v.preview_path), SIGNED_URL_TTL),
    bucket.createSignedUrls(versions.map((v) => v.storage_path), SIGNED_URL_TTL),
  ]);
  const byPath = (res: typeof previews) =>
    new Map((res.data ?? []).filter((d) => !d.error && d.path).map((d) => [d.path as string, d.signedUrl]));
  const previewByPath = byPath(previews);
  const originalByPath = byPath(originals);

  for (const v of versions) {
    out.set(v.id, {
      preview_url: previewByPath.get(v.preview_path) ?? null,
      original_url: originalByPath.get(v.storage_path) ?? null,
    });
  }
  return out;
}

export function toVersion(
  v: RawVersion,
  urls?: { preview_url: string | null; original_url: string | null }
): ReviewVersion {
  return {
    id: v.id,
    version: v.version,
    mime_type: v.mime_type,
    width: v.width,
    height: v.height,
    size_bytes: v.size_bytes,
    created_at: v.created_at,
    uploaded_by: v.uploaded_by,
    preview_url: urls?.preview_url ?? null,
    original_url: urls?.original_url ?? null,
  };
}
