import { Surface } from '@/components/ui/surface';
import { Button } from 'mochi-ui';
import { AlertCircle } from 'lucide-react';
import { cn } from '@/lib/utils';

interface ErrorStateProps {
  title?: string;
  message?: string;
  onRetry?: () => void;
  retryLabel?: string;
  className?: string;
}

export function ErrorState({
  title = 'Error',
  message = 'Algo ha fallado. Inténtalo de nuevo.',
  onRetry,
  retryLabel = 'Reintentar',
  className,
}: ErrorStateProps) {
  return (
    <Surface
      className={cn(
        'flex min-h-64 items-center justify-center border-destructive/30 bg-destructive/10',
        className
      )}
    >
      <div className="text-center space-y-3">
        <AlertCircle className="h-12 w-12 text-destructive mx-auto" />
        <div>
          <p className="font-medium text-foreground">{title}</p>
          <p className="text-sm text-muted-foreground mt-1">{message}</p>
        </div>
        {onRetry && (
          <Button variant="surface" onClick={onRetry} className="mt-4">
            {retryLabel}
          </Button>
        )}
      </div>
    </Surface>
  );
}
