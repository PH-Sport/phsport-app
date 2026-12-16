'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { createEmptyCard, designToCard, type DesignCard } from '@/lib/utils/design-cards';
import { serializeDraft, deserializeDraft, DRAFT_STORAGE_KEY } from '@/lib/utils/design-draft';
import type { Design } from '@/lib/types/design';

const SAVE_DEBOUNCE_MS = 400;

/**
 * Estado del taller de tarjetas y su persistencia en `localStorage`.
 *
 * Solo persiste en modo creación: revivir el borrador de una edición no
 * tendría sentido (se edita un diseño concreto, que ya vive en la base).
 */
export function useDesignDraft({ enabled, design }: { enabled: boolean; design?: Design | null }) {
  const [cards, setCards] = useState<DesignCard[]>(() => [createEmptyCard()]);
  const [openId, setOpenId] = useState<string | null>(null);
  const [hydrated, setHydrated] = useState(false);
  const saveTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  // Lo último pendiente de escribir: si el diálogo se cierra antes de que
  // venza el debounce, se vuelca aquí mismo en vez de perderse.
  const pendingSave = useRef<string | null>(null);
  // Arranque: edición carga su diseño; creación rehidrata el borrador guardado.
  useEffect(() => {
    if (design) {
      const card = designToCard(design);
      setCards([card]);
      setOpenId(card.id);
      setHydrated(true);
      return;
    }

    if (!enabled) return;

    // Reabrir antes de que venza el debounce leería una versión anterior a lo
    // que aún está en el aire: primero se vuelca, luego se lee.
    if (pendingSave.current !== null && typeof window !== 'undefined') {
      if (saveTimer.current) clearTimeout(saveTimer.current);
      window.localStorage.setItem(DRAFT_STORAGE_KEY, pendingSave.current);
      pendingSave.current = null;
    }

    const guardado = deserializeDraft(
      typeof window === 'undefined' ? null : window.localStorage.getItem(DRAFT_STORAGE_KEY)
    );

    // Una sola tarjeta nace abierta, lista para escribir; con varias del borrador,
    // plegadas, para verlas todas de un vistazo.
    const initial = guardado && guardado.cards.length > 0 ? guardado.cards : [createEmptyCard()];
    setCards(initial);
    setOpenId(initial.length === 1 ? initial[0].id : null);
    setHydrated(true);
  }, [design, enabled]);

  const persist = useCallback(
    (nextCards: DesignCard[]) => {
      if (design || typeof window === 'undefined') return;
      pendingSave.current = serializeDraft({ cards: nextCards });
      if (saveTimer.current) clearTimeout(saveTimer.current);
      saveTimer.current = setTimeout(() => {
        if (pendingSave.current === null) return;
        window.localStorage.setItem(DRAFT_STORAGE_KEY, pendingSave.current);
        pendingSave.current = null;
      }, SAVE_DEBOUNCE_MS);
    },
    [design]
  );

  useEffect(() => {
    if (!hydrated) return;
    persist(cards);
  }, [cards, hydrated, persist]);

  // Al desmontar, el debounce no se descarta: se vuelca. Cerrar el diálogo
  // justo después de teclear no puede costar el último cambio.
  useEffect(
    () => () => {
      if (saveTimer.current) clearTimeout(saveTimer.current);
      if (pendingSave.current !== null && typeof window !== 'undefined') {
        window.localStorage.setItem(DRAFT_STORAGE_KEY, pendingSave.current);
        pendingSave.current = null;
      }
    },
    []
  );

  // La nueva se abre (y la que estaba abierta se pliega): se añade para escribirla.
  const addCard = useCallback(() => {
    const card = createEmptyCard();
    setCards((prev) => [...prev, card]);
    setOpenId(card.id);
  }, []);

  const updateCard = useCallback((id: string, patch: Partial<DesignCard>) => {
    setCards((prev) => prev.map((c) => (c.id === id ? { ...c, ...patch } : c)));
  }, []);

  const removeCard = useCallback((id: string) => {
    setCards((prev) => {
      const next = prev.filter((c) => c.id !== id);
      return next.length > 0 ? next : [createEmptyCard()];
    });
    setOpenId((prev) => (prev === id ? null : prev));
  }, []);

  // Al editar no hay nada que vaciar: el borrador guardado es el de «Crear Diseños», y
  // guardar una edición lo borraba (F3.16).
  const reset = useCallback(() => {
    if (design) return;
    const card = createEmptyCard();
    setCards([card]);
    setOpenId(card.id);
    if (typeof window !== 'undefined') window.localStorage.removeItem(DRAFT_STORAGE_KEY);
  }, [design]);

  return {
    cards,
    openId,
    setOpenId,
    addCard,
    updateCard,
    removeCard,
    reset,
    hydrated,
  };
}
