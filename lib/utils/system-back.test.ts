import { describe, expect, it } from 'vitest';
import { cameFromSystemBack, watchSystemBack } from './system-back';

const popstate = (hasUAVisualTransition?: boolean) =>
  Object.assign(new Event('popstate'), hasUAVisualTransition === undefined ? {} : { hasUAVisualTransition });

describe('cameFromSystemBack', () => {
  const page = new EventTarget();
  watchSystemBack(page);

  it('al arrancar, no', () => {
    expect(cameFromSystemBack()).toBe(false);
  });

  it('el gesto del iPhone sí, y lo siguiente que se toca ya no', () => {
    page.dispatchEvent(popstate(true));
    expect(cameFromSystemBack()).toBe(true);
    page.dispatchEvent(new Event('click'));
    expect(cameFromSystemBack()).toBe(false);
  });

  it('el botón «atrás» no trae animación propia: lleva fundido', () => {
    page.dispatchEvent(popstate(false));
    expect(cameFromSystemBack()).toBe(false);
  });

  it('si el navegador no lo dice, cuenta como gesto', () => {
    page.dispatchEvent(popstate());
    expect(cameFromSystemBack()).toBe(true);
  });
});
