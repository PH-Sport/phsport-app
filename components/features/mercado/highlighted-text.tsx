import { Fragment } from 'react';
import { highlightParts } from '@/lib/utils/highlight';

/**
 * Un texto con las letras de la búsqueda coloreadas, como en WhatsApp (petición de
 * Mario, 2026-12-14). Va en el acento, en su tono legible sobre blanco, aunque el
 * acento quede para lo que pide actuar (P1.8): aquí señala por qué salió la fila,
 * igual que el color de cada rol en Miembros. `<mark>` sin fondo, para que se lea
 * como letra coloreada y no como un subrayado de rotulador.
 */
export function HighlightedText({ text, query }: { text: string; query: string }) {
  return (
    <>
      {highlightParts(text, query).map((part, i) =>
        part.match ? (
          <mark key={i} className="bg-transparent font-semibold text-primary-text">
            {part.text}
          </mark>
        ) : (
          <Fragment key={i}>{part.text}</Fragment>
        )
      )}
    </>
  );
}
