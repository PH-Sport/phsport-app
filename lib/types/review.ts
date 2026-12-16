/** Lo que devuelven las rutas del feed de revisión (migración 056). */

import type { Design } from './design';
import type { AcceptedMime, ReviewReason, ReviewStatus, ReviewVerdict } from '@/lib/utils/review';

export interface ReviewVote {
  reviewer_id: string;
  reviewer_name: string;
  reviewer_avatar: string | null;
  verdict: ReviewVerdict;
  reasons: ReviewReason[];
  note: string | null;
  updated_at: string;
}

export interface ReviewVersion {
  id: string;
  version: number;
  mime_type: AcceptedMime;
  width: number | null;
  height: number | null;
  size_bytes: number | null;
  created_at: string;
  uploaded_by: string | null;
  /** Enlaces firmados de una hora; nulos en versiones antiguas, que no se enseñan. */
  preview_url: string | null;
  original_url: string | null;
}

export type ReviewDesign = Pick<
  Design,
  'id' | 'title' | 'player' | 'type' | 'match_home' | 'match_away' | 'details' | 'deadline_at' | 'designer_id'
> & { review_status: ReviewStatus | null };

export interface ReviewFeedItem {
  design: ReviewDesign;
  designer_name: string | null;
  designer_avatar: string | null;
  version: ReviewVersion;
  /** Opiniones sobre esta versión. */
  votes: ReviewVote[];
}

/** GET /api/review */
export interface ReviewFeedResponse {
  feed: ReviewFeedItem[];
  /** Los que esperan revisión, ya tienen tu opinión y esperan a que alguien los cierre. */
  waiting_on_others: number;
}

/** GET /api/designs/:id/review */
export interface DesignReviewResponse {
  review_status: ReviewStatus | null;
  approved_by_name: string | null;
  approved_at: string | null;
  /** De la más nueva a la más vieja; solo la primera lleva enlaces. */
  versions: ReviewVersion[];
  /** Opiniones sobre la última versión. */
  votes: ReviewVote[];
}
