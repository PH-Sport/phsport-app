import { describe, it, expect } from 'vitest';
import { serializeDraft, deserializeDraft } from './design-draft';
import { createEmptyCard, type DesignCard } from './design-cards';

function card(overrides: Partial<DesignCard> = {}): DesignCard {
  return { ...createEmptyCard(), ...overrides };
}

describe('serializeDraft / deserializeDraft', () => {
  it('sobrevive a la ida y vuelta conservando la fecha como Date', () => {
    const draft = { cards: [card({ id: 'c-1', deadline_at: new Date('2026-08-14T12:00') })] };
    const vuelta = deserializeDraft(serializeDraft(draft));
    expect(vuelta?.cards[0].deadline_at).toBeInstanceOf(Date);
    expect(vuelta?.cards[0].deadline_at?.getTime()).toBe(draft.cards[0].deadline_at!.getTime());
  });

  it('conserva una tarjeta sin fecha como undefined, no como null', () => {
    const vuelta = deserializeDraft(serializeDraft({ cards: [card({ id: 'c-1' })] }));
    expect(vuelta?.cards[0].deadline_at).toBeUndefined();
  });

  it('devuelve null ante un payload corrupto', () => {
    expect(deserializeDraft('{no es json')).toBeNull();
    expect(deserializeDraft(null)).toBeNull();
  });

  it('descarta un borrador de otra versión', () => {
    expect(deserializeDraft(JSON.stringify({ version: 99, cards: [] }))).toBeNull();
  });

  it('lee un borrador de cuando existía el chat y descarta lo del agente', () => {
    const antiguo = JSON.stringify({
      version: 1,
      cards: [
        {
          ...card({ id: 'c-1', player: 'Marín' }),
          deadline_at: null,
          source: 'ia',
          warnings: ['hora_asumida'],
        },
      ],
      messages: [{ role: 'user', text: 'hola' }],
    });
    const vuelta = deserializeDraft(antiguo);
    expect(vuelta?.cards[0].player).toBe('Marín');
    expect(vuelta?.cards[0]).not.toHaveProperty('source');
    expect(vuelta?.cards[0]).not.toHaveProperty('warnings');
    expect(vuelta).not.toHaveProperty('messages');
  });
});
