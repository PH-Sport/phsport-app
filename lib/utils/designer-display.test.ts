import { describe, expect, it } from 'vitest';
import { resolveDesigner } from './designer-display';

const equipo = [{ id: 'ana', name: 'Ana Inventada', displayName: 'Ana', avatar_url: null }];

describe('resolveDesigner', () => {
  it('quien lo tiene, por su nombre', () => {
    expect(resolveDesigner({ designer_id: 'ana' }, equipo)).toEqual({
      kind: 'active',
      name: 'Ana Inventada',
      displayName: 'Ana',
      avatarUrl: null,
    });
  });

  it('si lo tiene alguien cuyo nombre no se sabe, no dice que esté sin asignar (F1.14)', () => {
    expect(resolveDesigner({ designer_id: 'pau' }, equipo)).toEqual({ kind: 'unknown' });
  });

  it('sin nadie, sin asignar; y si su cuenta se borró, quién era', () => {
    expect(resolveDesigner({}, equipo)).toEqual({ kind: 'none' });
    expect(resolveDesigner({ former_designer_name: 'Pau' }, equipo)).toEqual({ kind: 'former', name: 'Pau' });
  });
});
