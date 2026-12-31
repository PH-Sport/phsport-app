import { describe, it, expect } from 'vitest';
import {
  reviewKeyAction,
  canReviewFromSheet,
  changesNote,
  primaryReviewAction,
  designStateBadge,
  afterDecision,
  afterDelivery,
  needsDelivery,
  withStatus,
  afterUpload,
  decideReview,
  downloadName,
  isInFeedOf,
  latestVersion,
  nextVersionNumber,
  pathsMatch,
  previewSize,
  reviewStatusLabel,
  sortFeed,
  storagePaths,
  tallyVotes,
  uploadProblem,
  type FeedCandidate,
  newestShown,
  reviewBadge,
  reviewContext,
} from './review';

const base = { status: 'pending' as const, isAuthor: false, isLatestVersion: true };

describe('changesNote', () => {
  const changes = (reasons: ('dato' | 'cara' | 'colores')[], note: string | null = null) => ({
    verdict: 'changes' as const,
    reasons,
    note,
  });
  it('los motivos y, entre comillas, lo que escribió', () => {
    expect(changesNote([changes(['cara'], 'La foto no es la suya')])).toBe('Caras · «La foto no es la suya»');
    expect(changesNote([changes(['dato', 'colores'])])).toBe('Dato erróneo, Colores');
    expect(changesNote([changes([], ' El dorsal es el 14 ')])).toBe('«El dorsal es el 14»');
  });
  it('sin motivo ni nota no hay nada que decir: son opcionales', () => {
    expect(changesNote([changes([], '  ')])).toBeNull();
    expect(changesNote([])).toBeNull();
  });
  it('los vistos buenos no cuentan, y un motivo repetido se dice una vez', () => {
    const approve = { verdict: 'approve' as const, reasons: [], note: 'Muy bien' };
    expect(changesNote([approve, changes(['cara']), changes(['cara', 'dato'])])).toBe('Caras, Dato erróneo');
  });
});

describe('decideReview', () => {
  it('un responsable que da el visto bueno lo aprueba', () => {
    expect(decideReview({ ...base, verdict: 'approve', canApprove: true })).toEqual({ ok: true, status: 'approved' });
  });
  it('el visto bueno de quien no puede aprobar queda apuntado, pero sigue esperando', () => {
    expect(decideReview({ ...base, verdict: 'approve', canApprove: false })).toEqual({ ok: true, status: 'pending' });
  });
  it('un «pedir cambios» de cualquiera lo devuelve al diseñador', () => {
    expect(decideReview({ ...base, verdict: 'changes', canApprove: false })).toEqual({ ok: true, status: 'changes' });
    expect(decideReview({ ...base, verdict: 'changes', canApprove: true })).toEqual({ ok: true, status: 'changes' });
  });
  it('no se opina sobre lo que ya no espera revisión', () => {
    for (const status of ['approved', 'changes', null] as const) {
      expect(decideReview({ ...base, status, verdict: 'approve', canApprove: true })).toEqual({
        ok: false,
        reason: 'not_pending',
      });
    }
  });
  it('no se opina sobre una versión vieja', () => {
    expect(decideReview({ ...base, isLatestVersion: false, verdict: 'approve', canApprove: true })).toEqual({
      ok: false,
      reason: 'stale_version',
    });
  });
  it('nadie se revisa a sí mismo, ni siquiera un responsable', () => {
    expect(decideReview({ ...base, isAuthor: true, verdict: 'approve', canApprove: true })).toEqual({
      ok: false,
      reason: 'own_design',
    });
  });
});

