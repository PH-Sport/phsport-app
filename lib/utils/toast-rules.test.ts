import { describe, it, expect } from 'vitest';
import { keyboardHeight, toastDuration } from './toast-rules';

describe('toastDuration', () => {
  it('un acierto corto se va en 3 s', () => {
    expect(toastDuration('Enlace copiado')).toBe(3000);
  });

  it('una frase larga dura lo que se tarda en leerla', () => {
    const long = 'Versión nueva subida. Vuelve al feed de revisión.';
    expect(toastDuration(long)).toBeGreaterThan(4000);
    expect(toastDuration(long + ' Es una demostración: no se ha guardado.')).toBeGreaterThan(toastDuration(long));
  });

  it('con algo que pulsar o si es un error, nunca menos de 6 s', () => {
    expect(toastDuration('Entregado', { hasAction: true })).toBe(6000);
    expect(toastDuration('Elige un rol', { isError: true })).toBe(6000);
  });

  it('ninguno pasa de 10 s', () => {
    expect(toastDuration('a'.repeat(400), { isError: true })).toBe(10000);
  });
});

describe('keyboardHeight', () => {
  it('sin teclado no tapa nada', () => {
    expect(keyboardHeight(844, { height: 844, offsetTop: 0 })).toBe(0);
  });

  it('con el teclado fuera, lo que deja de verse por abajo', () => {
    expect(keyboardHeight(844, { height: 508, offsetTop: 0 })).toBe(336);
  });

  it('descuenta lo que Safari ha subido la página para enseñar el campo', () => {
    expect(keyboardHeight(844, { height: 508, offsetTop: 120 })).toBe(216);
  });

  it('nunca es negativo', () => {
    expect(keyboardHeight(800, { height: 844, offsetTop: 0 })).toBe(0);
  });
});
