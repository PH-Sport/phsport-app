import { describe, expect, it } from 'vitest';
import { buildDemoFeed, demoPoster, requeueDemo } from './review-demo';

const NOW = Date.UTC(2026, 11, 1, 9);

describe('demostración del feed', () => {
  it('empieza con cinco ejemplos pendientes, sin diseñador y con su imagen', () => {
    const feed = buildDemoFeed(NOW);
    expect(feed).toHaveLength(5);
    for (const item of feed) {
      expect(item.design.review_status).toBe('pending');
      expect(item.design.designer_id).toBeNull();
      expect(item.version.preview_url).toMatch(/^data:image\/svg\+xml/);
    }
  });

  it('al votar uno, vuelve al final con ids nuevos y la fila no se vacía nunca', () => {
    let feed = buildDemoFeed(NOW);
    const first = feed[0];
    feed = requeueDemo(feed, first.design.id, NOW);
    expect(feed).toHaveLength(5);
    expect(feed[0].design.title).not.toBe(first.design.title);
    const last = feed[feed.length - 1];
    expect(last.design.title).toBe(first.design.title);
    expect(last.design.id).not.toBe(first.design.id);
    expect(last.version.id).not.toBe(first.version.id);

    // Muchas vueltas seguidas: siempre cinco, y sin ids repetidos.
    for (let i = 0; i < 23; i++) feed = requeueDemo(feed, feed[0].design.id, NOW);
    expect(feed).toHaveLength(5);
    expect(new Set(feed.map((i) => i.design.id)).size).toBe(5);
  });

  it('un id que no es de la fila la deja como estaba', () => {
    const feed = buildDemoFeed(NOW);
    expect(requeueDemo(feed, 'otro', NOW)).toBe(feed);
    expect(requeueDemo(feed, 'demo-9-0', NOW)).toBe(feed);
  });

  it('el cartel escapa el texto, para que un nombre con signos no rompa la imagen', () => {
    const url = demoPoster({ headline: 'A & B <C>', player: '"x"', colors: ['#000', '#fff'] }, 'y');
    const svg = decodeURIComponent(url.split(',')[1]);
    expect(svg).toContain('A &amp; B &lt;C&gt;');
    expect(svg).toContain('&quot;x&quot;');
  });
});
