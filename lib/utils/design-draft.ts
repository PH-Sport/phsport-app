import type { DesignCard } from './design-cards';

/**
 * Persistencia del borrador del taller de tarjetas. Todo síncrono y puro: el
 * hook se limita a llamar aquí, de modo que las reglas del borrador se pueden
 * probar sin montar un componente.
 */

export const DRAFT_STORAGE_KEY = 'phsport:design-draft:v1';
const DRAFT_VERSION = 1;

interface StoredDraft {
  version: number;
  cards: (Omit<DesignCard, 'deadline_at'> & { deadline_at: string | null })[];
}

export function serializeDraft(draft: { cards: DesignCard[] }): string {
  const stored: StoredDraft = {
    version: DRAFT_VERSION,
    cards: draft.cards.map(({ deadline_at, ...rest }) => ({
      ...rest,
      deadline_at: deadline_at ? deadline_at.toISOString() : null,
    })),
  };
  return JSON.stringify(stored);
}

/**
 * Un borrador ilegible o de otra versión se descarta sin ruido. Los guardados
 * cuando existía el chat (hasta el 2026-11-16) traen además la conversación y,
 * en cada tarjeta, su origen y los avisos del agente: se leen igual y eso se
 * ignora. Por eso la versión no cambia: subirla tiraría las tarjetas a medias.
 */
export function deserializeDraft(raw: string | null): { cards: DesignCard[] } | null {
  if (!raw) return null;

  try {
    const parsed = JSON.parse(raw) as StoredDraft;
    if (parsed?.version !== DRAFT_VERSION || !Array.isArray(parsed.cards)) return null;

    return {
      cards: parsed.cards.map((stored) => {
        const { deadline_at, ...rest } = stored as typeof stored & {
          source?: unknown;
          warnings?: unknown;
        };
        delete (rest as { source?: unknown }).source;
        delete (rest as { warnings?: unknown }).warnings;
        return { ...rest, deadline_at: deadline_at ? new Date(deadline_at) : undefined };
      }) as DesignCard[],
    };
  } catch {
    return null;
  }
}
