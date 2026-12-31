import { beforeEach, describe, expect, it, vi } from 'vitest';

/** Una base de mentira: guarda lo que la ruta escribe y con qué condiciones. */
const db = vi.hoisted(() => ({
  row: { status: 'BACKLOG', delivered_at: null as string | null, review_status: null as string | null },
  written: null as Record<string, unknown> | null,
}));

vi.mock('@/lib/supabase/server', () => ({
  createClient: async () => ({
    auth: { getUser: async () => ({ data: { user: { id: 'u' } }, error: null }) },
    from: () => ({
      select: () => ({ eq: () => ({ single: async () => ({ data: db.row, error: null }) }) }),
      update: (values: Record<string, unknown>) => {
        let matches = true;
        const query = {
          eq: (column: string, value: unknown) => {
            if (column === 'review_status') matches &&= db.row.review_status === value;
            return query;
          },
          is: (_column: string, value: unknown) => {
            matches &&= db.row.review_status === value;
            return query;
          },
          select: () => ({
            maybeSingle: async () => {
              if (matches) db.written = values;
              return { data: matches ? { ...db.row, ...values } : null, error: null };
            },
          }),
        };
        return query;
      },
    }),
  }),
}));

import { PATCH } from './route';

const patch = (body: unknown) =>
  PATCH(new Request('http://x', { method: 'PATCH', body: JSON.stringify(body) }), { params: Promise.resolve({ id: 'd' }) });

describe('PATCH /api/designs/:id/status', () => {
  beforeEach(() => {
    db.written = null;
  });

  it('sin decir qué revisión se veía, no la toca', async () => {
    db.row = { status: 'BACKLOG', delivered_at: null, review_status: 'pending' };
    expect((await patch({ status: 'DELIVERED' })).status).toBe(200);
    expect(db.written).not.toHaveProperty('review_status');
  });

  it('entregar sin revisión lo devuelto quita los cambios y conserva la primera entrega', async () => {
    db.row = { status: 'DELIVERED', delivered_at: '2026-12-28T09:00:00.000Z', review_status: 'changes' };
    expect((await patch({ status: 'DELIVERED', review_seen: 'changes' })).status).toBe(200);
    expect(db.written).toEqual({ status: 'DELIVERED', delivered_at: '2026-12-28T09:00:00.000Z', review_status: null });
  });

  it('si alguien lo ha subido entretanto, no borra esa revisión y avisa', async () => {
    db.row = { status: 'DELIVERED', delivered_at: null, review_status: 'pending' };
    expect((await patch({ status: 'DELIVERED', review_seen: null })).status).toBe(409);
    expect(db.written).toBeNull();
  });

  it('volver a pendiente quita la fecha de entrega y no toca la revisión', async () => {
    db.row = { status: 'DELIVERED', delivered_at: '2026-12-28T09:00:00.000Z', review_status: 'approved' };
    expect((await patch({ status: 'BACKLOG' })).status).toBe(200);
    expect(db.written).toEqual({ status: 'BACKLOG', delivered_at: null });
  });
});
