'use client';

import { useRef, useState } from 'react';

import { TextField } from 'mochi-ui';
import { Popover, PopoverAnchor, PopoverContent } from '@/components/ui/popover';
import { cn } from '@/lib/utils';

export interface SuggestionOption {
  key: string;
  label: string;
  /** Texto pequeño a la derecha, como el club de un jugador. */
  hint?: string;
}

interface SuggestionInputProps {
  id: string;
  /** Va dentro del campo. */
  label: string;
  value: string;
  /** Nombre de la lista para el lector de pantalla. */
  listLabel: string;
  /** Las sugerencias para el valor actual; sin ninguna, no hay lista. */
  options: SuggestionOption[];
  onChange: (value: string) => void;
  /** Qué hacer al elegir una: cada campo decide cómo queda el texto. */
  onPick: (option: SuggestionOption) => void;
}

/**
 * Campo de texto con sugerencias debajo, el de Jugador y los de equipo de la
 * tarjeta. Sigue admitiendo cualquier texto: lo que no se sugiere se escribe a
 * mano, como siempre.
 */
export function SuggestionInput({
  id,
  label,
  value,
  listLabel,
  options,
  onChange,
  onPick,
}: SuggestionInputProps) {
  const inputRef = useRef<HTMLInputElement>(null);
  // Abierta solo mientras se escribe: al elegir o al salir del campo se cierra
  // y no vuelve hasta la siguiente tecla.
  const [typing, setTyping] = useState(false);
  const [active, setActive] = useState(0);

  const open = typing && options.length > 0;
  const listId = `${id}-sugerencias`;

  function pick(option: SuggestionOption) {
    onPick(option);
    setTyping(false);
  }

  return (
    <Popover open={open} onOpenChange={(next) => !next && setTyping(false)}>
      <PopoverAnchor asChild>
        <TextField
          ref={inputRef}
          id={id}
          label={label}
          value={value}
          autoComplete="off"
          role="combobox"
          aria-autocomplete="list"
          aria-expanded={open}
          aria-controls={open ? listId : undefined}
          aria-activedescendant={open ? `${listId}-${active}` : undefined}
          onValueChange={(text) => {
            onChange(text);
            setTyping(true);
            setActive(0);
          }}
          onKeyDown={(e) => {
            // Escape lo atiende la propia capa del popover, que cierra la lista
            // sin cerrar el diálogo de debajo.
            if (!open) return;
            if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
              e.preventDefault();
              const step = e.key === 'ArrowDown' ? 1 : -1;
              setActive((i) => (i + step + options.length) % options.length);
            } else if (e.key === 'Enter') {
              // Sin esto, Enter enviaría el formulario de crear diseños.
              e.preventDefault();
              pick(options[Math.min(active, options.length - 1)]);
            }
          }}
        />
      </PopoverAnchor>
      <PopoverContent
        // El popover se anuncia como diálogo por defecto; aquí la caja entera
        // es la lista de opciones que controla el campo.
        id={listId}
        role="listbox"
        aria-label={listLabel}
        align="start"
        // Por encima de las ventanas de Mochi, que van en la capa 1000.
        className="z-[1050] w-[var(--radix-popover-trigger-width)] rounded-overlay p-xs shadow-overlay"
        // El foco se queda en el campo para seguir escribiendo.
        onOpenAutoFocus={(e) => e.preventDefault()}
        onCloseAutoFocus={(e) => e.preventDefault()}
        // Volver a pulsar en el campo no es «salir»: la lista sigue abierta.
        onInteractOutside={(e) => {
          if (inputRef.current?.contains(e.target as Node)) e.preventDefault();
        }}
      >
        {options.map((option, i) => (
          <div
            key={option.key}
            id={`${listId}-${i}`}
            role="option"
            aria-selected={i === active}
            // Que el campo no pierda el foco al pulsar: el teclado del móvil
            // se queda abierto y la lista no se cierra antes de elegir. En
            // `mousedown` y no en `pointerdown`: cortar este último deja a WebKit
            // (iPhone) sin el clic, y tocar una sugerencia no elegía nada.
            onMouseDown={(e) => e.preventDefault()}
            onClick={() => pick(option)}
            onPointerMove={() => setActive(i)}
            className={cn(
              // Táctil: opciones ≥44px en móvil, como las de los desplegables.
              'flex min-h-11 cursor-pointer select-none items-center gap-3 rounded-row px-3 py-2 text-sm transition-colors duration-200 md:min-h-0 md:py-1.5',
              i === active && 'bg-accent text-accent-foreground'
            )}
          >
            <span className="min-w-0 truncate">{option.label}</span>
            {option.hint && (
              <span className="ml-auto max-w-[50%] shrink-0 truncate text-xs text-muted-foreground">
                {option.hint}
              </span>
            )}
          </div>
        ))}
      </PopoverContent>
    </Popover>
  );
}
