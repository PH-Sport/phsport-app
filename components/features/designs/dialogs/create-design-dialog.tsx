'use client';

import React, { useMemo, useRef } from 'react';
import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Plus, Edit, Save, Layers, Loader2, Info, RotateCcw } from 'lucide-react';
import { useDesigners } from '@/lib/hooks/use-designers';
import { cn } from '@/lib/utils';

import type { Design } from '@/lib/types/design';
import { isOutsideWeek } from '@/lib/utils/design-form';
import { getDesignName } from '@/lib/utils/design-list';
import { isCardValid, isCardEmpty, cardsWeight } from '@/lib/utils/design-cards';
import { DesignCardItem } from '@/components/features/designs/cards/design-card-item';
import { CardsPanel } from '@/components/features/designs/cards/cards-panel';
import { useDesignSubmit } from '@/lib/hooks/use-design-submit';
import { useDesignDraft } from '@/lib/hooks/use-design-draft';
import { useConfirm } from '@/lib/hooks/use-confirm';
import { ConfirmDialog } from '@/components/ui/confirm-dialog';

interface CreateDesignDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onDesignCreated: () => void;
  design?: Design | null;
  /** Start of the week currently visible in the designs page. When provided, the dialog
   * warns if a deadline falls outside this range (design would be created but not appear
   * in the active view). */
  activeWeekStart?: Date;
  /** End of the week currently visible in the designs page. */
  activeWeekEnd?: Date;
}

