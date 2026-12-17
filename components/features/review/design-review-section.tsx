'use client';

import { useRef, useState } from 'react';
import { formatDistanceToNow } from 'date-fns';
import { es } from 'date-fns/locale';
import { toast } from '@/components/ui/toast';
import { Download, Loader2, Maximize2 } from 'lucide-react';
import { LinkButton } from 'mochi-ui';
import { Surface } from '@/components/ui/surface';
import { useAuth } from '@/lib/auth/auth-context';
import { useDesignReview } from '@/lib/hooks/use-design-review';
import { uploadDesignVersion } from '@/lib/hooks/review-actions';
import { ACCEPTED_MIME_TYPES, canReviewFromSheet, primaryReviewAction } from '@/lib/utils/review';
import { ReviewImage } from './review-image';
import { ReviewZoomDialog } from './review-zoom-dialog';
import { VoteList } from './vote-list';

/**
 * La revisión de un diseño para su ficha: subir la imagen (o una versión nueva
 * tras pedir cambios), saber si te toca revisarla y cuál es la acción principal.
 * La ficha lo usa una vez y reparte: la acción principal va a su pie, la imagen a
 * `DesignReviewHero`, la versión y los votos a `DesignReviewSection`, y subir otra
 * versión (cuando no es lo principal) a su «⋯». Es el único sitio desde el que se sube.
 */
export function useDesignReviewActions({
  designId,
  designerId,
  onChanged,
}: {
  designId: string | null;
  designerId?: string | null;
  /** Tras subir: la ficha y las listas tienen que enterarse de que ya está entregado. */
  onChanged: () => void;
}) {
  const { review, isLoading, mutate } = useDesignReview(designId);
  const { user } = useAuth();
  const inputRef = useRef<HTMLInputElement>(null);
  const [uploading, setUploading] = useState(false);

  const status = review?.review_status ?? null;
  const latest = review?.versions[0] ?? null;
  const canReview = canReviewFromSheet({
    status,
    hasVersion: !!latest,
    userId: user?.id,
    designerId,
    uploadedBy: latest?.uploaded_by,
    voterIds: (review?.votes ?? []).map((v) => v.reviewer_id),
  });
  // Mientras carga no se propone nada: «Subir» saldría un instante y cambiaría.
  const primary = isLoading || !review ? null : primaryReviewAction({ hasVersion: !!latest, status, canReview });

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
    uploading,
    pickFile: () => inputRef.current?.click(),
    fileInput,
  };
}

export type DesignReviewActions = ReturnType<typeof useDesignReviewActions>;

/**
 * La imagen de la última versión, en grande: es lo que se revisa, así que manda en
 * la ficha (fase C del plan de Mochi, 2026-12-01). Se toca para verla a tamaño
 * completo. Sin versión todavía no se pinta nada: la acción de abajo ya dice «Subir».
 */
export function DesignReviewHero({ designTitle, actions }: { designTitle: string; actions: DesignReviewActions }) {
  const { latest } = actions;
  const [zoomOpen, setZoomOpen] = useState(false);
  if (!latest) return null;
  return (
    <>
      <button
        type="button"
        onClick={() => setZoomOpen(true)}
        aria-label="Ver el original a tamaño completo"
        // Contenida y no recortada: en una revisión no puede faltar un trozo de la
        // imagen. Lo que sobra a los lados queda en gris.
        className="relative block aspect-[4/5] max-h-[46vh] w-full overflow-hidden rounded-nested bg-muted outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2"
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
  const { review, isLoading, status, latest } = actions;

  if (isLoading) {
    return <Loader2 className="h-4 w-4 animate-spin text-muted-foreground" aria-label="Cargando la revisión" />;
  }
  if (!latest) return null;

  return (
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
  );
}
