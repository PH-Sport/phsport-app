/**
 * Lo que dice la app al entregar un diseño, deshacerlo o devolverlo a pendiente.
 * Un solo sitio para la ficha y la Semana de quien diseña, que lo decían con palabras distintas
 * (punto 2 de «Lo común» en la auditoría del 2026-12-02). El diseño va en
 * masculino: «entregado».
 */
export const DESIGN_STATUS_COPY = {
  delivered: 'Entregado',
  undo: 'Deshacer',
  backToPending: 'Vuelve a pendiente',
  failed: 'No se ha podido cambiar el estado',
  changed: 'Este diseño ha cambiado mientras tanto. Míralo otra vez.',
  undoFailed: 'No se ha podido deshacer',
} as const;

/** La pregunta antes de devolver un entregado a pendiente, que no tiene «Deshacer». */
export function backToPendingQuestion(designName: string) {
  return {
    title: '¿Volver a pendiente?',
    description: `«${designName}» dejará de contar como entregado.`,
    confirmText: 'Volver a pendiente',
    cancelText: 'Cancelar',
    variant: 'warning' as const,
  };
}
