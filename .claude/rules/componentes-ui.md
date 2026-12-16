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
ponen; en las nuestras lo ponen `Surface`, `Card`, `DialogContent` y `SheetContent`. Una
tarjeta nueva hecha a mano tiene que ponerlo.

**Los campos son los de Mochi** (`TextField`, `TextArea`, `Select`), con el nombre dentro:
sin `Label` encima. Un buscador es `SearchField` (`components/ui/search-field.tsx`). Los
antiguos (`input`, `textarea`, `select` en `components/ui/`) solo quedan dentro de las
ventanas, y todos los de un formulario cambian a la vez.

- **`Select` de Mochi no funciona dentro de `DialogContent` o `SheetContent`**: el ratón y la
  rueda no llegan a la lista y Esc cierra la ventana entera (probado el 2026-12-16). Ahí,
  primero la ventana.
- No tiene grupos, ni iconos en las opciones, ni estado de error.
- Su ancho mínimo de 200 px está anulado al final de `globals.css`: con él, dos campos en
  fila se salían del móvil.