export function CreateDesignDialog({
  open,
  onOpenChange,
  onDesignCreated,
  design,
  activeWeekStart,
  activeWeekEnd,
}: CreateDesignDialogProps) {
  const { designers, loading: loadingDesigners } = useDesigners();
  const isEditMode = !!design;

  const { cards, openId, setOpenId, addCard, updateCard, removeCard, reset } = useDesignDraft({
    enabled: open,
    design,
  });

  const listRef = useRef<HTMLDivElement>(null);

  const handleAddCard = () => {
    addCard();
    requestAnimationFrame(() => {
      listRef.current?.scrollTo({ top: listRef.current.scrollHeight, behavior: 'smooth' });
    });
  };

  const {
    confirm,
    isOpen: confirmOpen,
    options: confirmOptions,
    handleConfirm,
    handleCancel,
  } = useConfirm();

  const { loading, submit } = useDesignSubmit({
    design,
    cards,
    onSuccess: () => {
      reset();
      onDesignCreated();
      onOpenChange(false);
    },
  });

  const validCount = cards.filter(isCardValid).length;
  const incompleteCount = cards.filter((c) => !isCardValid(c) && !isCardEmpty(c)).length;
  const hasDraft = cards.length > 1 || !isCardEmpty(cards[0]);

  // Toda creación/edición pasa por una confirmación antes de impactar la base.
  const handleFormSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isEditMode) {
      const ok = await confirm({
        title: 'Guardar cambios',
        description: `¿Guardar los cambios en «${design ? getDesignName(design) : 'este diseño'}»?`,
        confirmText: 'Guardar cambios',
        cancelText: 'Cancelar',
        variant: 'info',
      });
      if (!ok) return;
    } else {
      if (validCount === 0) return;
      const plural = validCount !== 1;
      const ok = await confirm({
        title: 'Confirmar creación',
        description: `Se ${plural ? 'crearán' : 'creará'} ${validCount} diseño${plural ? 's' : ''}. ¿Continuar?`,
        confirmText: `Crear ${validCount} diseño${plural ? 's' : ''}`,
        cancelText: 'Cancelar',
        variant: 'info',
      });
      if (!ok) return;
    }
    await submit();
  };

  const handleReset = async () => {
    const ok = await confirm({
      title: 'Empezar de cero',
      description:
        'Se borrarán las tarjetas de este borrador. Los diseños ya creados no se tocan.',
      confirmText: 'Borrar borrador',
      cancelText: 'Cancelar',
      variant: 'danger',
    });
    if (!ok) return;
    reset();
  };

  const weekRangeLabel =
    activeWeekStart && activeWeekEnd
      ? `${activeWeekStart.toLocaleDateString('es-ES', { day: '2-digit', month: 'short' })} – ${activeWeekEnd.toLocaleDateString('es-ES', { day: '2-digit', month: 'short' })}`
      : null;

  // Banner agregado: cuántas tarjetas válidas caen fuera de la semana visible.
  const outsideWeekCount = useMemo(() => {
    if (!activeWeekStart || !activeWeekEnd) return 0;
    return cards.filter(
      (c) => isCardValid(c) && isOutsideWeek(c.deadline_at, activeWeekStart, activeWeekEnd)
    ).length;
  }, [cards, activeWeekStart, activeWeekEnd]);

  return (
    <>
      <Dialog open={open} onOpenChange={onOpenChange}>
        <DialogContent
          // Móvil: hoja a pantalla completa que sube desde abajo.
          fullscreenOnMobile={!isEditMode}
          // Sin esto, el primer control abre con el anillo de foco puesto.
          focusPanelOnOpen
          className={cn(
            isEditMode
              ? 'max-h-[90dvh] max-w-2xl overflow-y-auto'
              : cn(
                  'flex h-[100dvh] max-h-none w-full max-w-none flex-col overflow-hidden rounded-none border-0',
                  'p-4 pb-[max(1rem,env(safe-area-inset-bottom))] pt-[max(1rem,env(safe-area-inset-top))]',
                  'md:h-[80vh] md:max-h-[780px] md:w-[92vw] md:max-w-[920px] md:rounded-surface md:border md:p-6'
                )
          )}
        >
          {/* En creación la hoja sube desde abajo: la cabecera presta su zona
              al gesto de arrastrar para cerrar (no hay asa que agarrar). */}
          <DialogHeader {...(!isEditMode && { 'data-drag-handle': '' })}>
            <div className="flex items-start justify-between gap-3">
              <div className="min-w-0 flex-1 space-y-1.5">
                <DialogTitle className="flex items-center gap-3 text-xl md:text-2xl">
                  {isEditMode ? (
                    <>
                      <Edit className="h-5 w-5 text-primary-text md:h-6 md:w-6" />
                      Editar Diseño
                    </>
                  ) : (
                    <>
                      <Plus className="h-5 w-5 text-primary-text md:h-6 md:w-6" />
                      Crear Diseños
                    </>
                  )}
                </DialogTitle>
                {/* El subtítulo repite el título: en móvil no gana su sitio. */}
                <DialogDescription className="hidden md:block">
                  {isEditMode
                    ? 'Modifica los datos del diseño.'
                    : 'Añade uno o varios diseños al equipo.'}
                </DialogDescription>
              </div>

              {!isEditMode && hasDraft && (
                <Button
                  type="button"
                  variant="ghost"
                  onClick={handleReset}
                  // mr-12: deja libre la esquina donde vive la X del diálogo.
                  className="mr-12 min-h-11 shrink-0 gap-2 px-2 text-xs text-muted-foreground md:min-h-0"
                >
                  <RotateCcw className="h-3.5 w-3.5" />
                  <span className="hidden sm:inline">Empezar de cero</span>
                </Button>
              )}
            </div>
          </DialogHeader>

          <form
            onSubmit={handleFormSubmit}
            className={cn(!isEditMode && 'mt-4 flex min-h-0 flex-1 flex-col')}
          >
            {outsideWeekCount > 0 && weekRangeLabel && (
              <div className="mb-3 flex shrink-0 items-start gap-2 rounded-md border border-status-warning/30 bg-status-warning/5 p-3 text-sm text-status-warning">
                <Info className="mt-0.5 h-4 w-4 shrink-0" />
                <div>
                  <span className="font-medium">
                    {outsideWeekCount} diseño{outsideWeekCount !== 1 ? 's' : ''}
                  </span>{' '}
                  con fecha fuera de la semana visible ({weekRangeLabel}).{' '}
                  <span className="text-status-warning/90">
                    Se crearán correctamente, pero no aparecerán en la vista actual hasta que
                    cambies el filtro de semana.
                  </span>
                </div>
              </div>
            )}

            {isEditMode ? (
              <div className="mt-4 space-y-3">
                <DesignCardItem
                  card={cards[0]}
                  index={1}
                  open={openId === cards[0].id}
                  onToggle={() => setOpenId(openId === cards[0].id ? null : cards[0].id)}
                  onChange={(patch) => updateCard(cards[0].id, patch)}
                  onRemove={() => undefined}
                  canRemove={false}
                  designers={designers}
                  loadingDesigners={loadingDesigners}
                  outsideWeek={isOutsideWeek(cards[0].deadline_at, activeWeekStart, activeWeekEnd)}
                />
              </div>
            ) : (
              <div
                ref={listRef}
                className="min-h-0 flex-1 overflow-y-auto pr-1 [scrollbar-gutter:stable]"
              >
                <CardsPanel
                  cards={cards}
                  openId={openId}
                  designers={designers}
                  loadingDesigners={loadingDesigners}
                  activeWeekStart={activeWeekStart}
                  activeWeekEnd={activeWeekEnd}
                  onToggle={(id) => setOpenId(openId === id ? null : id)}
                  onChange={updateCard}
                  onRemove={removeCard}
                  onAdd={handleAddCard}
                />
              </div>
            )}

            <DialogFooter
              className={cn(
                'mt-4 shrink-0 md:mt-6',
                // Creación: el pie queda fijo bajo la lista, que es la que se desplaza.
                !isEditMode &&
                  'flex-col gap-2 border-t border-border bg-card pt-3 sm:space-x-0 md:flex-row md:items-center md:justify-between md:pt-4'
              )}
            >
              {isEditMode ? (
                <>
                  <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
                    Cancelar
                  </Button>
                  <Button type="submit" disabled={loading}>
                    {loading ? (
                      <>
                        <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                        Guardando...
                      </>
                    ) : (
                      <>
                        <Save className="mr-2 h-4 w-4" />
                        Guardar Cambios
                      </>
                    )}
                  </Button>
                </>
              ) : (
                <>
                  <div className="flex flex-wrap items-center justify-center gap-1 text-xs text-muted-foreground md:justify-start">
                    <span>
                      <span className="font-mono">{cards.length}</span> diseño
                      {cards.length !== 1 ? 's' : ''} · peso{' '}
                      <span className="font-mono">{cardsWeight(cards)}</span>
                    </span>
                    {incompleteCount > 0 && (
                      <span className="text-status-warning">
                        · <span className="font-mono">{incompleteCount}</span> incompleto
                        {incompleteCount !== 1 ? 's' : ''}
                      </span>
                    )}
                  </div>
                  <div className="flex items-center justify-end gap-2">
                    {/* En móvil la salida es la X del header; un solo CTA manda. */}
                    <Button
                      type="button"
                      variant="outline"
                      onClick={() => onOpenChange(false)}
                      className="hidden md:inline-flex"
                    >
                      Cancelar
                    </Button>
                    <Button
                      type="submit"
                      disabled={loading || validCount === 0}
                      className="w-full md:w-auto"
                    >
                      {loading ? (
                        <>
                          <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                          Guardando...
                        </>
                      ) : (
                        <>
                          <Layers className="mr-2 h-4 w-4" />
                          {/* Nunca «Crear 0»: sin válidas, el CTA descansa desactivado. */}
                          {validCount === 0
                            ? 'Crear diseños'
                            : `Crear ${validCount} diseño${validCount !== 1 ? 's' : ''}`}
                        </>
                      )}
                    </Button>
                  </div>
                </>
              )}
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {confirmOptions && (
        <ConfirmDialog
          open={confirmOpen}
          onOpenChange={handleCancel}
          onConfirm={handleConfirm}
          title={confirmOptions.title}
          description={confirmOptions.description}
          confirmLabel={confirmOptions.confirmText || 'Confirmar'}
          cancelLabel={confirmOptions.cancelText || 'Cancelar'}
          variant={confirmOptions.variant || 'info'}
        />
      )}
    </>
  );
}
