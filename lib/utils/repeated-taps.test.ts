import { describe, expect, it } from 'vitest';
import { MAX_GAP_MS, NO_TAPS, TAPS_NEEDED, addTap } from './repeated-taps';

const tapAt = (times: number[]) => times.reduce(addTap, NO_TAPS);

describe('addTap', () => {
  it('cuenta los toques seguidos', () => {
    const times = Array.from({ length: TAPS_NEEDED }, (_, i) => 1000 + i * 200);
    expect(tapAt(times).count).toBe(TAPS_NEEDED);
  });

  it('el margen justo todavía vale', () => {
    expect(tapAt([1000, 1000 + MAX_GAP_MS]).count).toBe(2);
  });

  it('pasado el margen, vuelve a empezar', () => {
    expect(tapAt([1000, 1200, 1200 + MAX_GAP_MS + 1]).count).toBe(1);
  });

  it('toques sueltos, por muchos que sean, no llegan', () => {
    const times = Array.from({ length: 20 }, (_, i) => i * (MAX_GAP_MS + 1));
    expect(tapAt(times).count).toBeLessThan(TAPS_NEEDED);
  });
});
