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

**`<Collapse>` recorta lo que sobresale mientras se mueve.** La sombra de una tarjeta que vaya
dentro sale cortada por abajo hasta que acaba. Dale sitio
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

**Los botones son los de Mochi** (`Button`, y `LinkButton` si lleva a otra página). Qué
variante toca:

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
ponen; en las nuestras lo pone `Surface`.

**El recuadro de la app es `Surface`** (`components/ui/surface.tsx`), con las medidas de
Mochi. No se dibuja ninguno a mano:

- Sin nada más, una tarjeta de la página (32 px, filo y sombra). `padded="rows"` si dentro
  van filas que se iluminan al pasar el ratón; `padded={false}` si el contenido llega al borde.
- `variant="inset"`, un recuadro **dentro** de una tarjeta o una ventana: filo fino, sin
  sombra, y la esquina más pequeña que la de fuera, que hereda solo. Si no puede ser un
  `Surface` (un botón, una imagen), `rounded-nested`.
- Lo que flota junto a un campo (sugerencias, el aviso de instalar): `rounded-overlay` y
  `shadow-overlay`; sus opciones, `rounded-row`.

Una clase nueva de este tipo hay que declararla en `lib/utils/index.ts`: si no, `cn` no sabe
que `rounded-nested` y `rounded-lg` se pisan y deja las dos.

**El alto de un botón o un campo no se escribe en la pantalla.** Sale de las variables de
`app/globals.css` (`--mochi-button-height-md` y compañía): 44 px en táctil, 36 con ratón. Lo que se
dibuja a mano al lado (la semana, un hueco de carga) usa la misma variable:
`h-[var(--mochi-button-height-md)]`, o `height="var(--mochi-button-height-md)"` en un `Skeleton`.

**La ficha de un diseño y la ventana de crear se importan de
`components/features/designs/design-windows.tsx`**, no de su archivo: así no viajan con cada página.
Otra ventana pesada, igual, con `lazyWindow`.

**Los mandos de una lista, en una fila y sin recuadro.** En el móvil el buscador es una lupa:
`SearchField` con `collapse="md"` (o `"lg"`), que lleva dentro lo que va a su izquierda y crece encima
hasta llenar la fila. Es una pieza de Mochi; `components/ui/search-field.tsx` solo le pone los nombres en
castellano. Las acciones que en el móvil van en el «+» llevan `desktopActions` en la página y
en su hueco de carga: si solo se esconden, su fila vacía sigue ocupando.

**Lo que se mueva, con las curvas de Mochi** (`--mochi-ease-*` y `--mochi-duration-*`; las reglas, en
«Movimiento» de su README): la forma con `morph`, lo que sale con `fade-out` y desenfoque, y lo que
entra 60 ms después con `fade-in`. Desde el 2026-12-26 no hay muelles
propios: framer-motion queda solo en la tarjeta de Revisión, que se arrastra, y con los muelles de Mochi.

| Para | Pieza |
|---|---|
| Algo que aparece o se va, con su hueco | `Collapse` (es `Presence` con `collapse`); en una lista, `PresenceGroup` |
| Pasar de un contenido a otro en el mismo sitio | `Swap`, con `align="start"` y `className="grid-cols-1"` |
| Una flechita que gira | `components/ui/turn.tsx` |
| Un rótulo que se desvanece sin quitarse | `components/ui/fade.tsx` |
| Un tamaño o una posición | `useSprings` de `mochi-ui/motion` |

**Con `Swap`, lo que se va sigue en la página unos 200 ms.** Por eso el foco hay que sacarlo de ahí
a mano (lo hace `side-panel.tsx`), y una prueba que busque algo que está en las dos vistas espera antes a que no
quede ningún `[data-leaving]`.

**Una animación no puede saltarse su arranque** (Mario, 2026-12-24: «trompicón»). Lo primero que se ve
sale de donde estaba, y lo que se va se ve irse. Se rompe cuando la pantalla se congela justo al empezar:
el teclado del iPhone, o una pantalla pesada que se monta. Las transiciones de CSS
siguen contando ese tiempo, y el primer fotograma ya va por el final; los muelles de Mochi, desde la
0.8.0, no. Empezar un fotograma
más tarde no basta: el teclado puede llegar después. Lo que se abra enfocando un campo no lleva
transiciones de CSS, y su prueba congela la pantalla a propósito (`while` de 400 ms tras el primer
fotograma) y mira el siguiente. Al ordenador no se le nota: míralo en el simulador, grabando.

**Un botón que cambia de rótulo empuja a sus vecinos de golpe** (2026-12-30): al crecer, el `Button` de Mochi
reserva ya su ancho final con márgenes. Si tiene algo al lado y no pasa nunca a cargando, `className="!mx-0"`, como en
el Mercado. Si pasa a cargando, no: ese hueco evita que lo de al lado se mueva mientras se encoge.

**Un hueco que se abre dentro de una ventana no mueve lo que se acaba de pulsar** (2026-12-31): la ventana crece a la
vez que el hueco, pero en el ordenador se vuelve a centrar. Si el hueco sale encima de lo pulsado, `pin="bottom"` en
`AppWindow`, como en «Entregar».

**Para probar una versión de Mochi sin publicarla**, además de copiar su `dist` en `node_modules` hay que borrar
`.next/cache`: Next guarda las librerías por número de versión y seguiría usando la anterior.

**Lo que solo se mueve, gira, se escala o se funde, con `system`** (2026-12-29): es una opción de
`useSprings`, como en `turn.tsx` y `fade.tsx`, y va a 120 en el iPhone; sin ella, a 60. Lo que cambia de
tamaño o se recorta, entero sin ella: mezclar los dos ritmos en una pieza la descuadra. En CSS, las curvas
`--mochi-ease-*` y nunca `linear()`. Las reglas, en «Lo que mueve el sistema» del README de Mochi.

