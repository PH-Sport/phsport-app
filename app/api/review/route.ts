import { NextResponse } from 'next/server';
import { createClient } from '@/lib/supabase/server';
import { internalErrorResponse, unauthorizedResponse } from '@/lib/api/errors';
import { isInFeedOf, latestVersion, sortFeed, type ReviewStatus } from '@/lib/utils/review';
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
import type { ReviewDesign, ReviewFeedItem, ReviewFeedResponse } from '@/lib/types/review';

interface RawDesign extends ReviewDesign {
  designer: { display_name: string | null; avatar_url: string | null } | null;
}

/**
 * El feed de quien llama: lo que espera revisión, no es suyo y aún no tiene su
 * opinión, de lo que más lleva esperando a lo último. Solo se firman los enlaces
 * de las versiones que salen.
 */
export async function GET() {
  const reqId = crypto.randomUUID();
  const supabase = await createClient();
  const { data: { user }, error: userError } = await supabase.auth.getUser();
  if (userError || !user) return unauthorizedResponse();

  const { data: rawDesigns, error: designsError } = await supabase
    .from('designs')
    .select(
      'id, title, player, type, match_home, match_away, details, deadline_at, designer_id, review_status, designer:profiles!designs_designer_id_fkey(display_name, avatar_url)'
    )
    .eq('review_status', 'pending');
  if (designsError) return internalErrorResponse(designsError, 'feed designs', reqId);

  const designs = (rawDesigns ?? []) as unknown as RawDesign[];
  const empty: ReviewFeedResponse = { feed: [], waiting_on_others: 0 };
  if (designs.length === 0) return NextResponse.json(empty);

  const ids = designs.map((d) => d.id);
  const [versionsRes, reviewsRes] = await Promise.all([
    supabase.from('design_versions').select(VERSION_COLUMNS).in('design_id', ids),
    supabase.from('design_reviews').select(REVIEW_COLUMNS).in('design_id', ids),
  ]);
  if (versionsRes.error) return internalErrorResponse(versionsRes.error, 'feed versions', reqId);
  if (reviewsRes.error) return internalErrorResponse(reviewsRes.error, 'feed reviews', reqId);

  const versions = (versionsRes.data ?? []) as RawVersion[];
  const reviews = (reviewsRes.data ?? []) as unknown as RawReview[];

  const candidates = designs.map((d) => {
    const latest = latestVersion(versions.filter((v) => v.design_id === d.id));
    return {
      design: d,
      review_status: d.review_status as ReviewStatus | null,
      designer_id: d.designer_id,
      latest,
      reviews: reviews.filter((r) => r.design_id === d.id),
    };
  });

  const mine = sortFeed(candidates.filter((c) => isInFeedOf(c, user.id)));
  const waitingOnOthers = candidates.filter(
    (c) => c.latest && c.reviews.some((r) => r.version_id === c.latest!.id && r.reviewer_id === user.id)
  ).length;

  const urls = await signVersions(
    supabase,
    mine.map((c) => c.latest!)
  );

  const feed: ReviewFeedItem[] = mine.map(({ design, latest, reviews: designReviews }) => {
    const designer = firstPerson(design.designer);
    return {
      design: {
        id: design.id,
        title: design.title,
        player: design.player,
        type: design.type,
        match_home: design.match_home,
        match_away: design.match_away,
        details: design.details,
        deadline_at: design.deadline_at,
        designer_id: design.designer_id,
        review_status: design.review_status,
      },
      designer_name: designer?.display_name ?? null,
      designer_avatar: designer?.avatar_url ?? null,
      version: toVersion(latest!, urls.get(latest!.id)),
      votes: designReviews.filter((r) => r.version_id === latest!.id).map(toVote),
    };
  });

  const body: ReviewFeedResponse = { feed, waiting_on_others: waitingOnOthers };
  return NextResponse.json(body);
}
