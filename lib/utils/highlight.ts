import { normalizeName } from './normalize-name';

export interface HighlightPart {
  text: string;
  match: boolean;
}

/**
 * Parte un texto en trozos marcados y sin marcar según lo que se busca, para
 * colorear las letras que coinciden (como WhatsApp). Usa la misma regla que la
 * búsqueda —sin tildes ni mayúsculas, `normalizeName`—, así que se colorea justo
 * lo que hizo salir la fila; los trozos son del texto original, con sus tildes.
 */
export function highlightParts(text: string, query: string): HighlightPart[] {
  const q = normalizeName(query.trim());
  if (q === '') return [{ text, match: false }];

  // El texto normalizado y, por cada carácter suyo, de qué trozo del original sale.
  // Se normaliza letra a letra porque quitar la tilde cambia las posiciones: «É»
  // ocupa uno en el original y la tilde suelta de un texto descompuesto, cero.
  let norm = '';
  const starts: number[] = [];
  const ends: number[] = [];
  let at = 0;
  for (const ch of text) {
    const n = normalizeName(ch);
    for (let k = 0; k < n.length; k++) {
      starts.push(at);
      ends.push(at + ch.length);
    }
    norm += n;
    at += ch.length;
  }

  const ranges: [number, number][] = [];
  for (let hit = norm.indexOf(q); hit !== -1; hit = norm.indexOf(q, hit + q.length)) {
    const last = hit + q.length - 1;
    const prevEnd = ranges.length > 0 ? ranges[ranges.length - 1][1] : 0;
    const start = Math.max(starts[hit], prevEnd);
    // Hasta donde empieza la letra siguiente: así una tilde suelta que va detrás
    // se queda con su letra y no cae en el trozo sin marcar.
    const end = last + 1 < norm.length ? Math.max(ends[last], starts[last + 1]) : text.length;
    if (end > start) ranges.push([start, end]);
  }
  if (ranges.length === 0) return [{ text, match: false }];

  const parts: HighlightPart[] = [];
  let cursor = 0;
  for (const [start, end] of ranges) {
    if (start > cursor) parts.push({ text: text.slice(cursor, start), match: false });
    parts.push({ text: text.slice(start, end), match: true });
    cursor = end;
  }
  if (cursor < text.length) parts.push({ text: text.slice(cursor), match: false });
  return parts;
}
