import { describe, expect, it } from 'vitest';
import { highlightParts } from './highlight';

const marked = (text: string, query: string) =>
  highlightParts(text, query)
    .filter((p) => p.match)
    .map((p) => p.text);

// La tilde suelta (U+0301), para el texto que llega descompuesto.
const ACUTE = String.fromCharCode(0x301);

describe('highlightParts', () => {
  it('sin búsqueda, el texto entero y sin marcar', () => {
    expect(highlightParts('Liga Prueba', '')).toEqual([{ text: 'Liga Prueba', match: false }]);
    expect(highlightParts('Liga Prueba', '   ')).toEqual([{ text: 'Liga Prueba', match: false }]);
  });

  it('marca el trozo que coincide, como lo escribió quien lo cargó', () => {
    expect(highlightParts('Liga Prueba', 'liga p')).toEqual([
      { text: 'Liga P', match: true },
      { text: 'rueba', match: false },
    ]);
  });

  it('en medio del texto, deja lo de antes y lo de después sin marcar', () => {
    expect(highlightParts('2. Liga Prueba', 'prueba')).toEqual([
      { text: '2. Liga ', match: false },
      { text: 'Prueba', match: true },
    ]);
  });

  it('sin tildes ni mayúsculas: «aguila» marca «ÁGUILA» entero, con su tilde', () => {
    expect(marked('CLUB ÁGUILA', 'aguila')).toEqual(['ÁGUILA']);
    expect(marked('Árbol Club', 'arb')).toEqual(['Árb']);
  });

  it('y al revés: escribir con tilde encuentra el texto sin ella', () => {
    expect(marked('Club Arbol', 'árbol')).toEqual(['Arbol']);
  });

  it('marca todas las veces que aparece, como WhatsApp', () => {
    expect(marked('Club Uno Uno', 'uno')).toEqual(['Uno', 'Uno']);
  });

  it('una tilde escrita aparte (texto descompuesto) se queda con su letra', () => {
    const decomposed = `A${ACUTE}rbol`;
    expect(marked(decomposed, 'arb')).toEqual([`A${ACUTE}rb`]);
  });

  it('los espacios de los lados de la búsqueda no cuentan', () => {
    expect(marked('Club Uno', '  uno ')).toEqual(['Uno']);
  });

  it('si no aparece, el texto entero y sin marcar', () => {
    expect(highlightParts('Club Uno', 'dos')).toEqual([{ text: 'Club Uno', match: false }]);
  });

  it('juntar los trozos devuelve el texto tal cual', () => {
    const text = 'Club Pérez · Liga Prueba';
    expect(highlightParts(text, 'perez').map((p) => p.text).join('')).toBe(text);
  });
});
