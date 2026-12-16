'use client';

import React, { useId, useMemo, useRef } from 'react';
import { Button } from 'mochi-ui';
import { Save, Layers, Info, RotateCcw } from 'lucide-react';
import { AppWindow } from '@/components/ui/app-window';
import { useDesigners, useOutsideDesigners } from '@/lib/hooks/use-designers';

import type { Design } from '@/lib/types/design';
import { isOutsideWeek } from '@/lib/utils/design-form';
import { isCardValid, isCardEmpty, cardsWeight } from '@/lib/utils/design-cards';
import { DesignCardItem } from '@/components/features/designs/cards/design-card-item';
import { CardsPanel } from '@/components/features/designs/cards/cards-panel';
import { useDesignSubmit } from '@/lib/hooks/use-design-submit';
import { useDesignDraft } from '@/lib/hooks/use-design-draft';
import { useConfirm } from '@/lib/hooks/use-confirm';
import { useIsMobile } from '@/lib/hooks/use-is-mobile';
import { ConfirmDialog } from '@/components/ui/confirm-dialog';
import { Surface } from '@/components/ui/surface';

interface CreateDesignDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  /** Al editar, con el diseño ya guardado: quien lo enseña no espera a volver a pedirlo. */
  onDesignCreated: (saved?: Design) => void;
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
  // Al editar, también quien lo tiene aunque ya no reparta; al crear, nunca (F1.14).
  const { outside, loading: loadingOutside } = useOutsideDesigners(design ? [design] : []);
  const isMobile = useIsMobile();

  const { cards, openId, setOpenId, addCard, updateCard, removeCard, reset } = useDesignDraft({
    enabled: open,
    design,
  });

  // Los botones van en el pie de la ventana, fuera del formulario: se atan por el id.
  const formId = useId();
  const listRef = useRef<HTMLDivElement>(null);

  const handleAddCard = () => {
    addCard();
    requestAnimationFrame(() => {
      // Quien se desplaza es el cuerpo de la ventana de Mochi, no la lista.
      const body = listRef.current?.closest('.mochi-dialog__body');
      body?.scrollTo({ top: body.scrollHeight, behavior: 'smooth' });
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
    onSuccess: (saved) => {
      reset();
      onDesignCreated(saved);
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
        title: '¿Guardar los cambios?',
        confirmText: 'Guardar cambios',
        cancelText: 'Cancelar',
        variant: 'info',
      });
      if (!ok) return;
    } else {
      if (validCount === 0) return;
      const plural = validCount !== 1;
      const ok = await confirm({
        title: `¿Crear ${validCount} diseño${plural ? 's' : ''}?`,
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
      <AppWindow
        open={open}
        onOpenChange={onOpenChange}
        width={isEditMode ? 672 : 920}
        // Al crear, el borrador se guarda solo y cerrar no pierde nada; al editar, sí.
        form={isEditMode}
        title={isEditMode ? 'Editar Diseño' : 'Crear Diseños'}
        headerActions={
          !isEditMode && hasDraft ? (
            <Button
              variant="surface"
              size="sm"
              iconOnly={isMobile}
              icon={isMobile ? undefined : <RotateCcw className="h-3.5 w-3.5" />}
              aria-label="Empezar de cero"
              onClick={handleReset}
            >
              {isMobile ? <RotateCcw className="h-3.5 w-3.5" /> : 'Empezar de cero'}
            </Button>
          ) : undefined
        }
        actions={
          isEditMode ? (
            <>
              <Button variant="surface" onClick={() => onOpenChange(false)}>
                Cancelar
              </Button>
              <Button
                type="submit"
                form={formId}
                variant="accent"
                icon={<Save className="h-4 w-4" />}
                status={loading ? 'loading' : 'idle'}
                loadingLabel="Guardando"
              >
                Guardar Cambios
              </Button>
            </>
          ) : (
            <>
              <div className="flex w-full flex-wrap items-center justify-center gap-1 text-xs text-muted-foreground md:mr-auto md:w-auto md:justify-start">
                <span>
                  <span className="tabular-nums">{cards.length}</span> diseño
                  {cards.length !== 1 ? 's' : ''} · peso{' '}
                  <span className="tabular-nums">{cardsWeight(cards)}</span>
                </span>
                {incompleteCount > 0 && (
                  <span className="text-status-warning">
                    · <span className="tabular-nums">{incompleteCount}</span> incompleto
                    {incompleteCount !== 1 ? 's' : ''}
                  </span>
                )}
              </div>
              {/* En móvil la salida es la X de la cabecera; un solo botón manda. */}
              <div className="hidden md:block">
                <Button variant="surface" onClick={() => onOpenChange(false)}>
                  Cancelar
                </Button>
              </div>
              <div className="w-full md:w-auto">
                <Button
                  type="submit"
                  form={formId}
                  variant="accent"
                  fullWidth={isMobile}
                  icon={<Layers className="h-4 w-4" />}
                  disabled={validCount === 0}
                  status={loading ? 'loading' : 'idle'}
                  loadingLabel="Guardando"
                >
                  {/* Nunca «Crear 0»: sin válidas, el botón descansa desactivado. */}
                  {validCount === 0
                    ? 'Crear diseños'
                    : `Crear ${validCount} diseño${validCount !== 1 ? 's' : ''}`}
                </Button>
              </div>
            </>
          )
        }
      >
        <form id={formId} onSubmit={handleFormSubmit}>
          {outsideWeekCount > 0 && weekRangeLabel && (
            <Surface
              variant="inset"
              padded={false}
              className="mb-3 flex items-start gap-2 border-status-warning/30 bg-status-warning/5 p-3 text-sm text-status-warning"
            >
              <Info className="mt-0.5 h-4 w-4 shrink-0" />
              <div>
                <span className="font-medium">
                  {outsideWeekCount} diseño{outsideWeekCount !== 1 ? 's' : ''}
                </span>{' '}
                {outsideWeekCount !== 1
                  ? 'son de otra semana. Se crean igual, pero no los verás hasta cambiar de semana.'
                  : 'es de otra semana. Se crea igual, pero no lo verás hasta cambiar de semana.'}
              </div>
            </Surface>
          )}

          {isEditMode ? (
            <DesignCardItem
              card={cards[0]}
              index={1}
              open={openId === cards[0].id}
              onToggle={() => setOpenId(openId === cards[0].id ? null : cards[0].id)}
              onChange={(patch) => updateCard(cards[0].id, patch)}
              onRemove={() => undefined}
              canRemove={false}
              designers={[...designers, ...outside]}
              loadingDesigners={loadingDesigners || loadingOutside}
              outsideWeek={isOutsideWeek(cards[0].deadline_at, activeWeekStart, activeWeekEnd)}
            />
          ) : (
            <div ref={listRef}>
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
        </form>
      </AppWindow>

      {/* Siempre montada: así se cierra con su animación. */}
      <ConfirmDialog
        open={confirmOpen}
        onOpenChange={handleCancel}
        onConfirm={handleConfirm}
        title={confirmOptions?.title ?? ''}
        description={confirmOptions?.description}
        confirmLabel={confirmOptions?.confirmText}
        cancelLabel={confirmOptions?.cancelText}
        variant={confirmOptions?.variant || 'info'}
      />
    </>
  );
}
