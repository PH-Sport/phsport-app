/**
 * Feed de revisión — la lógica pura: quién puede opinar, qué pasa con cada
 * opinión, qué ve cada cual en su feed y cómo se nombran los archivos. La usan
 * las rutas de servidor y las pantallas; aquí viven sus pruebas.
 *
 * Reglas (Mario, 2026-11-30):
 * - Lo da por aprobado quien tenga `aprobar_disenos` (el gestor de creativo).
 *   El visto bueno de los demás queda apuntado, pero no lo cierra.
 * - Un «pedir cambios» de cualquiera lo devuelve al diseñador.
 * - El motivo de los cambios es opcional.
 * - Subir a revisión cuenta como entregado: el plazo es del diseñador, y lo que
 *   se tarde en revisar no debe contar en su contra.
 *
 * Y del 2026-12-31:
 * - Cualquier diseñador puede entregar sin revisión: sabe qué debe revisarse y qué no.
 * - Para quien mira hay cuatro estados: Pendiente, En revisión, Cambios pedidos y
 *   Entregado. Aprobado es Entregado; quién lo aprobó lo cuenta la ficha.
 */

import { getDesignContext, type DesignStatus, type DesignType } from '@/lib/types/design';

export const REVIEW_REASONS = ['dato', 'cara', 'colores'] as const;
export type ReviewReason = (typeof REVIEW_REASONS)[number];

export const REVIEW_REASON_LABELS: Record<ReviewReason, string> = {
  dato: 'Dato erróneo',
  cara: 'Caras',
  colores: 'Colores',
};

export type ReviewVerdict = 'approve' | 'changes';
export type ReviewStatus = 'pending' | 'changes' | 'approved';

export const REVIEW_STATUS_LABELS: Record<ReviewStatus, string> = {
  pending: 'En revisión',
  changes: 'Cambios pedidos',
  approved: 'Entregado',
};

/** El rótulo del estado, también cuando aún no se ha subido nada. */
export function reviewStatusLabel(status: ReviewStatus | null | undefined): string {
  return status ? REVIEW_STATUS_LABELS[status] : 'Sin subir';
}

/**
 * La etiqueta única de estado de la ficha de un diseño (2026-12-01): junta la
 * entrega y la revisión, que antes eran dos pastillas. Los tonos son los de Mochi:
 * cambios en rojo, como en el feed, y entregado en oscuro. El acento queda para el
 * botón principal y lo que pide actuar ya (P1.8 de la auditoría de cierre, 2026-12-03).
 */
export type DesignStateVariant = 'surface' | 'solid' | 'accent' | 'danger';

export function designStateBadge(
  status: DesignStatus,
  review: ReviewStatus | null | undefined
): { label: string; variant: DesignStateVariant } {
  // Pedir cambios manda siempre: es lo que el diseñador tiene que ver.
  if (review === 'changes') return { label: REVIEW_STATUS_LABELS.changes, variant: 'danger' };
  // Devuelto a pendiente a mano: cuenta el trabajo por hacer, aunque estuviera aprobado.
  if (status === 'BACKLOG') return { label: 'Pendiente', variant: 'surface' };
  if (review === 'pending') return { label: REVIEW_STATUS_LABELS.pending, variant: 'surface' };
  return { label: REVIEW_STATUS_LABELS.approved, variant: 'solid' };
}

/**
 * Si quien mira la ficha puede opinar sobre su última versión: está esperando
 * revisión, no la diseñó ni la subió, y aún no ha votado. La ficha le lleva al feed.
 */
export function canReviewFromSheet(input: {
  status: ReviewStatus | null | undefined;
  hasVersion: boolean;
  userId: string | null | undefined;
  designerId: string | null | undefined;
  uploadedBy: string | null | undefined;
  voterIds: ReadonlyArray<string>;
}): boolean {
  const { status, hasVersion, userId, designerId, uploadedBy, voterIds } = input;
  return (
    status === 'pending' &&
    hasVersion &&
    !!userId &&
    designerId !== userId &&
    uploadedBy !== userId &&
    !voterIds.includes(userId)
  );
}

/**
 * Si le queda entregarlo a quien lo diseña: lo pendiente y lo devuelto con cambios, que
 * sigue constando como entregado.
 */
