import { reviewBadge } from '@/lib/utils/review';
import { cn } from '@/lib/utils';

/** El número de una pestaña, en el acento. Sin nada que contar, no pinta nada. */
export function NavCount({ count, className }: { count: number | undefined; className?: string }) {
  const badge = reviewBadge(count);
  if (!badge) return null;
  return (
    <span
      className={cn(
        'z-10 flex h-[18px] min-w-[18px] items-center justify-center rounded-full bg-primary-deep px-1 text-[11px] font-semibold leading-none tabular-nums text-primary-foreground',
        className
      )}
    >
      <span aria-hidden>{badge.text}</span>
      <span className="sr-only">{badge.label}</span>
    </span>
  );
}
