import { Card, CardContent } from '@/components/ui/card';
import { Button, LinkButton, Tooltip } from 'mochi-ui';
import { cn } from '@/lib/utils';

interface EmptyStateProps {
  title?: string;
  description?: string;
  actionLabel?: string;
  onAction?: () => void;
  actionHref?: string;
  actionDisabled?: boolean;
  actionDisabledReason?: string;
  className?: string;
}

export function EmptyState({
  title = 'No hay elementos',
  description,
  actionLabel,
  onAction,
  actionHref,
  actionDisabled = false,
  actionDisabledReason,
  className,
}: EmptyStateProps) {
  return (
    <Card className={cn('border-border', className)}>
      <CardContent className="flex h-64 items-center justify-center">
        <div className="text-center space-y-3">
          {/* Con frase, el título va encima, como en los vacíos de Mi semana y Semana.
              Antes solo se pintaba la frase y el título se perdía (F1.8 de la
              auditoría del 2026-12-02), también el de cuando no cargan los diseños. */}
          {description ? (
            <div className="space-y-1">
              <p className="font-medium text-foreground">{title}</p>
              <p className="text-sm text-muted-foreground">{description}</p>
            </div>
          ) : (
            <p className="text-muted-foreground">{title}</p>
          )}
          {(actionLabel && onAction) || actionHref ? (
            <div>
              {onAction ? (
                <Tooltip
                  content={actionDisabledReason}
                  disabled={!actionDisabled || !actionDisabledReason}
                >
                  {/* El span recibe el ratón: un botón desactivado no lo recibe. */}
                  <span className="inline-flex">
                    <Button variant="accent" onClick={onAction} disabled={actionDisabled}>
                      {actionLabel}
                    </Button>
                  </span>
                </Tooltip>
              ) : actionHref ? (
                <LinkButton variant="accent" href={actionHref}>
                  {actionLabel}
                </LinkButton>
              ) : null}
            </div>
          ) : null}
        </div>
      </CardContent>
    </Card>
  );
}