export function needsDelivery(design: { status: DesignStatus; review_status?: ReviewStatus | null }): boolean {
  return design.status === 'BACKLOG' || design.review_status === 'changes';
}

/**
 * La única acción principal de la ficha según el momento: revisar si te toca, o entregar
 * si queda por entregar. Si no toca nada de eso, no hay acción principal. Que haga falta
 * revisión o no, y subir la imagen, se decide en la ventana de entregar (2026-12-31).
 */
export type PrimaryReviewAction = 'deliver' | 'review' | null;

export function primaryReviewAction(input: {
  designStatus: DesignStatus;
  status: ReviewStatus | null | undefined;
  canReview: boolean;
}): PrimaryReviewAction {
  if (input.canReview) return 'review';
  return needsDelivery({ status: input.designStatus, review_status: input.status }) ? 'deliver' : null;
}

export type ReviewRefusal = 'not_pending' | 'stale_version' | 'own_design';

export type ReviewDecision =
  | { ok: true; status: ReviewStatus }
  | { ok: false; reason: ReviewRefusal };

/** Por qué no se acepta una opinión, dicho para quien la intenta dar. */
export const REVIEW_REFUSAL_MESSAGES: Record<ReviewRefusal, string> = {
  not_pending: 'Este diseño ya no está esperando revisión.',
  stale_version: 'Hay una versión más nueva de este diseño; revisa esa.',
  own_design: 'No puedes revisar tu propio diseño.',
};

/**
 * Qué estado deja una opinión. Solo se opina sobre la última versión de un diseño
 * que espera revisión, y nunca sobre lo propio (ni el diseñador asignado ni quien
 * subió la versión).
 */
export function decideReview(input: {
  status: ReviewStatus | null | undefined;
  verdict: ReviewVerdict;
  canApprove: boolean;
  isAuthor: boolean;
  isLatestVersion: boolean;
}): ReviewDecision {
  if (input.status !== 'pending') return { ok: false, reason: 'not_pending' };
  if (!input.isLatestVersion) return { ok: false, reason: 'stale_version' };
  if (input.isAuthor) return { ok: false, reason: 'own_design' };
  if (input.verdict === 'changes') return { ok: true, status: 'changes' };
  return { ok: true, status: input.canApprove ? 'approved' : 'pending' };
}

/**
 * Lo que cambia en el diseño al subir una versión: vuelve a esperar revisión y
 * cuenta como entregado. Si ya lo estaba, conserva la fecha de la primera
 * entrega: una versión con cambios no la mueve.
 */
export function afterUpload(
  design: { status: DesignStatus; delivered_at?: string | null },
  now: Date
) {
  return {
    review_status: 'pending' as const,
    status: 'DELIVERED' as const,
    delivered_at:
      design.status === 'DELIVERED' && design.delivered_at ? design.delivered_at : now.toISOString(),
    reviewed_by: null,
    approved_at: null,
  };
}

/**
 * En qué queda la revisión al entregar sin pedirla: lo que esperaba o tenía cambios
 * pedidos deja de tenerlos, o seguiría en el feed y diría «Cambios pedidos». Lo aprobado
 * no se toca: ya pasó por ella.
 */
export function reviewAfterDelivery(review: ReviewStatus | null | undefined): ReviewStatus | null {
  return review === 'approved' ? review : null;
}

/** Lo que cambia en el diseño al entregarlo sin revisión. La fecha, como en `afterUpload`. */
export function afterDelivery(
  design: { status: DesignStatus; delivered_at?: string | null; review_status?: ReviewStatus | null },
  now: Date
) {
  return {
    status: 'DELIVERED' as const,
    delivered_at:
      design.status === 'DELIVERED' && design.delivered_at ? design.delivered_at : now.toISOString(),
    review_status: reviewAfterDelivery(design.review_status),
  };
}

/** El diseño con su estado nuevo, para pintarlo sin esperar a la base. */
export function withStatus<T extends { status: DesignStatus; review_status?: ReviewStatus | null }>(
  design: T,
  status: DesignStatus
): T {
  return status === 'DELIVERED'
    ? { ...design, status, review_status: reviewAfterDelivery(design.review_status) }
    : { ...design, status };
}

