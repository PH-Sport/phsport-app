import { existsSync, readFileSync } from 'fs';
import path from 'path';
import { describe, expect, it } from 'vitest';
import { STARTUP_IMAGES } from './splash';

describe('STARTUP_IMAGES', () => {
  it('cada imagen existe y mide lo que dice: iOS descarta la que no cuadra', () => {
    for (const { url } of STARTUP_IMAGES) {
      const file = path.join(process.cwd(), 'public', url);
      expect(existsSync(file), url).toBe(true);
      const png = readFileSync(file);
      expect(`${png.readUInt32BE(16)}x${png.readUInt32BE(20)}`, url).toBe(url.match(/(\d+x\d+)/)?.[1]);
    }
  });

  it('no hay dos para la misma pantalla', () => {
    expect(new Set(STARTUP_IMAGES.map((i) => i.media)).size).toBe(STARTUP_IMAGES.length);
  });
});
