import { NextResponse } from 'next/server';
import { createClient } from '@/lib/supabase/server';
import { createReviewSchema } from '@/lib/api/schemas';
import { loadAccess } from '@/lib/api/access';
import {
  validationErrorResponse,
  internalErrorResponse,
  unauthorizedResponse,
  notFoundResponse,
  conflictFromDbError,
} from '@/lib/api/errors';
import {
  REVIEW_REFUSAL_MESSAGES,
  afterDecision,
  decideReview,
  latestVersion,
} from '@/lib/utils/review';
import {
  REVIEW_COLUMNS,
  VERSION_COLUMNS,
  firstPerson,
  signVersions,
  toVersion,
  toVote,
  type RawReview,
  type RawVersion,
} from '@/lib/services/designs/review';
import type { DesignReviewResponse } from '@/lib/types/review';

/** La revisión de un diseño, para su ficha: versiones, opiniones y quién lo aprobó. */
export async function GET(
  _request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const reqId = crypto.randomUUID();
  const { id } = await params;

  const supabase = await createClient();
  const { data: { user }, error: userError } = await supabase.auth.getUser();
  if (userError || !user) return unauthorizedResponse();

  const { data: design, error: designError } = await supabase
    .from('designs')
    .select('review_status, approved_at, approver:profiles!designs_reviewed_by_fkey(display_name, avatar_url)')
    .eq('id', id)
    .single();
  if (designError || !design) return notFoundResponse('Diseño');

  const { data: rawVersions, error: versionsError } = await supabase
    .from('design_versions')
    .select(VERSION_COLUMNS)
    .eq('design_id', id)
    .order('version', { ascending: false });
  if (versionsError) return internalErrorResponse(versionsError, 'versions read', reqId);

  const versions = (rawVersions ?? []) as RawVersion[];
  const latest = versions[0] ?? null;

  let votes: RawReview[] = [];
  if (latest) {
    const { data, error } = await supabase
      .from('design_reviews')
      .select(REVIEW_COLUMNS)
      .eq('version_id', latest.id)
      .order('updated_at', { ascending: true });
    if (error) return internalErrorResponse(error, 'reviews read', reqId);
    votes = (data ?? []) as unknown as RawReview[];
  }

  const urls = await signVersions(supabase, latest ? [latest] : []);
  const body: DesignReviewResponse = {
    review_status: design.review_status,
    approved_by_name: firstPerson(design.approver)?.display_name ?? null,
    approved_at: design.approved_at,
    versions: versions.map((v) => toVersion(v, urls.get(v.id))),
    votes: votes.map(toVote),
  };
  return NextResponse.json(body);
}

/**
 * Una opinión sobre la última versión: visto bueno o pedir cambios, con motivo
 * opcional. Si cambia el estado del diseño (lo aprueba un responsable o alguien
 * pide cambios), lo apunta; el aviso al diseñador lo manda la base.
 */
export async function POST(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const reqId = crypto.randomUUID();
  const { id } = await params;

  const rawBody = await request.json().catch(() => ({}));
  const parsed = createReviewSchema.safeParse(rawBody);
  if (!parsed.success) return validationErrorResponse(parsed.error, reqId);
  const input = parsed.data;

  const supabase = await createClient();
  const { data: { user }, error: userError } = await supabase.auth.getUser();
  if (userError || !user) return unauthorizedResponse();

  const { data: design, error: designError } = await supabase
    .from('designs')
    .select('id, review_status, designer_id')
    .eq('id', id)
    .single();
  if (designError || !design) return notFoundResponse('Diseño');

  const { data: versions, error: versionsError } = await supabase
    .from('design_versions')
    .select('id, version, uploaded_by')
    .eq('design_id', id);
  if (versionsError) return internalErrorResponse(versionsError, 'versions read', reqId);
  const latest = latestVersion(versions ?? []);

  const access = await loadAccess(supabase, user.id);
  const decision = decideReview({
    status: design.review_status,
    verdict: input.verdict,
    canApprove: access.can('aprobar_disenos'),
    isAuthor: design.designer_id === user.id || latest?.uploaded_by === user.id,
    isLatestVersion: latest?.id === input.version_id,
  });
  if ('reason' in decision) {
    return NextResponse.json({ error: REVIEW_REFUSAL_MESSAGES[decision.reason] }, { status: 409 });
  }

  const now = new Date();
  const note = input.note?.trim() ? input.note.trim() : null;
  const { error: voteError } = await supabase.from('design_reviews').upsert(
    {
      design_id: id,
      version_id: input.version_id,
      reviewer_id: user.id,
      verdict: input.verdict,
      // Al dar el visto bueno no hay motivos que apuntar, aunque lleguen.
      reasons: input.verdict === 'changes' ? (input.reasons ?? []) : [],
      note,
      updated_at: now.toISOString(),
    },
    { onConflict: 'version_id,reviewer_id' }
  );
  if (voteError) return internalErrorResponse(voteError, 'review upsert', reqId);

  if (decision.status !== 'pending') {
    // Solo si sigue esperando: si otro lo ha cerrado entre medias, manda el primero
    // y se dice, en vez de contestar «aprobado» sobre algo que quedó en cambios.
    const { data: changed, error: updateError } = await supabase
      .from('designs')
      .update(afterDecision(decision.status, user.id, now))
      .eq('id', id)
      .eq('review_status', 'pending')
      .select('id');
    const guard = conflictFromDbError(updateError);
    if (guard) return guard;
    if (updateError) return internalErrorResponse(updateError, 'design after review', reqId);
    if (!changed || changed.length === 0) {
      return NextResponse.json(
        { error: 'Alguien lo ha cerrado mientras lo revisabas. Tu opinión queda apuntada.' },
        { status: 409 }
      );
    }
  }

  return NextResponse.json({ review_status: decision.status });
}