/** Lo que cambia en el diseño cuando una opinión mueve su estado. */
export function afterDecision(status: ReviewStatus, reviewerId: string, now: Date) {
  return status === 'approved'
    ? { review_status: status, reviewed_by: reviewerId, approved_at: now.toISOString() }
    : { review_status: status, reviewed_by: null, approved_at: null };
}

/** Lo que va bajo el nombre: el encargo, si el nombre es el del jugador, y el partido o el tipo. */
export function reviewContext(design: {
  title: string;
  player?: string | null;
  type?: DesignType;
  match_home?: string | null;
  match_away?: string | null;
}): string {
  return [design.player?.trim() ? design.title : null, getDesignContext(design)].filter(Boolean).join(' · ');
}

export function nextVersionNumber(versions: ReadonlyArray<{ version: number }>): number {
  return versions.reduce((max, v) => Math.max(max, v.version), 0) + 1;
}

export function latestVersion<T extends { version: number }>(versions: ReadonlyArray<T>): T | null {
  return versions.reduce<T | null>((best, v) => (!best || v.version > best.version ? v : best), null);
}

/** Lo mínimo de un diseño en revisión para decidir si sale en el feed de alguien. */
export interface FeedCandidate {
  review_status: ReviewStatus | null;
  designer_id?: string | null;
  latest: { id: string; uploaded_by: string | null; created_at: string } | null;
  reviews: ReadonlyArray<{ version_id: string; reviewer_id: string }>;
}

/**
 * Es también la regla de `review_queue` en la base (063), que decide los avisos y el
 * número de la pestaña: si cambia una, cambia la otra.
 *
 * Sale en tu feed lo que espera revisión, no es tuyo y aún no has opinado sobre
 * su última versión. Al opinar desaparece de tu feed, aunque siga esperando a
 * que lo cierre un responsable.
 */
export function isInFeedOf(item: FeedCandidate, userId: string): boolean {
  if (item.review_status !== 'pending' || !item.latest) return false;
  if (item.designer_id === userId || item.latest.uploaded_by === userId) return false;
  const latestId = item.latest.id;
  return !item.reviews.some((r) => r.version_id === latestId && r.reviewer_id === userId);
}

/** Primero lo que más lleva esperando. */
export function sortFeed<T extends FeedCandidate>(items: ReadonlyArray<T>): T[] {
  return [...items].sort((a, b) => (a.latest?.created_at ?? '').localeCompare(b.latest?.created_at ?? ''));
}

/**
 * La hora de lo más nuevo que enseña el feed, tal como la da la base: hasta ahí llega lo
 * visto. Con la hora de ahora contaría también algo que llegó mientras se cargaba.
 */
export function newestShown(feed: ReadonlyArray<{ version: { created_at: string } }>): string | null {
  return feed.reduce<string | null>((max, i) => (!max || i.version.created_at > max ? i.version.created_at : max), null);
}

/** El número de la pestaña Revisión. Sin nada por revisar, no hay número. */
export function reviewBadge(count: number | null | undefined): { text: string; label: string } | null {
  if (!count) return null;
  return { text: count > 99 ? '99+' : String(count), label: `${count} por revisar` };
}

// ─── Archivos ──────────────────────────────────────────────────────────────

export const MAX_UPLOAD_BYTES = 50 * 1024 * 1024;
export const ACCEPTED_MIME_TYPES = ['image/jpeg', 'image/png', 'image/webp'] as const;
export type AcceptedMime = (typeof ACCEPTED_MIME_TYPES)[number];

const EXTENSIONS: Record<AcceptedMime, string> = {
  'image/jpeg': 'jpg',
  'image/png': 'png',
  'image/webp': 'webp',
};

export function isAcceptedMime(mime: string): mime is AcceptedMime {
  return (ACCEPTED_MIME_TYPES as readonly string[]).includes(mime);
}

/** Qué impide subir un archivo, o null si se puede. El cubo tiene los mismos límites. */
export function uploadProblem(file: { type: string; size: number }): string | null {
  if (!isAcceptedMime(file.type)) return 'Sube una imagen JPG, PNG o WebP.';
  if (file.size > MAX_UPLOAD_BYTES) return 'La imagen pasa de 50 MB.';
  if (file.size === 0) return 'El archivo está vacío.';
  return null;
}