describe('afterUpload', () => {
  const now = new Date('2026-12-01T10:00:00Z');
  it('la primera subida cuenta como entregado ahora', () => {
    expect(afterUpload({ status: 'BACKLOG', delivered_at: null }, now)).toEqual({
      review_status: 'pending',
      status: 'DELIVERED',
      delivered_at: '2026-12-01T10:00:00.000Z',
      reviewed_by: null,
      approved_at: null,
    });
  });
  it('una versión con cambios no mueve la fecha de la primera entrega', () => {
    const r = afterUpload({ status: 'DELIVERED', delivered_at: '2026-11-28T09:00:00.000Z' }, now);
    expect(r.delivered_at).toBe('2026-11-28T09:00:00.000Z');
    expect(r.review_status).toBe('pending');
  });
  it('un entregado sin fecha la recibe ahora', () => {
    expect(afterUpload({ status: 'DELIVERED' }, now).delivered_at).toBe('2026-12-01T10:00:00.000Z');
  });
});

describe('entregar sin revisión', () => {
  const now = new Date('2026-12-31T10:00:00Z');
  it('lo pendiente queda entregado ahora y sin nada que revisar', () => {
    expect(afterDelivery({ status: 'BACKLOG', delivered_at: null, review_status: null }, now)).toEqual({
      status: 'DELIVERED',
      delivered_at: '2026-12-31T10:00:00.000Z',
      review_status: null,
    });
  });
  it('lo devuelto deja de tener cambios pedidos y conserva su primera entrega', () => {
    const r = afterDelivery(
      { status: 'DELIVERED', delivered_at: '2026-12-28T09:00:00.000Z', review_status: 'changes' },
      now
    );
    expect(r).toEqual({ status: 'DELIVERED', delivered_at: '2026-12-28T09:00:00.000Z', review_status: null });
  });
  it('lo que esperaba revisión sale del feed, y lo aprobado sigue aprobado', () => {
    expect(afterDelivery({ status: 'BACKLOG', review_status: 'pending' }, now).review_status).toBeNull();
    expect(afterDelivery({ status: 'BACKLOG', review_status: 'approved' }, now).review_status).toBe('approved');
  });
  it('en pantalla se ve lo mismo, y volver a pendiente no toca la revisión', () => {
    const design = { id: 'a', status: 'DELIVERED' as const, review_status: 'changes' as const };
    expect(withStatus(design, 'DELIVERED')).toEqual({ id: 'a', status: 'DELIVERED', review_status: null });
    expect(withStatus(design, 'BACKLOG')).toEqual({ id: 'a', status: 'BACKLOG', review_status: 'changes' });
  });
  it('queda por entregar lo pendiente y lo devuelto', () => {
    expect(needsDelivery({ status: 'BACKLOG' })).toBe(true);
    expect(needsDelivery({ status: 'DELIVERED', review_status: 'changes' })).toBe(true);
    expect(needsDelivery({ status: 'DELIVERED', review_status: 'pending' })).toBe(false);
  });
});

describe('afterDecision', () => {
  const now = new Date('2026-12-01T10:00:00Z');
  it('al aprobar apunta quién y cuándo', () => {
    expect(afterDecision('approved', 'u1', now)).toEqual({
      review_status: 'approved',
      reviewed_by: 'u1',
      approved_at: '2026-12-01T10:00:00.000Z',
    });
  });
  it('si se piden cambios no queda aprobador', () => {
    expect(afterDecision('changes', 'u1', now)).toEqual({ review_status: 'changes', reviewed_by: null, approved_at: null });
  });
});

describe('versiones', () => {
  it('la siguiente es una más que la mayor', () => {
    expect(nextVersionNumber([])).toBe(1);
    expect(nextVersionNumber([{ version: 1 }, { version: 3 }, { version: 2 }])).toBe(4);
  });
  it('la última es la de número mayor, venga en el orden que venga', () => {
    expect(latestVersion([])).toBeNull();
    expect(latestVersion([{ version: 2, id: 'b' }, { version: 3, id: 'c' }, { version: 1, id: 'a' }])?.id).toBe('c');
  });
});

