import { describe, expect, it } from 'vitest';
import { parseHomeAlertsHeight } from './home-alerts';

describe('parseHomeAlertsHeight', () => {
  it('lee los píxeles guardados', () => {
    expect(parseHomeAlertsHeight('100')).toBe(100);
    expect(parseHomeAlertsHeight('0')).toBe(0);
  });

  it('sin nada guardado, o con algo que no se entiende, no reserva sitio', () => {
    for (const raw of [undefined, null, '', '-20', '12px', '1e3', '99999', '999']) {
      expect(parseHomeAlertsHeight(raw)).toBe(0);
    }
  });
});
