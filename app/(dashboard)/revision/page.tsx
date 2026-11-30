'use client';

import { Suspense, useCallback, useEffect, useMemo, useState } from 'react';
import { useSearchParams } from 'next/navigation';
import { AnimatePresence } from 'framer-motion';
import { toast } from 'sonner';
import { Check, Loader2, PenLine, ScanEye } from 'lucide-react';
import { DashboardPage } from '@/components/ui/dashboard-page';
import { Skeleton } from '@/components/ui/skeleton';
import { Surface } from '@/components/ui/surface';
import { ReviewCard, type SwipeDirection } from '@/components/features/review/review-card';
import { ChangesDialog } from '@/components/features/review/changes-dialog';
import { ReviewZoomDialog } from '@/components/features/review/review-zoom-dialog';
import { useAuth } from '@/lib/auth/auth-context';
import { useReviewFeed } from '@/lib/hooks/use-review-feed';
import { submitReview } from '@/lib/hooks/review-actions';
import type { ReviewFeedItem, ReviewFeedResponse } from '@/lib/types/review';
import type { ReviewReason, ReviewStatus, ReviewVerdict } from '@/lib/utils/review';

function RevisionSkeleton() {
  return (
    <div className="mx-auto w-full max-w-xl space-y-4">
      <Skeleton className="aspect-[4/5] w-full rounded-2xl" />
      <div className="grid grid-cols-2 gap-3">
        <Skeleton className="h-12 rounded-xl" />
        <Skeleton className="h-12 rounded-xl" />
      </div>
    </div>
  );
}

/** Qué se le dice a quien acaba de opinar, según cómo queda el diseño. */
function resultMessage(status: ReviewStatus, item: ReviewFeedItem): string {
  // Sin diseñador asignado no hay a quién avisar, y no se promete.
  const notice = item.designer_name ? ` Se lo avisamos a ${item.designer_name}.` : '';
  if (status === 'approved') return `Aprobado.${notice}`;
  if (status === 'changes') return `Cambios pedidos.${notice}`;
  return 'Visto bueno apuntado. Lo cierra un responsable.';
}

// useSearchParams pide un Suspense por encima (Next), como en /disenos.
export default function RevisionPage() {
  return (
    <Suspense fallback={<RevisionSkeleton />}>
      <RevisionContent />
    </Suspense>
  );
}

