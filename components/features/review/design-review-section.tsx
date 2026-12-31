'use client';

import { useRef, useState } from 'react';
import { formatDistanceToNow } from 'date-fns';
import { es } from 'date-fns/locale';
import { toast } from '@/components/ui/toast';
import { Download, Maximize2 } from 'lucide-react';
import { LinkButton, Skeleton } from 'mochi-ui';
import { PageTransition } from '@/components/ui/page-transition';
import { SkeletonFade } from '@/components/ui/skeleton-fade';
import { Surface } from '@/components/ui/surface';
import { useAuth } from '@/lib/auth/auth-context';
import { cn } from '@/lib/utils';
import { useDesignReview } from '@/lib/hooks/use-design-review';
import { uploadDesignVersion } from '@/lib/hooks/review-actions';
import type { DesignStatus } from '@/lib/types/design';
import {
  ACCEPTED_MIME_TYPES,
  canReviewFromSheet,
  needsDelivery,
  primaryReviewAction,
  type ReviewStatus,
} from '@/lib/utils/review';
import { ReviewImage } from './review-image';
import { ReviewZoomDialog } from './review-zoom-dialog';
import { VoteList } from './vote-list';

/**
 * La revisión de un diseño para su ficha: saber si te toca revisarla, cuál es la acción
 * principal y subir otra versión de lo ya entregado. La ficha lo usa una vez y reparte:
 * la acción principal va a su pie, la imagen a `DesignReviewHero`, la versión y los votos
 * a `DesignReviewSection`, y subir a su «⋯». Lo que queda por entregar se sube desde la
 * ventana de entregar (`deliver-dialog.tsx`).
 */
export function useDesignReviewActions({
  designId,
  designerId,
  designStatus,
  knownStatus,
  onChanged,
}: {
  designId: string | null;
  designerId?: string | null;
  designStatus?: DesignStatus;
  /** El estado que consta en el propio diseño, que se sabe antes que la revisión. */
  knownStatus?: ReviewStatus | null;
  /** Tras subir: la ficha y las listas tienen que enterarse de que ya está entregado. */
  onChanged: () => void;
}) {
  const { review, isLoading, mutate } = useDesignReview(designId);
  const { user } = useAuth();
  const inputRef = useRef<HTMLInputElement>(null);
  const [uploading, setUploading] = useState(false);

  const status = review?.review_status ?? null;
  const latest = review?.versions[0] ?? null;
  // Qué toca hacer lo dice el propio diseño, que cambia al momento al entregar; la revisión
  // se vuelve a pedir y tarda algo más.
  const own = knownStatus ?? null;
  const canReview = canReviewFromSheet({
    status: own,
    hasVersion: !!latest,
    userId: user?.id,
    designerId,
    uploadedBy: latest?.uploaded_by,
    voterIds: (review?.votes ?? []).map((v) => v.reviewer_id),
  });
  // Mientras carga algo que espera revisión no se propone nada: puede que te toque revisarlo,
  // y «Entregar» saldría un instante y cambiaría.
  const waiting = own === 'pending' && isLoading;
  const primary =
    !designId || !designStatus || waiting ? null : primaryReviewAction({ designStatus, status: own, canReview });

  // Mientras carga, qué va a haber, para guardarle el sitio: con estado hay imagen, y puede
  // tocar revisarla.
  const expects =
    designId && isLoading
      ? {
          version: !!knownStatus,
          approved: knownStatus === 'approved',
          changes: knownStatus === 'changes',
          action:
            (!!designStatus && needsDelivery({ status: designStatus, review_status: knownStatus })) ||
            (knownStatus === 'pending' && !!user && designerId !== user.id),
        }
      : null;

  const handleFile = async (file: File | undefined) => {
    if (!file || !designId) return;
    setUploading(true);
    try {
      await uploadDesignVersion(designId, file);
      toast.success(latest ? 'Versión nueva subida. Vuelve al feed de revisión.' : 'Subido. Ya está en el feed de revisión.');
      await mutate();
      onChanged();
    } catch (err: unknown) {
      toast.error(err instanceof Error ? err.message : 'No se ha podido subir la imagen');
    } finally {
      setUploading(false);
      if (inputRef.current) inputRef.current.value = '';
    }
  };

  const fileInput = (
    <input
      ref={inputRef}
      type="file"
      accept={ACCEPTED_MIME_TYPES.join(',')}
      className="hidden"
      onChange={(e) => void handleFile(e.target.files?.[0])}
    />
  );

  return {
    review,
    isLoading,
    status,
    latest,
    primary,
    expects,
    uploading,
    pickFile: () => inputRef.current?.click(),
    fileInput,
    refresh: () => mutate(),
  };
}