describe('isInFeedOf', () => {
  const item = (over: Partial<FeedCandidate> = {}): FeedCandidate => ({
    review_status: 'pending',
    designer_id: 'pau',
    latest: { id: 'v2', uploaded_by: 'pau', created_at: '2026-12-01T10:00:00Z' },
    reviews: [],
    ...over,
  });

  it('sale lo que espera revisión y no es mío', () => {
    expect(isInFeedOf(item(), 'diego')).toBe(true);
  });
  it('no sale lo que no espera revisión', () => {
    expect(isInFeedOf(item({ review_status: 'approved' }), 'diego')).toBe(false);
    expect(isInFeedOf(item({ review_status: 'changes' }), 'diego')).toBe(false);
    expect(isInFeedOf(item({ latest: null }), 'diego')).toBe(false);
  });
  it('no sale lo mío, ni lo que subí por otro', () => {
    expect(isInFeedOf(item(), 'pau')).toBe(false);
    expect(isInFeedOf(item({ latest: { id: 'v2', uploaded_by: 'eva', created_at: '' } }), 'eva')).toBe(false);
  });
  it('al opinar sobre la última versión desaparece; una opinión sobre la vieja no cuenta', () => {
    expect(isInFeedOf(item({ reviews: [{ version_id: 'v2', reviewer_id: 'diego' }] }), 'diego')).toBe(false);
    expect(isInFeedOf(item({ reviews: [{ version_id: 'v1', reviewer_id: 'diego' }] }), 'diego')).toBe(true);
  });
});

describe('sortFeed', () => {
  it('primero lo que más lleva esperando', () => {
    const mk = (id: string, created_at: string): FeedCandidate & { key: string } => ({
      key: id,
      review_status: 'pending',
      latest: { id, uploaded_by: null, created_at },
      reviews: [],
    });
    const sorted = sortFeed([mk('b', '2026-12-02T00:00:00Z'), mk('a', '2026-12-01T00:00:00Z')]);
    expect(sorted.map((s) => s.key)).toEqual(['a', 'b']);
  });
});

describe('uploadProblem', () => {
  it('acepta JPG, PNG y WebP', () => {
    for (const type of ['image/jpeg', 'image/png', 'image/webp']) {
      expect(uploadProblem({ type, size: 1000 })).toBeNull();
    }
  });
  it('rechaza otros formatos, lo vacío y lo enorme', () => {
    expect(uploadProblem({ type: 'image/heic', size: 1000 })).toMatch(/JPG/);
    expect(uploadProblem({ type: 'application/pdf', size: 1000 })).toMatch(/JPG/);
    expect(uploadProblem({ type: 'image/png', size: 0 })).toMatch(/vacío/);
    expect(uploadProblem({ type: 'image/png', size: 51 * 1024 * 1024 })).toMatch(/50 MB/);
  });
});

describe('previewSize', () => {
  it('reduce el lado largo y guarda la proporción', () => {
    expect(previewSize(4000, 5000)).toEqual({ width: 1280, height: 1600 });
    expect(previewSize(5000, 4000)).toEqual({ width: 1600, height: 1280 });
  });
  it('nunca agranda', () => {
    expect(previewSize(1080, 1350)).toEqual({ width: 1080, height: 1350 });
  });
});

describe('rutas del cubo', () => {
  it('el original lleva su extensión y la vista previa siempre es JPG', () => {
    expect(storagePaths('d1', 'v1', 'image/png')).toEqual({ original: 'd1/v1.png', preview: 'd1/v1-preview.jpg' });
  });
  it('el servidor solo acepta las rutas de esa versión', () => {
    const ok = { storage_path: 'd1/v1.png', preview_path: 'd1/v1-preview.jpg' };
    expect(pathsMatch('d1', 'v1', 'image/png', ok)).toBe(true);
    expect(pathsMatch('d2', 'v1', 'image/png', ok)).toBe(false);
    expect(pathsMatch('d1', 'v1', 'image/jpeg', ok)).toBe(false);
    expect(pathsMatch('d1', 'v1', 'image/heic', ok)).toBe(false);
    expect(pathsMatch('d1', 'v1', 'image/png', { ...ok, storage_path: 'otro/v1.png' })).toBe(false);
  });
});