function RevisionContent() {
  const { access } = useAuth();
  const canApprove = access.can('aprobar_disenos');
  const { feed, waitingOnOthers, isLoading, error, mutate } = useReviewFeed();

  // ?d=… viene del aviso: ese diseño va primero, aunque no sea el más antiguo.
  const focusId = useSearchParams().get('d');
  const ordered = useMemo(() => {
    const focused = feed.find((i) => i.design.id === focusId);
    return focused ? [focused, ...feed.filter((i) => i !== focused)] : feed;
  }, [feed, focusId]);
  const current = ordered[0] ?? null;

  const [busy, setBusy] = useState(false);
  const [exitDirection, setExitDirection] = useState<SwipeDirection | null>(null);
  // El cuadro de cambios se ata al diseño sobre el que se abrió: si el feed se
  // recarga mientras está abierto (al volver a la pestaña) y ese diseño ya no está,
  // el voto no debe caer en el siguiente.
  const [changesItem, setChangesItem] = useState<ReviewFeedItem | null>(null);
  const changesOpen = changesItem !== null;
  const [zoomOpen, setZoomOpen] = useState(false);

  const send = useCallback(
    async (item: ReviewFeedItem, verdict: ReviewVerdict, extra?: { reasons: ReviewReason[]; note: string }) => {
      setBusy(true);
      setExitDirection(verdict === 'approve' ? 'right' : 'left');
      const without = (data?: ReviewFeedResponse): ReviewFeedResponse => ({
        feed: (data?.feed ?? []).filter((i) => i.design.id !== item.design.id),
        waiting_on_others: data?.waiting_on_others ?? 0,
      });
      let status: ReviewStatus | null = null;
      try {
        // Sale de la pila al momento; si el servidor dice que no, vuelve.
        await mutate(
          async (data) => {
            status = await submitReview(item.design.id, {
              version_id: item.version.id,
              verdict,
              reasons: extra?.reasons,
              note: extra?.note || null,
            });
            return without(data);
          },
          { optimisticData: (data) => without(data), rollbackOnError: true, revalidate: true }
        );
        setChangesItem(null);
        if (status) toast.success(resultMessage(status, item));
      } catch (err: unknown) {
        setExitDirection(null);
        toast.error(err instanceof Error ? err.message : 'No se ha podido guardar tu revisión');
      } finally {
        setBusy(false);
      }
    },
    [mutate]
  );

  const handleSwipe = useCallback(
    (direction: SwipeDirection) => {
      if (!current || busy) return;
      if (direction === 'right') void send(current, 'approve');
      else setChangesItem(current);
    },
    [current, busy, send]
  );

  // Flechas del teclado en el ordenador, salvo con un cuadro abierto.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (changesOpen || zoomOpen || e.target instanceof HTMLTextAreaElement || e.target instanceof HTMLInputElement) return;
      if (e.key === 'ArrowRight') handleSwipe('right');
      if (e.key === 'ArrowLeft') handleSwipe('left');
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [changesOpen, zoomOpen, handleSwipe]);

  const subtitle = isLoading
    ? undefined
    : ordered.length > 0
      ? `${ordered.length} por revisar · desliza a la derecha si vale, a la izquierda para pedir cambios`
      : undefined;

  return (
    <DashboardPage
      title="Revisión"
      icon={ScanEye}
      subtitle={subtitle}
      loading={isLoading}
      skeleton={<RevisionSkeleton />}
      maxWidth="2xl"
    >
      {error ? (
        <Surface className="mx-auto max-w-xl text-center text-sm text-muted-foreground">
          No se ha podido cargar el feed. Comprueba la conexión y recarga.
        </Surface>
      ) : !current ? (
        <Surface className="mx-auto max-w-xl space-y-1 py-10 text-center">
          <p className="font-heading text-lg font-semibold">Nada por revisar</p>
          <p className="text-sm text-muted-foreground">Cuando alguien suba un diseño, te llegará un aviso.</p>
          {waitingOnOthers > 0 && (
            <p className="pt-2 text-sm text-muted-foreground">
              {waitingOnOthers === 1
                ? 'Uno que ya revisaste espera a que lo cierre un responsable.'
                : `${waitingOnOthers} que ya revisaste esperan a que los cierre un responsable.`}
            </p>
          )}
        </Surface>
      ) : (
        <div className="mx-auto w-full max-w-xl">
          <AnimatePresence mode="popLayout" custom={exitDirection} onExitComplete={() => setExitDirection(null)}>
            <ReviewCard
              key={current.design.id + current.version.id}
              item={current}
              exitDirection={exitDirection}
              disabled={busy}
              onSwipe={handleSwipe}
              onZoom={() => setZoomOpen(true)}
            />
          </AnimatePresence>

          <div className="mt-4 grid grid-cols-2 gap-3">
            <button
              type="button"
              disabled={busy}
              onClick={() => handleSwipe('left')}
              className="flex h-12 items-center justify-center gap-2 rounded-xl border border-status-warning/40 text-sm font-semibold text-status-warning transition-colors hover:bg-status-warning/10 disabled:opacity-60"
            >
              <PenLine className="h-4 w-4" />
              Pedir cambios
            </button>
            <button
              type="button"
              disabled={busy}
              onClick={() => handleSwipe('right')}
              className="flex h-12 items-center justify-center gap-2 rounded-xl bg-status-success text-sm font-semibold text-white transition-opacity hover:opacity-90 disabled:opacity-60"
            >
              {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <Check className="h-4 w-4" />}
              {canApprove ? 'Aprobar' : 'Visto bueno'}
            </button>
          </div>
          {!canApprove && (
            <p className="mt-3 text-center text-xs text-muted-foreground">
              Tu visto bueno queda apuntado; lo da por aprobado un responsable.
            </p>
          )}

          {changesItem && (
            // La key lo monta de cero para cada diseño: no arrastra motivos ni nota.
            <ChangesDialog
              key={changesItem.design.id + changesItem.version.id}
              open
              onOpenChange={(open) => {
                if (!open) setChangesItem(null);
              }}
              designTitle={changesItem.design.title}
              submitting={busy}
              onSubmit={(reasons, note) => void send(changesItem, 'changes', { reasons, note })}
            />
          )}
          <ReviewZoomDialog
            open={zoomOpen}
            onOpenChange={setZoomOpen}
            src={current.version.original_url}
            title={current.design.title}
          />
        </div>
      )}
    </DashboardPage>
  );
}