/** Medidas de la vista previa: el lado largo a `max` como mucho, sin agrandar nunca. */
export function previewSize(width: number, height: number, max = 1600): { width: number; height: number } {
  const longest = Math.max(width, height);
  if (longest <= max) return { width, height };
  const scale = max / longest;
  return { width: Math.round(width * scale), height: Math.round(height * scale) };
}

/** Dónde vive cada archivo de una versión en el cubo `revision`. */
export function storagePaths(designId: string, versionId: string, mime: AcceptedMime) {
  return {
    original: `${designId}/${versionId}.${EXTENSIONS[mime]}`,
    preview: `${designId}/${versionId}-preview.jpg`,
  };
}

/** Comprobación del servidor: las rutas que manda el navegador son las de esa versión. */
export function pathsMatch(
  designId: string,
  versionId: string,
  mime: string,
  paths: { storage_path: string; preview_path: string }
): boolean {
  if (!isAcceptedMime(mime)) return false;
  const expected = storagePaths(designId, versionId, mime);
  return paths.storage_path === expected.original && paths.preview_path === expected.preview;
}

/**
 * Nombre del archivo al descargar el original: «Jugador - Título v2.jpg». Sin
 * caracteres que rompan un nombre de archivo en Windows o macOS.
 */
export function downloadName(design: { player?: string | null; title?: string | null }, version: number, mime: string): string {
  const ext = isAcceptedMime(mime) ? EXTENSIONS[mime] : 'jpg';
  const base = [design.player, design.title]
    .map((s) => (s ?? '').trim())
    .filter(Boolean)
    .join(' - ')
    .replace(/[\\/:*?"<>|]+/g, '')
    .replace(/\s+/g, ' ')
    .trim();
  return `${base || 'diseño'} v${version}.${ext}`;
}

/** Cuántos dieron el visto bueno y cuántos pidieron cambios en una versión. */
export function tallyVotes(reviews: ReadonlyArray<{ verdict: ReviewVerdict }>) {
  return {
    approvals: reviews.filter((r) => r.verdict === 'approve').length,
    changes: reviews.filter((r) => r.verdict === 'changes').length,
  };
}

/**
 * Por qué ha vuelto un diseño, en una línea: los motivos y lo que escribió quien pidió
 * los cambios («Caras · «La foto no es la suya»»). Las dos cosas son opcionales: si no
 * hay ninguna, null.
 */
export function changesNote(
  votes: ReadonlyArray<{ verdict: ReviewVerdict; reasons: readonly ReviewReason[]; note: string | null }>
): string | null {
  const asked = votes.filter((v) => v.verdict === 'changes');
  const reasons = [...new Set(asked.flatMap((v) => v.reasons))].map((r) => REVIEW_REASON_LABELS[r]).join(', ');
  const notes = asked.map((v) => v.note?.trim()).filter(Boolean).map((note) => `«${note}»`);
  return [reasons, ...notes].filter(Boolean).join(' · ') || null;
}

/** Lo que hace falta de una pulsación para decidir si es un atajo de Revisión. */
export interface ReviewKeyPress {
  key: string;
  repeat: boolean;
  altKey: boolean;
  ctrlKey: boolean;
  metaKey: boolean;
  shiftKey: boolean;
  defaultPrevented: boolean;
}

/**
 * Las flechas de Revisión: → aprueba y ← pide cambios, pero solo con una
 * pulsación limpia y con nada abierto encima (`blocked`: un menú, una ventana,
 * un campo de texto). Antes aprobaban desde cualquier sitio, también con la
 * campana abierta o con Alt+→, que es «adelante» en el navegador; y dejando la
 * tecla pulsada se aprobaban nueve en tres segundos, cada uno con su aviso al
 * diseñador (F2.2 y F2.3 de la auditoría del 2026-12-02; Mario decidió el
 * 2026-12-03 que se quedan, protegidas y a la vista).
 */
export function reviewKeyAction(press: ReviewKeyPress, blocked: boolean): ReviewVerdict | null {
  if (blocked || press.defaultPrevented || press.repeat) return null;
  if (press.altKey || press.ctrlKey || press.metaKey || press.shiftKey) return null;
  if (press.key === 'ArrowRight') return 'approve';
  if (press.key === 'ArrowLeft') return 'changes';
  return null;
}
