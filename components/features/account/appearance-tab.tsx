'use client';

import { useEffect, useState } from 'react';
import { useTheme } from 'next-themes';
import { Check } from 'lucide-react';
import { Label } from '@/components/ui/label';
import { cn } from '@/lib/utils';
import { THEME_MODES } from '@/lib/theme/theme-modes';
import { useAccentColor } from '@/lib/theme/use-accent-color';
import { accentSwatch, accentSwatchForeground } from '@/lib/theme/accent-colors';
import { SegmentedControl } from 'mochi-ui';
import type { DefaultView } from '@/lib/hooks/use-user-preferences';

interface AppearanceTabProps {
  defaultView: DefaultView;
  /** A quien solo es de Agentes no le dice nada cómo se abre Diseños: no lo ve. */
  showDesignPreferences: boolean;
  onDefaultViewChange: (v: DefaultView) => void;
}

// Los tres modos viven en lib/theme/theme-modes.ts: aquí y en el menú de
// perfil se pintan los mismos, sin duplicar la lista.

export function AppearanceTab({ defaultView, onDefaultViewChange, showDesignPreferences }: AppearanceTabProps) {
  const { theme, setTheme, resolvedTheme } = useTheme();
  const { accent, setAccent, options: accentOptions } = useAccentColor();
  // Evita mismatch de hidratación: ni el tema ni el acento se conocen en SSR
  const [mounted, setMounted] = useState(false);
  useEffect(() => setMounted(true), []);
  // La muestra refleja el modo activo (sólido en claro, pastel en oscuro).
  // Antes de montar = claro, igual que el render de SSR (sin mismatch).
  const isDark = mounted && resolvedTheme === 'dark';

  return (
    <div className="space-y-lg py-2">
      <div className="space-y-3">
        <Label>Tema</Label>
        {/* Control segmentado de Mochi (fase E del plan, 2026-12-01): tres botones
            sueltos con borde eran tres controles para una sola elección. Antes de
            montar no se marca ninguno: el tema no se conoce en el servidor. */}
        <SegmentedControl
          aria-label="Tema"
          className="w-full md:w-auto"
          options={THEME_MODES.map(({ value, label }) => ({ value, label }))}
          value={mounted ? theme : undefined}
          onValueChange={setTheme}
        />
        <p className="text-sm text-muted-foreground">
          Se aplica al instante y se recuerda en este navegador.
        </p>
      </div>

      <div className="space-y-3">
        <Label>Color de acento</Label>
        <div className="flex flex-wrap gap-3" role="radiogroup" aria-label="Color de acento">
          {accentOptions.map((color) => {
            const active = mounted && accent === color.key;
            return (
              <button
                key={color.key}
                type="button"
                role="radio"
                aria-checked={active}
                aria-label={color.label}
                onClick={() => setAccent(color.key)}
                style={{ backgroundColor: accentSwatch(color, isDark) }}
                className={cn(
                  'flex h-11 w-11 items-center justify-center rounded-full transition-transform md:h-8 md:w-8',
                  'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 ring-offset-background',
                  active
                    ? 'ring-2 ring-foreground/80 ring-offset-2 ring-offset-background'
                    : 'hover:scale-110'
                )}
              >
                {active && (
                  <Check
                    className="h-4 w-4"
                    style={{ color: accentSwatchForeground(color, isDark) }}
                    aria-hidden
                  />
                )}
              </button>
            );
          })}
        </div>
        <p className="text-sm text-muted-foreground">
          Tiñe botones, enlaces y elementos activos. Te sigue en todos tus dispositivos.
        </p>
      </div>

      {showDesignPreferences && (
        <div className="space-y-3">
          <Label>Vista predeterminada de Diseños</Label>
          <SegmentedControl
            aria-label="Vista predeterminada de Diseños"
            className="w-full md:w-auto"
            options={[
              { value: 'list', label: 'Lista' },
              { value: 'calendar', label: 'Calendario' },
            ]}
            value={defaultView}
            onValueChange={(value) => onDefaultViewChange(value as DefaultView)}
          />
          <p className="text-sm text-muted-foreground">
            Cómo se abre la página de Diseños por defecto.
          </p>
        </div>
      )}
    </div>
  );
}
