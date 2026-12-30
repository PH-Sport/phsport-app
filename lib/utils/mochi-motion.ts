/**
 * Los muelles de Mochi, para lo que la app anima con framer-motion: solo la tarjeta de
 * Revisión, que se arrastra. Lo demás usa las piezas de Mochi o su `useSprings`.
 *
 * Mochi describe cada muelle como lo hace iOS: cuánto tarda en responder
 * (`response`, en segundos) y cuánto frena (`damping`, 1 = sin rebote).
 * framer-motion pide rigidez y amortiguación sobre una masa. Con masa 1, la
 * conversión es la del oscilador amortiguado: la frecuencia propia sale de la
 * respuesta (ω = 2π / response), la rigidez es ω² y la amortiguación, 2·damping·ω.
 * Así una tarjeta de la app se mueve igual que una pieza de Mochi.
 */

export interface MochiSpring {
  response: number;
  damping: number;
}

export interface FramerSpring {
  type: 'spring';
  stiffness: number;
  damping: number;
  mass: 1;
}

export function framerSpring({ response, damping }: MochiSpring): FramerSpring {
  const omega = (2 * Math.PI) / response;
  return { type: 'spring', stiffness: omega * omega, damping: 2 * damping * omega, mass: 1 };
}