describe('downloadName', () => {
  it('jugador, título y versión', () => {
    expect(downloadName({ player: 'Iker', title: 'Matchday J14' }, 2, 'image/png')).toBe('Iker - Matchday J14 v2.png');
  });
  it('quita caracteres que rompen un nombre de archivo', () => {
    expect(downloadName({ player: 'Iker', title: 'Local vs Visitante: 2/1?' }, 1, 'image/jpeg')).toBe(
      'Iker - Local vs Visitante 21 v1.jpg'
    );
  });
  it('sin datos, un nombre genérico', () => {
    expect(downloadName({ player: '', title: null }, 1, 'image/webp')).toBe('diseño v1.webp');
  });
});

describe('rótulos y recuentos', () => {
  it('el estado se nombra también sin subir', () => {
    expect(reviewStatusLabel(null)).toBe('Sin subir');
    expect(reviewStatusLabel('changes')).toBe('Cambios pedidos');
  });
  it('cuenta vistos buenos y cambios', () => {
    expect(tallyVotes([{ verdict: 'approve' }, { verdict: 'changes' }, { verdict: 'approve' }])).toEqual({
      approvals: 2,
      changes: 1,
    });
  });
});

describe('etiqueta de estado de la ficha', () => {
  it('sin revisión: pendiente o entregado', () => {
    expect(designStateBadge('BACKLOG', null)).toEqual({ label: 'Pendiente', variant: 'surface' });
    expect(designStateBadge('DELIVERED', null)).toEqual({ label: 'Entregado', variant: 'solid' });
  });

  it('con revisión: en revisión o cambios pedidos, y lo aprobado es entregado', () => {
    expect(designStateBadge('DELIVERED', 'pending')).toEqual({ label: 'En revisión', variant: 'surface' });
    expect(designStateBadge('DELIVERED', 'approved')).toEqual({ label: 'Entregado', variant: 'solid' });
    expect(designStateBadge('DELIVERED', 'changes')).toEqual({ label: 'Cambios pedidos', variant: 'danger' });
  });

  it('pedir cambios manda aunque esté pendiente', () => {
    expect(designStateBadge('BACKLOG', 'changes').label).toBe('Cambios pedidos');
  });

  it('devuelto a pendiente a mano cuenta como pendiente aunque estuviera aprobado', () => {
    expect(designStateBadge('BACKLOG', 'approved').label).toBe('Pendiente');
    expect(designStateBadge('BACKLOG', 'pending').label).toBe('Pendiente');
  });
});

describe('acción principal de la ficha', () => {
  it('lo pendiente se entrega, se haya subido algo o no', () => {
    expect(primaryReviewAction({ designStatus: 'BACKLOG', status: null, canReview: false })).toBe('deliver');
    expect(primaryReviewAction({ designStatus: 'BACKLOG', status: 'approved', canReview: false })).toBe('deliver');
  });

  it('lo devuelto con cambios también, aunque conste como entregado', () => {
    expect(primaryReviewAction({ designStatus: 'DELIVERED', status: 'changes', canReview: false })).toBe('deliver');
  });

  it('si te toca opinar, revisar', () => {
    expect(primaryReviewAction({ designStatus: 'DELIVERED', status: 'pending', canReview: true })).toBe('review');
  });

  it('entregado, con revisión o sin ella, ninguna', () => {
    for (const status of [null, 'pending', 'approved'] as const)
      expect(primaryReviewAction({ designStatus: 'DELIVERED', status, canReview: false })).toBeNull();
  });
});

describe('quién puede revisar desde la ficha', () => {
  const base = { status: 'pending' as const, hasVersion: true, userId: 'yo', designerId: 'otro', uploadedBy: 'otro', voterIds: [] };

  it('alguien que no la hizo ni la subió y aún no ha votado', () => {
    expect(canReviewFromSheet(base)).toBe(true);
  });

  it('ni quien la diseñó, ni quien la subió, ni quien ya votó', () => {
    expect(canReviewFromSheet({ ...base, designerId: 'yo' })).toBe(false);
    expect(canReviewFromSheet({ ...base, uploadedBy: 'yo' })).toBe(false);
    expect(canReviewFromSheet({ ...base, voterIds: ['yo'] })).toBe(false);
  });

  it('solo mientras espera revisión y con algo subido', () => {
    expect(canReviewFromSheet({ ...base, status: 'approved' })).toBe(false);
    expect(canReviewFromSheet({ ...base, hasVersion: false })).toBe(false);
    expect(canReviewFromSheet({ ...base, userId: null })).toBe(false);
  });
});

