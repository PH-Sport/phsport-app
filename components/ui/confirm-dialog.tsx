'use client';

import * as React from 'react';
import Image from 'next/image';
import { AlertTriangle, Trash2, Info } from 'lucide-react';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Button } from 'mochi-ui';
import { cn } from '@/lib/utils';

export type ConfirmDialogVariant = 'danger' | 'warning' | 'info';

interface ConfirmDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onConfirm: () => void;
  title: string;
  description?: string;
  confirmLabel?: string;
  cancelLabel?: string;
  variant?: ConfirmDialogVariant;
  loading?: boolean;
  /** URL de imagen personalizada para usar en lugar del icono del variant */
  customIcon?: string;
}

const variantConfig = {
  danger: {
    icon: Trash2,
    iconClassName: 'text-destructive',
    bgClassName: 'bg-destructive/10',
    buttonVariant: 'danger' as const,
  },
  warning: {
    icon: AlertTriangle,
    iconClassName: 'text-status-warning',
    bgClassName: 'bg-status-warning/10',
    buttonVariant: 'accent' as const,
  },
  info: {
    icon: Info,
    iconClassName: 'text-status-info',
    bgClassName: 'bg-status-info/10',
    buttonVariant: 'accent' as const,
  },
};

export function ConfirmDialog({
  open,
  onOpenChange,
  onConfirm,
  title,
  description,
  confirmLabel = 'Confirmar',
  cancelLabel = 'Cancelar',
  variant = 'danger',
  loading = false,
  customIcon,
}: ConfirmDialogProps) {
  const config = variantConfig[variant];
  const Icon = config.icon;

  const handleConfirm = () => {
    onConfirm();
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      {/* Móvil: hoja inferior con asa (patrón action-sheet); escritorio: modal centrado. */}
      <DialogContent
        mobileSheet
        className="max-w-md"
        titleOnly={!description}
      >
        <DialogHeader className="flex flex-col items-center text-center gap-4 pb-2">
          {customIcon ? (
            <Image
              src={customIcon}
              alt=""
              width={56}
              height={56}
              className="h-14 w-14 object-contain"
              unoptimized={customIcon.endsWith('.svg')}
            />
          ) : (
            <div
              className={cn(
                'flex h-14 w-14 items-center justify-center rounded-full',
                config.bgClassName
              )}
            >
              <Icon className={cn('h-7 w-7', config.iconClassName)} />
            </div>
          )}
          <div className="space-y-2">
            <DialogTitle className="text-xl">{title}</DialogTitle>
            {description && (
              <DialogDescription className="text-base">
                {description}
              </DialogDescription>
            )}
          </div>
        </DialogHeader>
        <DialogFooter className="flex flex-col-reverse sm:flex-row gap-2 pt-4">
          <Button
            variant="surface"
            fullWidth
            onClick={() => onOpenChange(false)}
            disabled={loading}
          >
            {cancelLabel}
          </Button>
          <Button
            variant={config.buttonVariant}
            fullWidth
            onClick={handleConfirm}
            status={loading ? 'loading' : 'idle'}
            loadingLabel="Procesando"
          >
            {confirmLabel}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