export type DesignReviewActions = ReturnType<typeof useDesignReviewActions>;

/** La caja de la imagen, igual con ella que esperándola. */
const HERO_BOX = 'aspect-[4/5] max-h-[46vh] w-full rounded-nested';

/**
 * La imagen de la última versión, en grande: es lo que se revisa, así que manda en
 * la ficha (fase C del plan de Mochi, 2026-12-01). Se toca para verla a tamaño
 * completo. Sin versión no se pinta nada.
 */
export function DesignReviewHero({ designTitle, actions }: { designTitle: string; actions: DesignReviewActions }) {
  const { latest, expects } = actions;
  const [zoomOpen, setZoomOpen] = useState(false);
  if (!latest) return expects?.version ? <div className={cn(HERO_BOX, 'bg-muted')} /> : null;
  return (
    <>
      <button
        type="button"
        onClick={() => setZoomOpen(true)}
        aria-label="Ver el original a tamaño completo"
        // Contenida y no recortada: en una revisión no puede faltar un trozo de la
        // imagen. Lo que sobra a los lados queda en gris.
        className={cn(
          HERO_BOX,
          'relative block overflow-hidden bg-muted outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2'
        )}
      >
        <ReviewImage src={latest.preview_url} alt={designTitle} className="h-full w-full object-contain" />
        <span
          aria-hidden
          className="absolute bottom-3 right-3 flex h-9 w-9 items-center justify-center rounded-full bg-white/90 text-[#0D0D0E] shadow-raised"
        >
          <Maximize2 className="h-4 w-4" />
        </span>
      </button>
      <ReviewZoomDialog open={zoomOpen} onOpenChange={setZoomOpen} src={latest.original_url} title={designTitle} />
    </>
  );
}

/**
 * La revisión, en su tarjeta: qué versión es y cuándo se subió, el original para
 * descargar, quién la aprobó y qué ha dicho cada uno. La etiqueta de estado no
 * está aquí: la ficha enseña una sola, arriba, que junta la entrega y la revisión
 * (`designStateBadge`). Subir otra versión, cuando no es la acción principal, va
 * al «⋯» de la ficha: es raro y no merece un botón a la vista.
 */
export function DesignReviewSection({ designId, actions }: { designId: string; actions: DesignReviewActions }) {
  const { review, isLoading, status, latest, expects } = actions;

  // Sin nada subido no va a salir ninguna tarjeta. Con algo, se le guarda el sitio. No se
  // sabe cuántos han opinado, pero sí que alguien lo ha hecho si está aprobado o con
  // cambios (y entonces suele traer motivo o nota: una línea más).
  if (isLoading ? !expects?.version : !latest) return null;

  return (
    <PageTransition entrance={false} loading={isLoading} skeleton={<ReviewSectionSkeleton expects={expects} />}>
      {latest && (
        <Surface as="section" variant="inset" aria-label="Revisión" className="space-y-3">
          <div className="flex items-center justify-between gap-3">
            <p className="min-w-0 text-sm text-muted-foreground">
              Versión {latest.version} · subida{' '}
              {formatDistanceToNow(new Date(latest.created_at), { addSuffix: true, locale: es })}
            </p>
            <LinkButton
              variant="surface"
              size="sm"
              href={`/api/designs/${designId}/versions/${latest.id}/download`}
              icon={<Download className="h-4 w-4" />}
            >
              Original
            </LinkButton>
          </div>
          {status === 'approved' && review?.approved_by_name && (
            <p className="text-sm text-muted-foreground">Aprobado por {review.approved_by_name}</p>
          )}
          <VoteList votes={review?.votes ?? []} />
        </Surface>
      )}
    </PageTransition>
  );
}

function ReviewSectionSkeleton({ expects }: { expects: DesignReviewActions['expects'] }) {
  return (
    <SkeletonFade>
      <Surface variant="inset" className="space-y-3" role="status" aria-label="Cargando la revisión">
        <div className="flex items-center justify-between gap-3">
          <Skeleton shape="block" width={176} height={14} />
          <Skeleton shape="block" width={104} height="var(--mochi-button-height-sm, 36px)" style={{ borderRadius: 'var(--mochi-radius-full)' }} />
        </div>
        {expects?.approved && (
          <div className="flex h-5 items-center">
            <Skeleton shape="block" width={136} height={14} />
          </div>
        )}
        {(expects?.approved || expects?.changes) && (
          <div className={cn('flex items-start gap-2.5', expects?.changes ? 'h-12' : 'h-8')}>
            <Skeleton shape="circle" size={32} />
            <Skeleton shape="block" width={160} height={16} className="mt-2" />
          </div>
        )}
      </Surface>
    </SkeletonFade>
  );
}
