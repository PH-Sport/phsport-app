---
paths:
  - "components/**"
---

# Componentes de interfaz

**Un componente de shadcn no admite media controla.** Si expone
`defaultOpen` + `open` + `onOpenChange` y solo le pasas `onOpenChange`, avisa al
padre de cada cambio pero su estado interno nunca se mueve: se queda tieso hasta
que recargas. O usas solo `defaultOpen` (y dejas que él persista, que casi
siempre ya lo hace por cookie), o pasas `open` **y** `onOpenChange` y llevas tú
el estado. Mezclar rompe el contrato. Pasó de verdad con la sidebar, que exigía
recargar para verse el despliegue.

**`<Collapse>` recorta lo que sobresale.** Anima la altura con `overflow-hidden`,
así que la sombra de una tarjeta que vaya dentro sale cortada por abajo. Dale sitio
con margen negativo y el mismo relleno (`-mx-3 -mb-6 px-3 pb-6`, como los avisos de
Inicio): no mueve nada y la sombra cabe.

**Una rejilla de tarjetas lleva sus columnas explícitas** (`grid-cols-1`, no la
columna implícita). La implícita crece con el contenido más largo de cualquier
tarjeta, aunque el texto esté truncado: en Semana, un nombre largo ensanchaba todas
las tarjetas y se salían del móvil.

**En claro, el lienzo de Mochi es blanco** (fase A, `app/globals.css`). Dentro de una
ventana, Mochi pinta sus botones claros y sus campos con el color del lienzo y sin
sombra; por eso al final de `globals.css` llevan un filo. Si una pieza de Mochi
desaparece sobre blanco, mira ahí antes de tocar el componente.

**El esqueleto de carga de Mochi no obedece a las clases de tamaño.** Su CSS
(`.mochi-skeleton[data-shape]`) pesa más que `w-*`, `h-*` o `rounded-*`: el tamaño va
en sus props (`width`, `height`, `size`) y el radio en `style`. Para un ancho que
cambia con la pantalla, la clase con `!` (`xl:!w-[150px]`). Y trae `flex: none`: en
una fila no cedía y la página se salía del móvil (F3.15). Por eso `globals.css`, al
final, le devuelve `flex-shrink: 1` (al círculo no, que se ovalaría); no lo quites.
Trae también `max-width: 100%`, así que una línea más ancha que su hueco se recorta
a él, al revés que la antigua, que se montaba sobre lo de al lado.

**Los botones son los de Mochi** (`Button`, y `LinkButton` si lleva a otra página), no
`components/ui/button.tsx`, que solo aguanta hasta que pasen la campana y el selector
de fecha. Qué variante toca:

- `accent`: lo principal de la pantalla o del formulario (Guardar, Crear).
- `surface`: todo lo demás (Cancelar, Editar). Mochi no tiene botón transparente.
- `danger`: solo confirmar algo que no se deshace. El botón que **abre** esa pregunta
  («Borrar», «Quitar») va en `surface` con el texto y el icono en rojo.
- Mientras guarda, `status="loading"` y no un icono girando dentro ni `disabled`: él
  solo deja de atender pulsaciones, también la tecla Intro del formulario.

**Una clase suelta de Tailwind no manda sobre una pieza de Mochi.** Compilada, la app
carga los estilos de Mochi después de los suyos, y además el botón escribe sus márgenes
en línea: `hidden`, `ml-auto` o `mr-12` puestos en él no hacen nada. Van en un
envoltorio (`<div className="hidden md:block"><Button/></div>`). Comprobado el
2026-12-15: en el móvil salían «Crear Diseños» y «Nuevo jugador», que ahí se esconden.
En desarrollo el orden puede ser otro y no verse: míralo compilado.

**Las esquinas se heredan.** Dentro de una tarjeta o una ventana, los botones de Mochi
no son píldoras: toman el radio de `--mochi-nested-radius`. Las ventanas de Mochi ya lo
ponen; en las nuestras lo ponen `Surface`, `Card` y `DialogContent`. Una tarjeta nueva
hecha a mano tiene que ponerlo.

**Los campos son los de Mochi** (`TextField`, `TextArea`, `Select`), con el nombre dentro:
sin `Label` encima. Un buscador es `SearchField` (`components/ui/search-field.tsx`).

- `Select` no tiene grupos, ni iconos en las opciones, ni estado de error. Uno obligatorio
  pinta su filo y su mensaje a mano: `RequiredSelect`, en el formulario del campograma.
- Su ancho mínimo de 200 px está anulado al final de `globals.css`: con él, dos campos en
  fila se salían del móvil.

**Qué ventana toca:**

| Para | Pieza |
|---|---|
| Una pregunta de sí o no | `ConfirmDialog` (`components/ui/confirm-dialog.tsx`). En una prueba es `alertdialog`, no `dialog` |
| Una ventana con contenido o un formulario | `AppWindow` (`components/ui/app-window.tsx`) |
| La ficha lateral, hoja en el móvil | `SidePanel` (`components/ui/side-panel.tsx`) |

`DialogContent` solo queda en la hoja del perfil y la de la campana. Lo que no se ve en el
código de las de Mochi:

- **Se cierran al tocar fuera, aunque haya algo escrito.** Si eso perdería algo, `form` en
  `AppWindow` o `SidePanel`: entonces solo cierran la X, Esc y los botones.
- **Están en la capa 1000.** Una pieza de Radix que se abra dentro (las sugerencias, el
  calendario) necesita `z-[1050]` o sale por detrás.
- **Meten el foco en el primer campo**, que en el móvil saca el teclado sin tocar nada. Por eso
  nuestras piezas lo mandan al contenido.
- **Una clase de Tailwind no puede nombrar sus partes** (`[&_.mochi-dialog__content]`): los dos
  guiones bajos se leen como espacios y no hace nada, sin error. Va en `globals.css`.
- **Abrir una desde un menú de Radix**: al cerrarse, el menú devuelve el foco a su botón y se
  lo quita a la ventana. Se abre desde su `onCloseAutoFocus`.
- **`onPointerDown` con `preventDefault` anula también la pulsación en Safari.** En una lista de
  sugerencias que no debe quitar el foco al campo, `onMouseDown`.
