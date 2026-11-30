'use client';

import { Goal, Palette } from 'lucide-react';
import { useViewAs } from '@/lib/auth/view-as-context';
import type { Department } from '@/lib/utils/access';
import { cn } from '@/lib/utils';

const VIEWS: { value: Department; label: string; icon: typeof Palette }[] = [
  { value: 'creativo', label: 'Creativo', icon: Palette },
  { value: 'agentes', label: 'Agentes', icon: Goal },
];

/**
 * Selector de vista de la cuenta de desarrollador con acceso total (Mario,
 * 2026-11-16): con qué departamento trabaja ahora. No cambia permisos, solo lo
 * que tiene delante; para ver la app como otro rol está «Probar como rol» en
 * Ajustes → Debug. Nadie más lo ve: `devView` es nulo para el resto.
 * Mismo lenguaje que el selector de tema de Apariencia. `onChoose` corre antes de
 * navegar: la hoja del perfil se cierra antes de cambiar de página.
 */
export function DevViewSwitch({ className, onChoose }: { className?: string; onChoose?: () => void }) {
  const { devView, chooseDevView } = useViewAs();
  if (!devView) return null;

  return (
    <div className={cn('grid grid-cols-2 gap-1.5', className)} aria-label="Vista de trabajo" role="group">
      {VIEWS.map(({ value, label, icon: Icon }) => {
        const active = devView === value;
        return (
          <button
            key={value}
            type="button"
            aria-pressed={active}
            onClick={() => {
              if (active) return;
              onChoose?.();
              chooseDevView(value);
            }}
            className={cn(
              'flex min-h-11 items-center justify-center gap-1.5 rounded-md border px-2 text-xs font-medium transition-colors md:min-h-9',
              'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 ring-offset-background',
              active
                ? 'border-primary/50 bg-primary/10 text-foreground'
                : 'border-input text-muted-foreground hover:bg-accent hover:text-accent-foreground'
            )}
          >
            <Icon className="h-3.5 w-3.5" aria-hidden />
            {label}
          </button>
        );
      })}
    </div>
  );
}
