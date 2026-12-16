import { ReactNode } from 'react';
import { cn } from '@/lib/utils';

interface AuthHeadingProps {
  title: ReactNode;
  subtitle?: ReactNode;
}

/** Encabezado consistente para todas las páginas de auth (login, reset, invite). */
export function AuthHeading({ title, subtitle }: AuthHeadingProps) {
  return (
    <>
      {/* Sin frase debajo, el aire lo pone el título: si no, se pega al primer campo. */}
      <h1 className={cn('text-2xl font-bold text-foreground', subtitle ? 'mb-2' : 'mb-6')}>{title}</h1>
      {subtitle ? <p className="mb-8 text-muted-foreground">{subtitle}</p> : null}
    </>
  );
}
