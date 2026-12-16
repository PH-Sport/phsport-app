'use client';

import * as React from 'react';

import { cn } from '@/lib/utils';

/**
 * Card — superficie mate border-led (modelo de elevación Fase 7).
 * - elevation: 'flat' (default, hairline sin sombra) | 'raised' (interactiva, shadow-raised).
 * - density: 'default' (p-lg, 24px) | 'compact' (p-md, 16px) — la heredan Header/Content/Footer.
 */

type CardDensity = 'default' | 'compact';

const CardDensityContext = React.createContext<CardDensity>('default');

interface CardProps extends React.HTMLAttributes<HTMLDivElement> {
  elevation?: 'flat' | 'raised';
  density?: CardDensity;
}

const Card = React.forwardRef<HTMLDivElement, CardProps>(
  ({ className, elevation = 'flat', density = 'default', ...props }, ref) => (
    <CardDensityContext.Provider value={density}>
      <div
        ref={ref}
        className={cn(
          'rounded-lg border border-border bg-card text-card-foreground transition-colors',
          // Esquinas de los botones de Mochi dentro de la tarjeta (ver `surface.tsx`).
          '[--mochi-nested-radius:var(--mochi-radius-lg-control)]',
          elevation === 'raised' && 'shadow-raised',
          className
        )}
        {...props}
      />
    </CardDensityContext.Provider>
  )
);
Card.displayName = 'Card';

const CardContent = React.forwardRef<HTMLDivElement, React.HTMLAttributes<HTMLDivElement>>(
  ({ className, ...props }, ref) => {
    const density = React.useContext(CardDensityContext);
    return (
      <div
        ref={ref}
        className={cn(density === 'compact' ? 'p-md' : 'p-lg', 'pt-0', className)}
        {...props}
      />
    );
  }
);
CardContent.displayName = 'CardContent';

export { Card, CardContent };
