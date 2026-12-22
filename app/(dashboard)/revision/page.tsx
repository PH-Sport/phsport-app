'use client';

import { Suspense, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { AnimatePresence } from 'framer-motion';
import { toast } from '@/components/ui/toast';
import { useSWRConfig } from 'swr';
import { ScanEye } from 'lucide-react';
import { Button, Skeleton, type ButtonStatus } from 'mochi-ui';
import { DashboardPage } from '@/components/ui/dashboard-page';
import { PageContainer } from '@/components/ui/page-container';
import { Surface } from '@/components/ui/surface';
import { ReviewCard, type SwipeDirection } from '@/components/features/review/review-card';
import { ReviewDetails } from '@/components/features/review/review-details';
import { ChangesDialog } from '@/components/features/review/changes-dialog';
import { ReviewZoomDialog } from '@/components/features/review/review-zoom-dialog';
import { useAuth } from '@/lib/auth/auth-context';
import { useReviewFeed } from '@/lib/hooks/use-review-feed';
import { markReviewFeedSeen, submitReview } from '@/lib/hooks/review-actions';
import { REVIEW_COUNT_KEY } from '@/lib/hooks/use-review-count';
import type { ReviewFeedItem, ReviewFeedResponse } from '@/lib/types/review';
import { decideReview, newestShown, reviewKeyAction, type ReviewReason, type ReviewStatus, type ReviewVerdict } from '@/lib/utils/review';
import { buildDemoFeed, DEMO_PARAM, requeueDemo } from '@/lib/utils/review-demo';
import { getDesignName } from '@/lib/utils/design-list';
import { cn } from '@/lib/utils';

/** En la demostración no hay red: una pausa corta para que se vea el botón cargando. */
const DEMO_DELAY_MS = 350;

/**
 * En el ordenador, la imagen a la izquierda y los datos con los botones a la derecha
 * (P2.2), en un alto que cabe en la ventana: lo de fuera es la cabecera y los márgenes
 * de la página, y la demostración suma su aviso. Con tope arriba, para que en una
 * pantalla grande no quede una franja gris encima y debajo de la imagen; y abajo, para
 * que en una ventana muy baja la imagen siga viéndose.
 */
const COLUMNS =
  'lg:grid lg:max-w-none lg:min-h-[24rem] lg:max-h-[52rem] lg:grid-cols-[minmax(0,1fr)_20rem] lg:grid-rows-[minmax(0,1fr)_auto] lg:gap-x-6 lg:gap-y-5';
const COLUMNS_HEIGHT = 'lg:h-[calc(100dvh-9.25rem)]';
const COLUMNS_HEIGHT_DEMO = 'lg:h-[calc(100dvh-14.25rem)]';

// Las medidas van en `style` y no en clases: las reglas de Mochi para el hueco
// pesan más que una clase suelta y la taparían.
function RevisionSkeleton() {
  return (
    <PageContainer maxWidth="5xl">
      {/* El alto del título con su frase, que en el móvil ocupa dos líneas. */}
      <div className="h-[4.5rem] space-y-2 md:h-[3.75rem]">
        <Skeleton shape="block" width={160} height={32} />
        <Skeleton shape="block" width="60%" height={16} />
      </div>
      <div className={cn('mx-auto w-full max-w-xl space-y-4 lg:space-y-0', COLUMNS, COLUMNS_HEIGHT)}>
        {/* La tarjeta: en el móvil lleva debajo de la imagen el nombre, el partido y la entrega. */}
        <div className="overflow-hidden rounded-[var(--mochi-radius-lg)] border border-border lg:row-span-2 lg:h-full lg:border-0">
          <Skeleton
            shape="block"
            height="auto"
            className="max-h-[46dvh] md:max-h-[56vh] lg:!h-full lg:!max-h-none"
            style={{ aspectRatio: '4 / 5', borderRadius: 0 }}
          />
          <div className="p-md sm:p-lg lg:hidden">
            <div className="flex h-[68px] flex-col justify-between py-1">
              <Skeleton shape="block" width="60%" height={20} />
              <Skeleton shape="block" width="45%" height={14} />
              <Skeleton shape="block" width="70%" height={12} />
            </div>
          </div>
        </div>
        <div className="hidden space-y-3 lg:block">
          <Skeleton shape="block" width="75%" height={28} />
          <Skeleton shape="block" width="50%" height={18} />
        </div>
        {/* `flex: 1 1 0` a mano: el hueco de Mochi trae `flex: none` y ancho del
            100 %, así que dos en fila no se reparten la línea: la segunda se sale
            por la derecha, el móvil ve una página el doble de ancha, se aleja para
            que quepa y la barra de abajo desaparece hasta que llega el feed. */}
        <div className="flex gap-3 lg:mb-7 lg:grid">
          <Skeleton shape="block" height={44} style={{ flex: '1 1 0', borderRadius: 'var(--mochi-radius-full)' }} />
          <Skeleton shape="block" height={44} style={{ flex: '1 1 0', borderRadius: 'var(--mochi-radius-full)' }} />
        </div>
      </div>
    </PageContainer>
  );
}

/** Cuánto se ve el check del botón tras aprobar, antes de volver a su texto. */
const APPROVED_CHECK_MS = 900;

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
  const searchParams = useSearchParams();
  const live = useReviewFeed();

  // ?demo=1: la demostración para enseñar el feed (lib/utils/review-demo.ts). La
  // fila se crea en el navegador y no en el servidor, porque las fechas de entrega
  // salen de la hora de quien mira.
  const demo = searchParams.get(DEMO_PARAM) === '1';
  const [demoFeed, setDemoFeed] = useState<ReviewFeedItem[] | null>(null);
  useEffect(() => {
    setDemoFeed(demo ? buildDemoFeed(Date.now()) : null);
  }, [demo]);

  const feed = useMemo(() => (demo ? (demoFeed ?? []) : live.feed), [demo, demoFeed, live.feed]);
  const waitingOnOthers = demo ? 0 : live.waitingOnOthers;
  const isLoading = demo ? demoFeed === null : live.isLoading;
  const error = demo ? null : live.error;
  const mutate = live.mutate;
  const { mutate: mutateCache } = useSWRConfig();

  // Cada vez que el feed trae algo distinto: lo ha visto, no hace falta recordárselo.
  const liveReady = !demo && !live.isLoading && !live.error;
  const seenUntil = newestShown(live.feed);
  const waiting = live.feed.length;
  useEffect(() => {
    if (liveReady && seenUntil) void markReviewFeedSeen(seenUntil);
  }, [liveReady, seenUntil]);
  useEffect(() => {
    if (liveReady) void mutateCache(REVIEW_COUNT_KEY);
  }, [liveReady, waiting, mutateCache]);

  // ?d=… viene del aviso: ese diseño va primero, aunque no sea el más antiguo.
  const focusId = searchParams.get('d');
  const ordered = useMemo(() => {
    const focused = feed.find((i) => i.design.id === focusId);
    return focused ? [focused, ...feed.filter((i) => i !== focused)] : feed;
  }, [feed, focusId]);
  const current = ordered[0] ?? null;

  const [busy, setBusy] = useState(false);
  const [approveStatus, setApproveStatus] = useState<ButtonStatus>('idle');
  const approvedTimer = useRef<ReturnType<typeof setTimeout>>();
  useEffect(() => () => clearTimeout(approvedTimer.current), []);
  const [exitDirection, setExitDirection] = useState<SwipeDirection | null>(null);
  // El cuadro de cambios se ata al diseño sobre el que se abrió: si el feed se
  // recarga mientras está abierto (al volver a la pestaña) y ese diseño ya no está,
  // el voto no debe caer en el siguiente. Que esté abierto va aparte porque la
  // ventana de Mochi necesita seguir montada mientras se cierra, para volver al
  // botón; y cada apertura lleva su número para que empiece en blanco.
  const [changesItem, setChangesItem] = useState<ReviewFeedItem | null>(null);
  const [changesOpen, setChangesOpen] = useState(false);
  const [changesSession, setChangesSession] = useState(0);
  const changesButton = useRef<HTMLButtonElement>(null);
  const [zoomOpen, setZoomOpen] = useState(false);

  const send = useCallback(
    async (item: ReviewFeedItem, verdict: ReviewVerdict, extra?: { reasons: ReviewReason[]; note: string }) => {
      setBusy(true);
      clearTimeout(approvedTimer.current);
      if (verdict === 'approve') setApproveStatus('loading');
      setExitDirection(verdict === 'approve' ? 'right' : 'left');
      const without = (data?: ReviewFeedResponse): ReviewFeedResponse => ({
        feed: (data?.feed ?? []).filter((i) => i.design.id !== item.design.id),
        waiting_on_others: data?.waiting_on_others ?? 0,
      });
      let status: ReviewStatus | null = null;
      try {
        if (demo) {
          // Como el de verdad, pero sin red ni base: decide con la misma regla y el
          // ejemplo vuelve al final de la fila.
          await new Promise((resolve) => setTimeout(resolve, DEMO_DELAY_MS));
          const decision = decideReview({ status: 'pending', verdict, canApprove, isAuthor: false, isLatestVersion: true });
          status = 'status' in decision ? decision.status : null;
          setDemoFeed((f) => (f ? requeueDemo(f, item.design.id, Date.now()) : f));
        } else {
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
        }
        setChangesOpen(false);
        if (verdict === 'approve') {
          setApproveStatus('success');
          approvedTimer.current = setTimeout(() => setApproveStatus('idle'), APPROVED_CHECK_MS);
        }
        if (status) toast.success(resultMessage(status, item) + (demo ? ' Es una demostración: no se ha guardado.' : ''));
      } catch (err: unknown) {
        setApproveStatus('idle');
        setExitDirection(null);
        toast.error(err instanceof Error ? err.message : 'No se ha podido guardar tu revisión');
      } finally {
        setBusy(false);
      }
    },
    [mutate, demo, canApprove]
  );

  const handleSwipe = useCallback(
    (direction: SwipeDirection) => {
      if (!current || busy) return;
      if (direction === 'right') {
        void send(current, 'approve');
      } else {
        setChangesItem(current);
        setChangesSession((n) => n + 1);
        setChangesOpen(true);
      }
    },
    [current, busy, send]
  );

  // Flechas del teclado en el ordenador: solo una pulsación limpia y con nada
  // abierto encima. Cualquier menú, ventana o desplegable de la app cuenta, no solo
  // los de esta pantalla: con la campana abierta, → aprobaba (F2.2).
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      const typing = !!target && (target.isContentEditable || ['INPUT', 'TEXTAREA', 'SELECT'].includes(target.tagName));
      const overlayOpen = !!document.querySelector(
        '[role="menu"], [role="dialog"], [role="alertdialog"], [role="listbox"], [data-radix-popper-content-wrapper]'
      );
      const action = reviewKeyAction(e, changesOpen || zoomOpen || typing || overlayOpen);
      if (!action) return;
      e.preventDefault();
      handleSwipe(action === 'approve' ? 'right' : 'left');
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [changesOpen, zoomOpen, handleSwipe]);

  const subtitle = isLoading
    ? undefined
    : demo
      ? 'Demostración · desliza a la derecha si vale, a la izquierda para pedir cambios'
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
      maxWidth="5xl"
    >
      {demo && (
        <p className="mx-auto mb-4 max-w-xl rounded-nested bg-muted px-4 py-2.5 text-center text-sm text-muted-foreground">
          Demostración con diseños inventados: no se guarda nada ni se avisa a nadie.{' '}
          <Link href="/revision" className="font-medium text-foreground underline underline-offset-2">
            Salir
          </Link>
        </p>
      )}
      {error ? (
        <Surface className="mx-auto max-w-xl text-center text-sm text-muted-foreground">
          No se ha podido cargar. Revisa la conexión.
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
          <p className="pt-3 text-sm">
            <Link href={`/revision?${DEMO_PARAM}=1`} className="font-medium text-primary-text underline-offset-2 hover:underline">
              Ver cómo funciona con diseños de ejemplo
            </Link>
          </p>
        </Surface>
      ) : (
        <div className={cn('mx-auto w-full max-w-xl', COLUMNS, demo ? COLUMNS_HEIGHT_DEMO : COLUMNS_HEIGHT)}>
          <div className="relative lg:row-span-2 lg:min-h-0">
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
          </div>
          <ReviewDetails item={current} className="hidden lg:block lg:overflow-y-auto" />

          {/* A todo el ancho y a partes iguales (Mochi 0.4.0).
              En el móvil se quedan pegados encima de la barra de abajo: con nota o
              votos la tarjeta crece y caían debajo de ella. El hueco de abajo es el
              de la barra (h-14 sobre su margen de 0,75rem) más un respiro, y el z-35
              los deja por encima de su fundido (z-30) y por debajo de ella (z-40).
              `contents`: fuera del ordenador este envoltorio no existe, o los botones
              se quedarían pegados a él y no a la pantalla. */}
          <div className="contents lg:block">
            <div className="sticky bottom-[calc(env(safe-area-inset-bottom)+5.25rem)] z-[35] mt-4 flex gap-3 md:static md:z-auto lg:mt-0 lg:flex-col-reverse">
              <Button ref={changesButton} variant="surface" fullWidth disabled={busy} onClick={() => handleSwipe('left')}>
                Pedir cambios
              </Button>
              {/* Matcha y no el negro de Mochi: en oscuro, su negro es un gris casi igual
                  que el del botón de al lado, y aprobar dejaba de destacar. */}
              <Button
                variant="accent"
                fullWidth
                status={approveStatus}
                disabled={busy && approveStatus === 'idle'}
                onClick={() => handleSwipe('right')}
                loadingLabel="Guardando"
                successLabel={canApprove ? 'Aprobado' : 'Visto bueno apuntado'}
              >
                {canApprove ? 'Aprobar' : 'Visto bueno'}
              </Button>
            </div>
            {/* Los atajos, a la vista: solo en el ordenador, que es donde hay teclado. */}
            <p className="mt-3 hidden text-center text-xs text-muted-foreground md:block">
              Con el teclado: ← pide cambios · → {canApprove ? 'aprueba' : 'da el visto bueno'}
            </p>
            {!canApprove && (
              <p className="mt-3 text-center text-xs text-muted-foreground">
                Lo cierra un responsable.
              </p>
            )}
          </div>

          <ReviewZoomDialog
            open={zoomOpen}
            onOpenChange={setZoomOpen}
            src={current.version.original_url}
            title={getDesignName(current.design)}
          />
        </div>
      )}

      {/* Fuera de la tarjeta: si era el último diseño, la pila se vacía al enviar y
          la ventana tiene que poder cerrarse con su animación igualmente. */}
      {changesItem && (
        <ChangesDialog
          open={changesOpen}
          session={changesSession}
          onOpenChange={setChangesOpen}
          origin={changesButton}
          designTitle={getDesignName(changesItem.design)}
          submitting={busy}
          onSubmit={(reasons, note) => void send(changesItem, 'changes', { reasons, note })}
        />
      )}
    </DashboardPage>
  );
}
