'use client';

import { useRef, useState } from 'react';
import Link from 'next/link';
import { formatDistanceToNow } from 'date-fns';
import { es } from 'date-fns/locale';
import { toast } from 'sonner';
import { Download, Loader2, ScanEye, Upload } from 'lucide-react';
import { useAuth } from '@/lib/auth/auth-context';
import { useDesignReview } from '@/lib/hooks/use-design-review';
import { uploadDesignVersion } from '@/lib/hooks/review-actions';
import { ACCEPTED_MIME_TYPES, reviewStatusLabel, type ReviewStatus } from '@/lib/utils/review';
import { cn } from '@/lib/utils';
import { ReviewImage } from './review-image';
import { ReviewZoomDialog } from './review-zoom-dialog';
import { VoteList } from './vote-list';

const STATUS_TONE: Record<ReviewStatus | 'none', string> = {
  none: 'bg-muted text-muted-foreground',
  pending: 'bg-primary/10 text-primary',
  changes: 'bg-status-warning/10 text-status-warning',
  approved: 'bg-status-success/10 text-status-success',
};

/**
 * La revisión dentro de la ficha de un diseño: subir la imagen (o una versión
 * nueva tras pedir cambios), ver qué ha dicho cada cual y descargar el original.
 * Es el único sitio desde el que se sube: así hay un solo punto de subida.
 */
export function DesignReviewSection({
  designId,
  designTitle,
  designerId,
  onChanged,
}: {
  designId: string;
  designTitle: string;
  designerId?: string | null;
  /** Tras subir: la ficha y las listas tienen que enterarse de que ya está entregado. */
  onChanged: () => void;
}) {
  const { review, isLoading, mutate } = useDesignReview(designId);
  const { user } = useAuth();
  const inputRef = useRef<HTMLInputElement>(null);
  const [uploading, setUploading] = useState(false);
  const [zoomOpen, setZoomOpen] = useState(false);

  const status = review?.review_status ?? null;
  const latest = review?.versions[0] ?? null;
  // Subir es la acción principal mientras no haya nada o se hayan pedido cambios.
  const uploadIsPrimary = !latest || status === 'changes';
  // Los avisos traen aquí (la ficha existe también en producción): si te toca
  // revisarlo, un botón te lleva al feed con este diseño delante.
  const canReviewHere =
    status === 'pending' &&
    !!latest &&
    !!user &&
    designerId !== user.id &&
    latest.uploaded_by !== user.id &&
    !(review?.votes ?? []).some((v) => v.reviewer_id === user.id);

  const handleFile = async (file: File | undefined) => {
    if (!file) return;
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

  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between">
        <span className="text-sm text-muted-foreground">Revisión</span>
        {isLoading ? (
          <Loader2 className="h-4 w-4 animate-spin text-muted-foreground" />
        ) : (
          <span className={cn('rounded-full px-2.5 py-0.5 text-xs font-medium', STATUS_TONE[status ?? 'none'])}>
            {reviewStatusLabel(status)}
          </span>
        )}
      </div>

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
              <p className="text-status-success">Aprobado por {review.approved_by_name}</p>
            )}
            <VoteList votes={review?.votes ?? []} />
          </div>
        </div>
      )}

      {canReviewHere && (
        <Link
          href={`/revision?d=${designId}`}
          className="flex h-11 w-full items-center justify-center gap-2 rounded-xl bg-primary text-sm font-semibold text-primary-foreground transition-colors hover:bg-primary/90 md:h-10"
        >
          <ScanEye className="h-4 w-4" />
          Revisar
        </Link>
      )}

      <input
        ref={inputRef}
        type="file"
        accept={ACCEPTED_MIME_TYPES.join(',')}
        className="hidden"
        onChange={(e) => void handleFile(e.target.files?.[0])}
      />
      <div className={cn('grid gap-2', latest ? 'grid-cols-2' : 'grid-cols-1')}>
        <button
          type="button"
          disabled={uploading}
          onClick={() => inputRef.current?.click()}
          className={cn(
            'flex h-11 items-center justify-center gap-2 rounded-xl text-sm font-semibold transition-colors disabled:opacity-60 md:h-10',
            uploadIsPrimary
              ? 'bg-primary text-primary-foreground hover:bg-primary/90'
              : 'border border-border font-medium hover:bg-muted/40'
          )}
        >
          {uploading ? <Loader2 className="h-4 w-4 animate-spin" /> : <Upload className="h-4 w-4" />}
          {uploading ? 'Subiendo…' : latest ? 'Nueva versión' : 'Subir a revisión'}
        </button>
        {latest && (
          <a
            href={`/api/designs/${designId}/versions/${latest.id}/download`}
            className="flex h-11 items-center justify-center gap-2 rounded-xl border border-border text-sm font-medium transition-colors hover:bg-muted/40 md:h-10"
          >
            <Download className="h-4 w-4" />
            Original
          </a>
        )}
      </div>

      {latest && (
        <ReviewZoomDialog
          open={zoomOpen}
          onOpenChange={setZoomOpen}
          src={latest.original_url}
          title={designTitle}
        />
      )}
    </div>
  );
}
