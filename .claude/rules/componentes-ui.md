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