describe('reviewKeyAction', () => {
  const press = (key: string, extra: Partial<Parameters<typeof reviewKeyAction>[0]> = {}) => ({
    key,
    repeat: false,
    altKey: false,
    ctrlKey: false,
    metaKey: false,
    shiftKey: false,
    defaultPrevented: false,
    ...extra,
  });

  it('→ aprueba y ← pide cambios', () => {
    expect(reviewKeyAction(press('ArrowRight'), false)).toBe('approve');
    expect(reviewKeyAction(press('ArrowLeft'), false)).toBe('changes');
    expect(reviewKeyAction(press('ArrowUp'), false)).toBeNull();
  });

  it('con algo abierto encima no hace nada', () => {
    expect(reviewKeyAction(press('ArrowRight'), true)).toBeNull();
  });

  it('mantener la tecla pulsada no aprueba en ráfaga', () => {
    expect(reviewKeyAction(press('ArrowRight', { repeat: true }), false)).toBeNull();
  });

  it('con una tecla modificadora es del navegador o del sistema, no de Revisión', () => {
    expect(reviewKeyAction(press('ArrowRight', { altKey: true }), false)).toBeNull();
    expect(reviewKeyAction(press('ArrowLeft', { metaKey: true }), false)).toBeNull();
    expect(reviewKeyAction(press('ArrowRight', { ctrlKey: true }), false)).toBeNull();
    expect(reviewKeyAction(press('ArrowRight', { shiftKey: true }), false)).toBeNull();
  });

  it('si otra pieza ya ha usado la flecha, no se repite aquí', () => {
    expect(reviewKeyAction(press('ArrowRight', { defaultPrevented: true }), false)).toBeNull();
  });
});

describe('reviewBadge', () => {
  it('sin nada por revisar, o sin saberlo aún, no hay número', () => {
    expect(reviewBadge(0)).toBeNull();
    expect(reviewBadge(undefined)).toBeNull();
  });

  it('dice cuántos, también a quien no ve la pantalla', () => {
    expect(reviewBadge(1)).toEqual({ text: '1', label: '1 por revisar' });
    expect(reviewBadge(12)).toEqual({ text: '12', label: '12 por revisar' });
  });

  it('a partir de cien no cabe en la pestaña', () => {
    expect(reviewBadge(99)?.text).toBe('99');
    expect(reviewBadge(130)).toEqual({ text: '99+', label: '130 por revisar' });
  });
});

describe('newestShown', () => {
  const at = (created_at: string) => ({ version: { created_at } });

  it('es la hora de lo último que enseña el feed, venga en el orden que venga', () => {
    expect(newestShown([at('2026-12-16T10:00:00.5+00:00'), at('2026-12-16T09:00:00+00:00')])).toBe('2026-12-16T10:00:00.5+00:00');
  });

  it('con el feed vacío no hay nada que dar por visto', () => {
    expect(newestShown([])).toBeNull();
  });
});

describe('reviewContext', () => {
  const match = { type: 'matchday' as const, match_home: 'Local', match_away: 'Visitante' };

  it('con jugador de título, debajo van el encargo y el partido', () => {
    expect(reviewContext({ ...match, title: 'Once inicial', player: 'Jugador de ejemplo' })).toBe(
      'Once inicial · Local vs Visitante'
    );
  });

  it('sin jugador, el encargo ya es el título y no se repite', () => {
    expect(reviewContext({ ...match, title: 'Once inicial', player: '  ' })).toBe('Local vs Visitante');
  });
});
