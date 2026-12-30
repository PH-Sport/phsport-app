/**
 * Si la pantalla que se va a pintar llega de volver atrás con el gesto del sistema. Deslizando
 * desde el borde, el iPhone ya enseña él la pantalla anterior: un fundido nuestro encima la
 * apagaría un instante cuando ya se estaba viendo.
 *
 * Quien no sabe decirlo (`hasUAVisualTransition` sin definir) cuenta como que sí: ante la duda,
 * sale entera.
 */
let fromSystem = false;

export function watchSystemBack(target: EventTarget) {
  // En captura: Next atiende el mismo aviso y monta la pantalla después.
  target.addEventListener(
    'popstate',
    (event) => {
      fromSystem = (event as PopStateEvent).hasUAVisualTransition !== false;
    },
    true
  );
  // Lo siguiente que se toque ya es otra navegación.
  target.addEventListener('click', () => (fromSystem = false), true);
}

export const cameFromSystemBack = () => fromSystem;

if (typeof window !== 'undefined') watchSystemBack(window);
