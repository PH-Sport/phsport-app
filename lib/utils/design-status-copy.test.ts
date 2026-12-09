import { describe, expect, it } from 'vitest';
import { DESIGN_STATUS_COPY, backToPendingQuestion } from './design-status-copy';

// Punto 2 de «Lo común» en la auditoría del 2026-12-02: la ficha y Mi semana decían
// lo mismo con palabras distintas («Entregado» y «Entregada», «Sí, cambiar» y
// «Volver atrás», «Vuelve a pendiente» y «Devuelta a pendientes»).
describe('textos de entregar y volver a pendiente', () => {
  it('el diseño es «entregado», en masculino', () => {
    expect(DESIGN_STATUS_COPY.delivered).toBe('Entregado');
    expect(DESIGN_STATUS_COPY.backToPending).toBe('Vuelve a pendiente');
    expect(DESIGN_STATUS_COPY.undo).toBe('Deshacer');
  });

  it('la pregunta nombra el diseño y el botón dice lo que hace', () => {
    const q = backToPendingQuestion('Nico Paz');
    expect(q.title).toBe('¿Volver a pendiente?');
    expect(q.description).toBe('«Nico Paz» dejará de contar como entregado y volverá a pendientes.');
    expect(q.confirmText).toBe('Volver a pendiente');
    expect(q.cancelText).toBe('Cancelar');
  });
});