**El borde de foco solo sale con el teclado** (Mario, 2026-12-23). Lo apaga `app/globals.css` salvo que
`<html>` lleve `data-keyboard`, que pone `components/providers/input-modality.tsx` con el tabulador y
las flechas y quita al tocar. Uno dibujado a mano sobre un hijo va con
`[[data-keyboard]_&:focus-visible>span]:ring-2`: `focus-visible:` a secas se ve también con el dedo.

**Al cambiar de sección, la pantalla sale en el primer fotograma y ya a medias** (`PageTransition` y
`.content-in`): el fundido parte de 0.4, nunca de 0. Desde vacío era una pausa en blanco (Mario,
2026-12-23), y sin fundido salía de golpe (2026-12-30). Volviendo atrás con el gesto del iPhone no lo
hay, porque el sistema ya pone el suyo.

**Una silueta de carga va dentro de `SkeletonFade` y se cambia por el contenido con `PageTransition`**, nunca con
un `loading ? … : …` a pelo: así entra con fundido y se apaga encima de lo que llega. En un trozo de pantalla (una lista,
la ficha), con `entrance={false}`: sin eso, ese trozo se llevaría la silueta de la pantalla entera y se
fundiría dos veces. Con `route`, si ese trozo tiene su propio `loading.tsx` (Campo y Lista). La silueta cuelga directamente de `PageTransition`; con otra caja en medio no se la encuentra.

**Donde el contenido pueda crecer o cambiar, la barra de desplazamiento va siempre en su hueco**, no con `auto`: con
ratón ocupa 11 px y, al aparecer, lo mueve todo (Mario, 2026-12-30). `overflow: scroll` solo con ratón, restando los
11 px del margen que ya hubiera; sin nada que desplazar no se ve. Ya lo hacen la página y el panel lateral
(`app/globals.css`) y `CountTabs` en el Mercado. `scrollbar-gutter: stable` no vale en Safari.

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

Lo que no se ve en el código:

- **Se cierran al tocar fuera, aunque haya algo escrito.** Si eso perdería algo, `form` en
  `AppWindow` o `SidePanel`: entonces solo cierran la X, Esc y los botones.
- **Están en la capa 1000.** Una pieza de Radix que se abra dentro (las sugerencias, el
  calendario) necesita `z-[1050]` o sale por detrás.
- **Meten el foco en el primer campo**, que en el móvil saca el teclado sin tocar nada. Por eso
  nuestras piezas lo mandan al contenido.
- **Una clase de Tailwind no puede nombrar sus partes** (`[&_.mochi-dialog__content]`): los dos
  guiones bajos se leen como espacios y no hace nada, sin error. Va en `globals.css`.
- **Al cerrarse devuelven el foco a lo que lo tuviera al abrirse**, y crecen de ahí. Si se
  abre desde un menú o un panel que se cierra a la vez, ese botón ya no está: antes hay que
  enfocar el que abrió el panel (`askLogout` en `user-menu.tsx`). Y si la abre un botón tocado
  en un iPhone, que no enfoca lo que se toca, pasa ese botón en `origin`.
- **`onPointerDown` con `preventDefault` anula también la pulsación en Safari.** En una lista de
  sugerencias que no debe quitar el foco al campo, `onMouseDown`.

**Un aviso emergente es `toast` de `components/ui/toast.tsx`**, no el de Mochi: `toast.success(…)`,
`toast.error(…)` o `toast(…)`. La pieza decide cuánto dura y dónde sale (`globals.css`, «Avisos emergentes»).

**Qué menú, panel o pestañas toca** (todo de Mochi):

| Para | Pieza |
|---|---|
| Una lista de acciones (el «⋯») | `Menu`. Solo admite opciones: ni cabecera ni otra cosa dentro |
| Un panel junto a su botón: la campana, la foto, el «?» | `Popover`. En el móvil es una hoja sin X; si hace falta la X, `AppWindow` con `presentation="sheet"`, como la campana y la foto |
| Cambiar de vista, o elegir entre pocas opciones a la vista | `SegmentedControl` |
| El nombre de un icono al pasar el ratón | `Tooltip` |

`components/ui/popover.tsx`, de Radix, solo lo usa la lista de sugerencias del nombre del
jugador: los paneles de Mochi siempre se llevan el foco, y ahí hay que seguir escribiendo.
Lo que no se ve en el código:

- **`Popover` y `Menu` esconden su botón mientras están abiertos** (el panel sale de él) y solo
  se abren arriba o abajo, no a un lado.
- **`Popover` enfoca lo primero que se pueda pulsar.** Si eso hace algo (en la campana,
  «Marcar leídos»), pon `data-autofocus` y `tabIndex={-1}` en el contenido.
- **Si desaparece lo que tenía el foco** (borrar un aviso), el foco cae en la página y el
  siguiente Tab la recorre. Hay que devolverlo al panel, como hace la campana.
- **En oscuro, los grises de Mochi son los de la app** (`html.dark` en `globals.css`): el suyo es
  cálido y no casa. Si una versión nueva de Mochi trae otro color de fondo, se añade ahí.
- **`SegmentedControl` reparte el ancho a partes iguales**: con nombres largos o muchos, las
  pestañas se montan. `className="seg-fit"` deja cada una a su medida (`globals.css`).
- **`SegmentedControl` pinta cada etiqueta dos veces**, la segunda en claro sobre lo elegido:
  un color puesto a una parte de la etiqueta sale en las dos y ahí no se lee.
- **`SegmentedControl` avisa también al tocar la opción ya elegida.** Si el cambio borra algo,
  compara antes.
