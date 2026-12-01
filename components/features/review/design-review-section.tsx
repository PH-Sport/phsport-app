'use client';

import { useRef, useState } from 'react';
import { formatDistanceToNow } from 'date-fns';
import { es } from 'date-fns/locale';
import { toast } from 'sonner';
import { Loader2 } from 'lucide-react';
import { Button, LinkButton } from 'mochi-ui';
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
 * La ficha lo usa una vez y reparte: la acción principal va a su pie, junto al
 * «⋯», y el resto a `DesignReviewSection`. Es el único sitio desde el que se sube.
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
 * Lo que se ve de la revisión dentro de la ficha: la miniatura (abre el zoom), quién
 * aprobó, los votos y los botones secundarios («Nueva versión» cuando no es la
 * acción principal, y «Original»). Su estado ya no lleva pastilla propia: la ficha
 * enseña una sola etiqueta que junta la entrega y la revisión (`designStateBadge`).
 */
export function DesignReviewSection({
  designId,
  designTitle,
  actions,
}: {
  designId: string;
  designTitle: string;
  actions: DesignReviewActions;
}) {
  const { review, isLoading, status, latest, primary, uploading, pickFile, fileInput } = actions;
  const [zoomOpen, setZoomOpen] = useState(false);
  const showNewVersion = !!latest && primary !== 'new_version';

  return (
    <div className="space-y-3">
      {isLoading && <Loader2 className="h-4 w-4 animate-spin text-muted-foreground" aria-label="Cargando la revisión" />}

      {latest && (
        <div className="flex gap-3">
          <button
            type="button"
            onClick={() => setZoomOpen(true)}
            aria-label="Ver el original a tamaño completo"
            className="h-24 w-20 shrink-0 overflow-hidden rounded-lg border border-border bg-muted"
          >
            <ReviewImage src={latest.preview_url} alt={designTitle} className="h-full w-full object-cover" />
          </button>
          <div className="min-w-0 flex-1 space-y-2 text-sm">
            <p className="text-muted-foreground">
              Versión {latest.version} · subida{' '}
              {formatDistanceToNow(new Date(latest.created_at), { addSuffix: true, locale: es })}
            </p>
            {status === 'approved' && review?.approved_by_name && (
              <p className="text-muted-foreground">Aprobado por {review.approved_by_name}</p>
            )}
            <VoteList votes={review?.votes ?? []} />
          </div>
        </div>
      )}

      {fileInput}
      {latest && (
        <div className="flex gap-2">
          {showNewVersion && (
            <Button
              variant="surface"
              size="sm"
              fullWidth
              status={uploading ? 'loading' : 'idle'}
              loadingLabel="Subiendo"
              onClick={pickFile}
            >
              Nueva versión
            </Button>
          )}
          <LinkButton variant="surface" size="sm" fullWidth href={`/api/designs/${designId}/versions/${latest.id}/download`}>
            Original
          </LinkButton>
        </div>
      )}

      {latest && (
        <ReviewZoomDialog open={zoomOpen} onOpenChange={setZoomOpen} src={latest.original_url} title={designTitle} />
      )}
    </div>
  );
}
