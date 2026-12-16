# Auditoría de UX/UI de la app, con Mochi como vara

> **Fecha:** 2026-12-01. **Es una foto de ese día:** no se actualiza. Si algo de
> lo que dice deja de ser cierto, se anota en el documento vivo que toque
> ([`estado-y-traspaso.md`](estado-y-traspaso.md) o
> [`mochi-reorganizacion-plan.md`](mochi-reorganizacion-plan.md)), no aquí.
>
> **Alcance:** toda la app tal como está en `preview` (commit `fa8ab37`,
> desplegado en staging): inicio de gestor y de diseñador, Semana, la página de
> un diseñador, Mi semana, Diseños (lista, calendario, filtros, crear y la ficha),
> Revisión y su demostración, Campograma (campo y lista, vista de Agentes),
> Ajustes (General y Miembros), Ayuda y el armazón (barra lateral, cabecera,
> barra de abajo con su «+», menú de perfil y campana). El inicio de sesión queda
> fuera.
>
> **Cómo se miró:** cargando la app de verdad en staging con la sesión de la
> cuenta de desarrollador, en móvil (390×844, táctil, motor de Safari) y en
> escritorio (1440×900, motor de Chrome), en claro y en oscuro. En cada pantalla
> se hizo captura, se midieron las cajas de todo lo que se puede pulsar y se pasó
> un comprobador automático de accesibilidad (axe, el estándar del sector) para
> contraste y nombres. Se recorrió con el teclado y con «reducir movimiento». Se
> comparó con Studio, la app de demostración de Mochi. **Sin escribir nada en la
> base:** toda petición que no fuera una lectura se cortó antes de salir del
> navegador, y no salió ninguna.
>
> **Lo que no se pudo comprobar:** un iPhone de verdad (las zonas seguras y el
> cristal de iOS 26 no se reproducen en el ordenador), un lector de pantalla de
> verdad (VoiceOver), la ficha en los estados de revisión (no había ningún diseño
> así en la base; se valoró por el código), el panel lateral del campograma (no
> se dejó abrir de forma automática; se valoró por el código) y la cara de
> diseñador con una cuenta de diseñador real: se vio con «Ver la app como una
> persona» de Debug, que solo cambia la pantalla.
>
> **Los colores medidos** son con el dorado de fábrica, que es el que ve casi
> todo el equipo. Donde el azul cambia el resultado, se dice.

---

## En cinco frases

1. **Mochi apenas está en la app:** se contaron los controles de cada pantalla y
   en Inicio, Semana, Diseños, Ajustes y Ayuda no hay ninguno de Mochi; en la
   ficha abierta son 3 y en Revisión otros 3. Por eso no se nota.
2. **Lo que sí se ve son dos lenguajes a la vez:** tarjetas crema con borde y
   botones rectangulares de la app, al lado de píldoras blancas de Mochi con
   otro velo, otro anillo de foco y otro color para el mismo estado.
3. **El mayor fallo de accesibilidad es el dorado usado como texto:** sobre la
   crema se lee a 2 a 1, y el mínimo es 4,5 a 1. Pasa en todas las pantallas del
   ordenador y en la mayoría de las del móvil, siempre en lo que más importa (la
   sección activa, los rótulos, las cifras clave).
4. **La agilidad se pierde en pocos sitios muy usados:** entregar sin subir
   cuesta tres toques desde la ficha y en el ordenador el botón de Mi semana no
   se ve hasta pasar el ratón; Diseños abre en lo ya entregado; el buscador no
   mira fuera de la semana; en Semana las filas no dicen de qué jugador es cada
   pieza.
5. **Lo que habría que repensar desde cero, no retocar:** la ficha de un diseño,
   el armazón (barra lateral y barra de abajo, que no son de Mochi y Mochi aún no
   tiene) y las listas (Semana, página de un diseñador, Diseños), que hoy son tres
   maneras distintas de enseñar lo mismo.

---

## Las dos preguntas de Mario

### «No noto apenas diferencia»

Tiene razón, y se puede medir. Cuántos de los controles de cada pantalla son de
Mochi (botones, enlaces, desplegables, interruptores, campos):

| Pantalla | Escritorio | Móvil |
|---|---|---|
| Inicio | 0 de 20 | 0 de 15 |
| Semana | 0 de 97 | 0 de 92 |
| Diseños (lista) | 0 de 48 | 0 de 34 |
| Diseños con la ficha abierta | 3 de 51 | 3 de 37 |
| Revisión | 3 de 17 | 3 de 12 |
| Ajustes | 0 de 36 | 0 de 31 |
| Ayuda | 0 de 14 | 0 de 9 |

Los 3 de la ficha son el desplegable de diseñador, el «⋯» y la acción
principal. Todo lo demás que se ve mientras está abierta (la página de detrás,
la barra lateral, la cabecera, la barra de abajo) es de la app. Mochi también
pone la etiqueta de estado y la foto de los votos, que no se pulsan.

**Por qué la ficha parece «adaptada» y no hecha desde cero.** El orden y el
contenido son los de antes: tres filas de «etiqueta a la izquierda, valor a la
derecha» (Estado, Diseñador, Entrega), como un formulario. Lo que cambió es la
caja y los botones. Cinco señales de que se encajó en vez de diseñarse:

- **El «⋯» está abajo a la izquierda** porque la cabecera de la ventana de Mochi
  no admite botones (lo dice el propio plan). En cualquier app, Studio incluida,
  las acciones de una ficha van arriba a la derecha. Es la regla de
  consistencia con lo conocido (heurística 4 de Nielsen, «consistencia y
  estándares»).
- **La acción principal no es la que más se hace.** Para un diseño pendiente es
  «Subir a revisión», pero hoy el equipo entrega sin subir, y eso quedó dentro
  del «⋯»: tres toques (abrir, «⋯», «Entregar sin subir») para lo de todos los
  días. El criterio «una sola acción principal» es bueno; la acción elegida no
  casa con el uso real.
- **Lo que identifica la pieza no manda.** El título es la competición
  («COPA DEL REY») y el jugador va en letra pequeña debajo. Si un diseñador tiene
  siete «COPA DEL REY» en la semana, lo que distingue una pieza de otra es el jugador, y no hay
  imagen aunque la haya.
- **No hay forma visible de cerrar** en el ordenador: se cierra tocando fuera o
  con Esc. La ventana de crear, que se abre desde la misma pantalla, sí tiene X.
- **La ventana es de un mundo y la página de otro:** blanca pura, en píldora y
  con velo claro, encima de tarjetas crema con borde y velo oscuro en las demás
  ventanas.

Cómo sería hecha desde cero, en la sección [3.9](#39-ficha-de-un-diseño--repensar-desde-cero).

### «¿La píldora de navegación es de Mochi?»

No. La barra de abajo del móvil es de la app: cristal esmerilado, cuatro
secciones con letra de 11 px, la activa en un tinte del acento con el texto del
acento encima, y el «+» aparte. Solo toma de Mochi el color del acento. **Mochi
todavía no tiene una barra de navegación inferior:** su documento de la barra
lateral (`docs/work/active/sidebar.md` en el repositorio de Mochi) la deja
expresamente «fuera de alcance», como trabajo posterior. Tampoco tiene código la
barra lateral, que está diseñada pero sin hacer. Mientras esas dos piezas no
existan, el armazón no puede ser de Mochi, y es lo que más se ve en cada
pantalla. Propuesta en [3.1](#31-armazón-barra-lateral-cabecera-barra-de-abajo-perfil-y-campana).

---

## Cómo leer cada hallazgo

- **Dónde y qué se ve.** Lo que ve la persona, con la medida si la hay.
- **Por qué importa.** El principio en que se apoya, aplicado al caso.
- **Propuesta.** Qué hacer, en concreto.
- **Mochi.** Qué pieza de Mochi lo resuelve, o qué le falta a Mochi.
- **Impacto y esfuerzo**, alto, medio o bajo. Impacto: a cuánta gente y cuántas
  veces al día afecta. Esfuerzo: cuánto trabajo es, contando si depende de Mochi.

Marcado con **(repensar)** lo que no se arregla retocando.

---

## Lo que está bien y conviene conservar

- **En el móvil, casi todo se puede tocar bien:** la mayoría de controles miden
  40–44 px o más, y nada importante baja de 24 px (el mínimo de WCAG 2.2,
  criterio 2.5.8).
- **Hay enlace para saltar al contenido** con el teclado, y las ventanas de Mochi
  retienen el foco dentro y lo devuelven al sitio al cerrarse (comprobado con el
  teclado).
- **El modo oscuro pasa el contraste** casi entero: el dorado pastel sobre gris
  oscuro se lee bien.
- **Revisión es la pantalla más cercana a Mochi** en espíritu: una cosa cada
  vez, dos botones, gesto de deslizar, y la demostración permite enseñarla sin
  tocar nada.
- **Entregar y reasignar desde la ficha ya no preguntan**, y el aviso trae
  «Deshacer» (heurística 3 de Nielsen, «control y libertad»).
- **Guardar solo** en Ajustes, sin botón al pie.

---

## 1. Lo que afecta a toda la app

### 1.1 El dorado no se lee cuando es texto

- **Dónde y qué se ve.** El dorado se usa a la vez como relleno (botones) y como
  color de letra. Como letra sobre la crema mide entre 1,96 y 2,3 a 1. Pasa en:
  el nombre de la sección activa de la barra lateral (2 a 1), las iniciales del
  avatar de la cabecera (1,96), los rótulos de sección de Ajustes y Ayuda
  («Cuenta», «Apariencia», «Encontrar trabajo»…: 2,2), el «01» y el «Avisos» de
  Inicio y la cifra «4/4» (2,3), el enlace a la demostración en Revisión (2,3),
  la semana del selector «30 de nov – 6 de dic», las etiquetas de rol
  «GESTOR CREATIVO» (2,05, y en letra de 10 px) y las iniciales de los
  diseñadores. La pestaña activa de la barra de abajo usa el mismo dorado sobre un
  tinte más fuerte; el comprobador no la pudo medir por el cristal de la barra.
  **Con el azul tampoco llega**: la sección activa se queda en 4,15.
- **Por qué importa.** WCAG 2.2, criterio 1.4.3 (contraste mínimo): el texto
  normal necesita 4,5 a 1 y el grande 3 a 1. A 2 a 1, con luz de día en el móvil,
  la sección en la que estás es la palabra que peor se lee de la barra, justo la
  que confirma dónde estás (heurística 1, «visibilidad del estado»).
- **Propuesta.** Separar los dos usos. El acento como **relleno**, con su texto
  encima (como ya hace el botón de crear). Y un **tono fuerte** del acento para
  cuando es letra o icono suelto: la app ya lo tiene definido para el dorado
  (`lib/theme/accent-colors.ts`, el «fuerte» a 4,9 a 1), pero solo se lo pasa a
  Mochi. La sección activa, como en Studio: relleno sólido y texto encima, no
  tinte claro con letra del color.
- **Mochi.** Lo resuelve su propia regla de color: el acento «va siempre con
  texto encima», y para ir suelto está el tono fuerte (`accent-strong`). La
  barra lateral de Mochi marca la opción activa «con el relleno de acento».
- **Impacto alto · Esfuerzo bajo.**

### 1.2 Dos lenguajes visuales a la vez

- **Dónde y qué se ve.** La app y Mochi tienen cada una sus valores (colores,
  esquinas, sombras) y solo comparten el acento. Donde se tocan, se nota:

  | Qué | La app | Mochi | Debería mandar |
  |---|---|---|---|
  | Fondo de la página | crema cálida | gris cálido | **Decide Mario** (abajo) |
  | Tarjetas y ventanas | casi blanco sobre crema, con borde fino | blanco puro, sin borde, con sombra | Mochi |
  | Botones | rectángulo con esquinas de 8–10 px, 40 px de alto | píldora de 44 px | Mochi |
  | Velo detrás de una ventana | negro al 45 % con desenfoque (crear, confirmar) | crema clara (la ficha) | Mochi |
  | Anillo de foco | sombra del color del acento; en enlaces, el azul del navegador | contorno verde matcha | Mochi, con el color de la app |
  | Avisos emergentes | los de la librería «sonner» | píldora de Mochi, que ya admite «Deshacer» | Mochi |
  | «Entregado» | verde claro (lista) | negro sólido (ficha) | Uno solo (1.6) |
  | Avatares | iniciales sobre un tinte de color | iniciales sobre gris | Mochi |
  | Oscuro | grises azulados | grises neutros cálidos | Mochi |
  | Color de marca | dorado y selector de cuatro | matcha | **La app** (decidido) |
  | Colores de dato (posiciones del campo, estados de un jugador) | propios | no tiene | **La app** |

- **Por qué importa.** Consistencia interna (heurística 4) y el principio de
  semejanza de la Gestalt: lo que se parece, se lee como de la misma familia. Con
  dos familias en la misma pantalla, cada cambio a Mochi parece un parche y no
  una mejora, que es exactamente lo que Mario describe.
- **Propuesta.** Un solo juego de valores con dos reglas: **Mochi manda en forma,
  capas y movimiento** (esquinas, sombras, velos, foco, avisos, botones,
  controles), y **la app manda en color de marca y de dato**. En la práctica,
  que las variables de la app salgan de las de Mochi (o al revés), en un solo
  sitio, igual que ya se hizo con el acento. Una decisión para Mario: **el fondo**.
  El de la app y el de las tarjetas se diferencian muy poco (contraste de 1,04 a 1),
  así que la app separa con bordes; Mochi separa con fondo gris y tarjeta blanca
  (1,23 a 1) y sombra, que es lo que da a Studio su aire de «placas». Se
  recomienda el de Mochi: es el principio de figura y fondo, y quita una línea a
  cada tarjeta.
- **Mochi.** Todo existe ya como variable (`--mochi-canvas`, `--mochi-surface`,
  `--mochi-focus-ring`, `--mochi-scrim`…). Falta decidir y mapear.
- **Impacto alto · Esfuerzo medio.** Es el cambio que más va a «notarse».

### 1.3 Tres anillos de foco distintos

- **Dónde y qué se ve.** Con el teclado, los botones de la app enseñan un anillo
  del color del acento; los enlaces («Ver todos», «Ver equipo») y las filas de la
  tabla, el anillo azul por defecto del navegador; los botones de Mochi, un
  contorno **verde matcha**, que no es un color de PH. Con el dorado, el anillo de
  la app sobre la crema está en torno a 2,2 a 1.
- **Por qué importa.** WCAG 2.2, 2.4.7 (foco visible) y 1.4.11 (lo que no es
  texto necesita 3 a 1 para verse). Y consistencia: quien navega con teclado tiene
  que reconocer el foco de un vistazo, siempre igual.
- **Propuesta.** Un solo anillo para toda la app: el contorno de Mochi (2 px,
  separado 3 px), en el tono fuerte del acento.
- **Mochi.** Basta con pasarle `--mochi-focus-ring` junto al acento, como ya se
  hace con `--mochi-accent`.
- **Impacto medio · Esfuerzo bajo.**

### 1.4 Diez esquinas, seis grosores y quince tamaños de letra

- **Dónde y qué se ve.** Contando todas las pantallas: esquinas de 3, 6, 8, 10,
  12, 16, 20, 22 y 32 px, además de la píldora; seis grosores de letra (400, 500,
  520, 600, 620 y 700); quince tamaños de letra, de 10 a 48 px. Los títulos de
  página salen a 30 px en negrita (700), cuando el valor de la propia app dice
  28 px y 600, y el de Mochi 32 px y 620. Uno de cada cinco textos de la app va
  en la letra de máquina de escribir (Azeret Mono).
- **Por qué importa.** Consistencia y diseño minimalista (heurística 8): cada
  valor de más es una diferencia que el ojo nota sin saber por qué, y que hace que
  dos pantallas hermanas parezcan de apps distintas.
- **Propuesta.** Adoptar las escalas de Mochi: seis esquinas (6, 10, 14, 22,
  32 px y píldora) y seis estilos de letra (11, 13, 15, 16, 18 y 32 px), todo en
  Geist, con cifras alineadas (`tabular-nums`) en vez de la letra monoespaciada.
  Mínimo de 13 px para lo secundario en el móvil: hoy hay datos útiles (jugador,
  equipos, fechas) a 12 px.
- **Mochi.** Escalas ya definidas (`radius-*`, `caption`…`display`).
- **Impacto medio · Esfuerzo medio** (toca muchas pantallas, pero es mecánico).

### 1.5 La fecha, en siete formatos

- **Dónde y qué se ve.** «4 dic · 21:00» (Semana y Mi semana), «30 nov» y
  «16:30» en dos líneas (tabla de Diseños), «01 dic 19:00» con cero delante
  (Diseños en el móvil, página de un diseñador), «Mañana, 18:00» (Inicio),
  «2 dic 2026, 18:00» (ficha), «entrega 2 dic, 13:38» (Revisión) y
  «30 de nov – 6 de dic» (selector de semana). Casi todas en letra monoespaciada.
- **Por qué importa.** Consistencia, y «reconocer antes que recordar»
  (heurística 6): la fecha es lo que más se mira en una app de entregas, y cambiar
  su forma obliga a leerla cada vez. La letra monoespaciada, además, abre mucho
  los espacios («4 dic · 21:00» mide casi el doble que en Geist) y corta antes los
  títulos en el móvil.
- **Propuesta.** Una sola forma, relativa cuando está cerca: «Hoy 18:00»,
  «Mañana 20:00», «Jue 4, 21:00», y la completa solo en la ficha. En Geist con
  cifras alineadas.
- **Mochi.** No hace falta pieza; es una regla y una función.
- **Impacto medio · Esfuerzo bajo.**

### 1.6 La misma cosa, dibujada de dos maneras

- **Dónde y qué se ve.**
  - **La misma persona con dos iniciales:** un diseñador sale con las dos
    primeras letras de su nombre en los vencimientos de Inicio y con la inicial
    de nombre y apellido en Semana, Diseños y la carga. Con la cuenta de Mario
    pasa lo mismo entre la cabecera y Ajustes. Unas veces se toman del nombre
    completo y otras del alias.
  - **El mismo estado con tres caras:** «Entregado» es una etiqueta verde clara en
    Diseños, una negra sólida en la ficha, y en Semana una línea tachada con un
    punto verde. «Pendiente» es gris con borde en la página de un diseñador y gris
    sin borde en la ficha.
  - **Un rol sin estilo:** en Miembros, la cuenta de prueba de Director sale sin
    círculo en el avatar y con la etiqueta de rol sin fondo. Es el único rol de
    Agentes que se ve ahí, y no tiene color asignado.
- **Por qué importa.** WCAG 2.2, 3.2.4 (identificación coherente): lo que hace lo
  mismo se tiene que llamar y ver igual. Y semejanza de la Gestalt: dos iniciales
  distintas parecen dos personas.
- **Propuesta.** Iniciales siempre del nombre completo; un solo componente de
  persona (el avatar de Mochi) y uno de estado, con una tabla única de
  «estado → color». En listas, mejor el patrón de Studio: punto y palabra
  («● Pendiente»), que pesa menos que una etiqueta; la etiqueta, solo en la ficha.
- **Mochi.** `Avatar` y `Badge` lo cubren. **Le falta a Mochi:** tonos de estado
  para «hecho» y «aviso» (hoy solo tiene el rojo de error y el verde fuerte; el
  propio README dice que el ámbar se añadirá cuando haga falta: hace falta).
- **Impacto medio · Esfuerzo bajo.**

### 1.7 Controles sin nombre para el lector de pantalla

- **Dónde y qué se ve.** Los seis interruptores de avisos de Ajustes no dicen de
  qué son: el lector de pantalla lee «interruptor, activado» seis veces. Tampoco
  tienen nombre los desplegables «Mostrar 10» de Diseños, «Vista predeterminada»
  en Ajustes, y «Tipo» y «Diseñador» en crear; ni los botones
  de «Volver a pendiente» de Mi semana (solo llevan un globo de ayuda, que el
  lector no lee), ni las flechas del calendario. En Ajustes y Ayuda los títulos
  saltan de nivel (de título de página a subtítulo de tercer nivel).
- **Por qué importa.** WCAG 2.2, 4.1.2 (nombre, función y valor) y 1.3.1
  (información y relaciones). Quien usa lector de pantalla no puede saber qué
  apaga.
- **Propuesta.** Dar nombre a cada uno. Al pasar a las piezas de Mochi viene
  casi solo: su `Switch`, `Select` y `TextField` llevan etiqueta.
- **Mochi.** `Switch`, `Select`, `SegmentedControl`, `TextField`.
- **Impacto medio · Esfuerzo bajo.**

### 1.8 Lo que solo aparece al pasar el ratón

- **Dónde y qué se ve.** En el ordenador, el botón «Entregar» de Mi semana está
  invisible hasta que el ratón pasa por la fila; igual «Volver a pendiente», la
  flecha que lleva a la página de un diseñador en Semana y la papelera de cada
  aviso de la campana.
- **Por qué importa.** Heurística 6 («reconocer antes que recordar»): lo que no se
  ve, no existe para quien no lo sabe. Es la acción más repetida de un diseñador.
  Y en un portátil táctil o una tableta no hay «pasar el ratón».
- **Propuesta.** Visibles siempre, en un tono discreto. Para lo secundario, el
  menú de clic derecho o pulsación larga.
- **Mochi.** `ContextMenu` (clic derecho y pulsación larga).
- **Impacto alto · Esfuerzo bajo.**

### 1.9 «Reducir movimiento» no reduce el punto que late

- **Dónde y qué se ve.** Con «reducir movimiento» activado en el sistema, los
  puntos de urgencia de Inicio y Semana siguen latiendo sin parar (medido: las
  animaciones siguen en bucle infinito). El comentario del código dice que lo
  respetan; no es así, porque la configuración de la app deja pasar los fundidos
  de opacidad, y el latido es justo eso.
- **Por qué importa.** WCAG 2.2, 2.3.3 (animación por interacción) y 2.2.2
  (pausar lo que se mueve solo). Seis o siete puntos latiendo a la vez cansan a
  quien pidió calma.
- **Propuesta.** Con «reducir movimiento», punto quieto. Y latir solo lo de menos
  de 24 horas, no todo lo de 48.
- **Mochi.** Su regla: con «reducir movimiento» los muelles saltan al destino y
  el brillo de la carga deja de moverse. El punto de urgencia debería seguirla.
- **Impacto bajo · Esfuerzo bajo.**

### 1.10 Textos

- **Dónde y qué se ve.** Mayúsculas a la inglesa: «Crear Diseños», «Cerrar
  Sesión», «Nuevas Asignaciones», «Cambios de Estado». Inglés: «Deadlines
  Próximos», «Debug». Restos de lo que se decidió quitar (pendiente 17): «peso 0»
  al crear, «12/10» y «SOBRECARGA» en Semana, «Carga 330 %» en la página de un
  diseñador. Un consejo de Ayuda describe la carga como «4 / 8» cuando la
  pantalla enseña «12/10».
- **Por qué importa.** Heurística 2 («hablar el idioma de quien usa la app») y la
  regla de contenido de Mochi: mayúscula solo al principio.
- **Propuesta.** Repaso de textos de una sola vez. Lo de la carga se va con el
  pendiente 17.
- **Impacto bajo · Esfuerzo bajo.**

### 1.11 Cerrar una ventana: tres reglas distintas

- **Dónde y qué se ve.** La ficha (Mochi) no tiene X: se cierra tocando fuera,
  con Esc o arrastrando la hoja. Crear (de la app) tiene X. Las hojas de la app en
  el móvil no se cierran tocando fuera (pendiente 15), y según el código las
  ventanas centradas de la app tampoco (no se ha probado aquí).
- **Por qué importa.** Heurísticas 3 y 4: la salida tiene que estar a la vista y
  ser siempre la misma. Hoy quien cierra la ficha tocando fuera aprende un gesto
  que en crear no funciona.
- **Propuesta.** Todas las ventanas en Mochi y con un cierre visible en el
  ordenador. Que tocar fuera no cierre solo donde se pierde trabajo (crear,
  editar), y que en esos casos lo avise.
- **Mochi.** `Dialog` admite no cerrarse al tocar fuera (`dismissible`). **Le
  falta a Mochi:** un botón de cerrar opcional en la cabecera.
- **Impacto medio · Esfuerzo bajo** (cuando Mochi lo tenga).

### 1.12 Las listas no dicen de qué jugador es cada pieza

- **Dónde y qué se ve.** En Semana, cada fila es solo la competición. Un
  diseñador tiene esta semana ocho filas que dicen «PRIMERA RFEF» y nada más; otro,
  siete «COPA DEL REY». Para saber cuál es cuál hay que abrirlas. En la ficha, el
  título es la competición y el jugador va debajo en pequeño.
- **Por qué importa.** Heurística 6: la lista tiene que dejar reconocer cada cosa
  sin abrirla. Para quien reparte o revisa, lo que distingue una pieza de otra es
  el jugador.
- **Propuesta.** En todas las listas y en la ficha, primero el jugador y después
  la competición (o los dos en una línea). Mi semana e Inicio ya enseñan el
  jugador debajo: igualar las demás.
- **Impacto alto · Esfuerzo bajo.**

### 1.13 Tamaño de lo que se pulsa

- **Dónde y qué se ve.** En el móvil, bien en general. Se quedan cortos el «?» de
  ayuda (32×32), los enlaces de la agenda del calendario (18 px de alto) y «Salir»
  de la demostración (30×18). En el ordenador: los títulos de columna que ordenan
  (20 px de alto) y, sobre todo, **en la tabla de Diseños solo se puede pulsar el
  título** (un texto de 20 px de alto), no la fila; los eventos del calendario
  miden 22 px.
- **Por qué importa.** Ley de Fitts: cuanto más pequeño el blanco, más tarda y
  más se falla. WCAG 2.2, 2.5.8 pide al menos 24 px; las guías de Apple, 44.
- **Propuesta.** Fila entera pulsable en todas las listas; 44 px en todo lo táctil.
- **Mochi.** Studio lo hace así: cada fila es un bloque entero pulsable con su
  «⋯».
- **Impacto medio · Esfuerzo bajo.**

### 1.14 Zonas seguras del iPhone

- **Qué se ve.** En el código, la cabecera, la barra de abajo, el relleno del
  final de cada página, las ventanas y los botones de Revisión respetan las zonas
  seguras (el hueco de la isla y de la barra de inicio), y la hoja de Mochi
  también. **No se puede comprobar fuera de un iPhone**: el ordenador simula esas
  zonas a cero. Las trampas conocidas están en `.claude/rules/cabecera-y-pwa.md`.
- **Propuesta.** Al rehacer el armazón, mirarlo en el iPhone de Mario antes de dar
  nada por bueno.

---

## 2. Agilidad: cuánto cuesta lo de cada día

Contado en pantalla (móvil) y en el código. «Toque» es cada pulsación o
elección; escribir cuenta aparte.

| Tarea | Quién | Hoy | Propuesta | Después |
|---|---|---|---|---|
| Entregar sin subir, desde Mi semana | Diseñador | 2 (Entregar y confirmar). En el ordenador, además, buscar el botón invisible | Un toque y «Deshacer» en el aviso, botón siempre visible | 1 |
| Entregar sin subir, desde la ficha | Todos | 3 (abrir, «⋯», «Entregar sin subir») | Que sea la acción principal mientras el equipo no use el feed | 2 |
| Reasignar | Gestor | 3 (abrir, desplegable, persona); en el móvil, además, cerrar el selector del teléfono | Igual; mostrar la carga de cada persona dentro del desplegable | 3 |
| Aprobar | Gestor | 2 (Revisión, Aprobar), o deslizar | Igual. En un portátil, que los botones se vean sin desplazar (3.10) | 2 |
| Encontrar un diseño de otra semana | Todos | 5 antes de escribir (Diseños, «Desde», día, «Hasta», día), porque el buscador solo mira la semana elegida | Buscador que mire todas las fechas, desde cualquier pantalla (⌘K) | 1 y escribir |
| Crear cinco piezas del mismo partido | Gestor | ~40 (por pieza: tipo, jugador, fecha y hora, añadir; al final, crear y confirmar) | Que la tarjeta nueva herede tipo, partido y fecha de la anterior; «Duplicar»; el botón dice cuántas crea | ~17 |
| Editar un dato | Todos | 5 (abrir, «⋯», Editar, Guardar y **confirmar el guardado**) | Sin confirmar: se deshace editando otra vez | 4 |

Dos patrones que se repiten:

- **Se confirma lo que no hace falta** (entregar en Mi semana, guardar al
  editar). Confirmarlo todo enseña a pulsar «Sí» sin leer, y entonces la
  confirmación de lo que de verdad importa (borrar) deja de proteger
  (heurística 5, «prevención de errores»). El criterio 2 del plan ya lo dice;
  falta aplicarlo fuera de la ficha.
- **Lo frecuente está escondido y lo raro a la vista.** En la tabla de Diseños,
  cada fila lleva su «⋯» con Editar y Eliminar, pero entregar, que es lo
  frecuente, no está en la fila. Es la ley de Hick al revés: muchas opciones
  visibles para lo que casi no se hace.

---

## 3. Pantalla por pantalla

### 3.1 Armazón: barra lateral, cabecera, barra de abajo, perfil y campana

**(repensar)** Es lo que más se ve y no tiene nada de Mochi.

- **Barra lateral (escritorio).** Flota, se pliega, y su sección activa es letra
  dorada sobre tinte dorado (1.1). Arriba ocupa el mejor sitio el cambio
  Creativo/Agentes, que solo usa la cuenta de desarrollador. Ayuda y Ajustes están
  dos veces (al pie de la barra y en el menú del avatar), y Miembros, que es una
  pestaña de Ajustes, aparece como si fuera otra sección.
  - **Propuesta.** La barra lateral de Mochi, que ya está diseñada (estilo
    «Flotante», el mismo de hoy): sección activa en relleno, la campana en su zona
    de arriba (como propone su diseño) y Ayuda y Ajustes al pie, una sola vez. El
    cambio de vista, al menú de perfil.
  - **Mochi.** **Le falta a Mochi construirla:** está en `sidebar.md`, sin código.
  - **Impacto alto · Esfuerzo alto** (depende de Mochi).
- **Cabecera (escritorio).** Repite el nombre de la sección («Diseños» arriba y
  «Diseños» de título) y deja una franja de 48 px para la campana y el avatar.
  - **Por qué.** Heurística 8: lo repetido es ruido. Con la campana en la barra
    lateral, la cabecera del escritorio sobra (es la decisión 4 del plan, que va
    contra lo anotado en `header.tsx`).
  - **Impacto medio · Esfuerzo medio.**
- **Barra de abajo (móvil).** 56 px de alto, cuatro secciones, letras de 11 px
  y la activa en dorado sobre dorado (1.1). El «+» se ve también en Revisión,
  donde compite con «Aprobar» por ser el botón dorado de la pantalla (efecto de
  aislamiento: si hay dos llamativos, ninguno lo es).
  - **Propuesta.** Letra de 12–13 px; activa en relleno sólido; «+» solo donde se
    crea. Y, cuando exista, la de Mochi.
  - **Mochi.** **Le falta a Mochi:** la píldora inferior, que su diseño deja para
    después.
  - **Impacto medio · Esfuerzo bajo** (los retoques) / **alto** (la pieza nueva).
- **Menú de perfil.** El rol va en una etiqueta en mayúsculas que se parte en dos
  líneas; repite Ajustes y Ayuda; «Cerrar Sesión» con mayúsculas a la inglesa.
  - **Propuesta.** Nombre, rol en texto llano, «Cerrar sesión». En el móvil, hoja
    de Mochi.
  - **Mochi.** `Popover` (desplegable en el ordenador, hoja en el móvil, una sola
    pieza).
  - **Impacto bajo · Esfuerzo bajo.**
- **Campana.** Abrirla no marca nada como leído (bien). Sin avisos, es un panel
  vacío de más de 400 px de alto; el filtro «Todo / No leídas» no aporta (las no leídas
  ya se distinguen).
  - **Propuesta.** La del plan: «Marcar leídas» a la vista, borrar al «⋯», sin
    filtro. Vacía, una línea.
  - **Mochi.** `Popover`. **Le falta a Mochi:** la lista de avisos (su diseño la
    deja para más adelante).
  - **Impacto bajo · Esfuerzo bajo.**

### 3.2 Inicio · gestor

- **Qué se ve.** Saludo, un bloque de avisos con un «01» enorme en dorado, cuatro
  cifras (Activos, Entregados, Atrasados y «Equipo 4/4» en dorado), los
  vencimientos de las próximas 48 horas y la carga del equipo. Todas las filas de
  vencimientos repiten el mismo avatar cuando son de la misma persona. Las cifras
  no se pueden pulsar: «Atrasados», cuando no sea cero, no lleva a los atrasados.
- **Por qué importa.** Heurística 8 y divulgación progresiva: el «01» cuenta
  tipos de aviso y no diseños, «Equipo» y «Activos» repiten lo que dice la carga,
  y una cifra que avisa de un problema debería llevar a él (heurística 1).
- **Propuesta.** La del plan (dos cifras, avisos sin número, cada aviso enlaza a
  su sitio), más: cifras pulsables que abren la lista filtrada; sin avatar
  repetido; las filas de carga llevan a la persona.
- **Mochi.** `ChartCard` sirve de modelo de cifra principal (número grande que
  cuenta hasta su valor). **Le falta a Mochi:** una tarjeta de cifra simple, sin
  gráfica.
- **Impacto medio · Esfuerzo bajo.**

### 3.3 Inicio · diseñador y Mi semana

- **Qué se ve.** Inicio: tres cifras (Pendientes, Entregados, Completado), «Tu
  cola» con los cinco primeros pendientes y «Compañeros» con lo que tiene cada
  uno. Mi semana: la lista entera de pendientes con «Entregar» y las entregadas
  plegadas por semana. **Son casi la misma lista en dos pestañas**, y en Inicio las
  filas no se pueden entregar: hay que ir a Mi semana. En el ordenador, «Entregar»
  no se ve hasta pasar el ratón (1.8) y siempre pregunta.
- **Por qué importa.** Ley de Hick (dos sitios para lo mismo obligan a elegir
  cada vez) y heurística 8. La decisión de junio de separar «Hoy» y «Semana»
  tenía sentido con más contenido en Inicio; hoy la diferencia son tres cifras.
- **Propuesta (repensar), decisión de Mario.** Para un diseñador, una sola
  pantalla: lo de hoy arriba, el resto de la semana debajo y las entregadas
  plegadas al final, con «Entregar» en cada fila y «Deshacer» en el aviso. Libera
  una pestaña de la barra de abajo. Si se prefiere mantener las dos, como mínimo:
  «Entregar» también en Inicio y sin preguntar.
- **Mochi.** `Button` con su estado de cargando y hecho (el botón se encoge y
  dibuja el check: confirma sin ventana); `toast()` con «Deshacer».
- **Impacto alto · Esfuerzo medio.**

### 3.4 Semana del equipo

- **Qué se ve.** Una tarjeta por diseñador con todas sus piezas de la semana. Las
  entregadas, tachadas, son una de cada tres filas (23 de 75 esta semana), y en
  una tarjeta llegan a ser siete de nueve. Las filas solo dicen la
  competición (1.12). En el móvil la página mide unas cinco pantallas para cuatro
  personas. A la página de cada diseñador se llega tocando la cabecera de su
  tarjeta, sin nada que lo indique (en el ordenador, una flecha que solo aparece
  al pasar el ratón). Siguen la carga, «SOBRECARGA» y su «?», que se decidió
  quitar (pendiente 17).
- **Por qué importa.** Divulgación progresiva (lo hecho no necesita el mismo
  peso que lo pendiente), heurística 6 y la región común de la Gestalt: la
  cabecera de la tarjeta no parece un enlace.
- **Propuesta.** La del plan (entregados en una línea al pie, flecha visible), más:
  el jugador en cada fila, y la cabecera de la tarjeta como enlace de verdad con
  su flecha. En el móvil, una fila por persona (nombre, pendientes, próxima
  entrega) que abre su página, en vez de cinco pantallas de tarjetas.
- **Mochi.** `LinkButton` para la cabecera, `Avatar`, `Collapsible` para los
  entregados.
- **Impacto alto · Esfuerzo medio.**

### 3.5 Página de un diseñador

- **Qué se ve.** Cuatro cifras (una es «Carga 330 %») y cada pieza como una
  tarjeta alta (unos 130 px) con su etiqueta «Pendiente», aunque la sección ya se
  llama «Pendientes (33)». Con 33 piezas, la página mide 5.800 px en el ordenador.
  Las iniciales van dentro del título de la página, en dorado, y el lector de
  pantalla las lee como parte del nombre.
- **Por qué importa.** Consistencia: es la misma lista que en Semana dibujada de
  otra forma. Y heurística 8: 33 etiquetas iguales no informan de nada.
- **Propuesta.** Las mismas filas que en Semana (un solo componente para las dos),
  sin la etiqueta repetida, y reasignar desde la fila.
- **Mochi.** Mismas piezas que 3.4.
- **Impacto medio · Esfuerzo bajo** (si se hace junto con 3.4).

### 3.6 Diseños · lista, filtros y buscador

**(repensar)** La pantalla de consulta del día a día.

- **Qué se ve.** Ordenada por fecha de la más antigua a la más reciente, así que
  **la primera página es entera de diseños ya entregados**: lo pendiente queda en
  las páginas siguientes (75 diseños, de 10 en 10, ocho páginas). Solo se puede
  pulsar el título de la fila. Cada fila lleva un «⋯» que repite lo de la ficha.
  Los filtros son buscador, Estado, Diseñador, «Desde» y «Hasta». El buscador
  solo mira la semana elegida, y hay dos consejos de Ayuda para avisarlo
  («El buscador solo mira lo que ya está en pantalla» y «Si falta un diseño, mira
  las fechas antes que nada»). En el móvil, cada diseño es una tarjeta de unos
  100 px: caben cinco por pantalla, todos entregados.
- **Por qué importa.** Heurística 5 (prevención de errores): quien busca un diseño
  de la semana que viene concluye que no existe. Un consejo que explica una
  trampa no la quita (heurística 10: la ayuda no debe tapar un fallo de diseño).
  Y el orden contradice la tarea: se abre Diseños para ver lo que falta.
- **Propuesta.** Lo del plan (◀ semana ▶, estado en control segmentado, fila
  entera pulsable, de 15 controles a 6), más: **lo pendiente primero**, por
  urgencia, y lo entregado plegado al final; buscador que mire todas las fechas
  (o, si cuesta, que diga «3 resultados en otras semanas»); y un buscador global
  con ⌘K desde cualquier pantalla. Sin paginación de 10: cargar más al bajar.
- **Mochi.** `SegmentedControl`, `ContextMenu` para el «⋯» por pulsación larga,
  `CommandPalette` y `useCommandK` para el buscador global (ya existen). **Le falta
  a Mochi:** la lista de datos o tabla (Studio la hace a mano con bloques blancos
  por fila), el selector de fechas y el campo con sugerencias.
- **Impacto alto · Esfuerzo medio.**

### 3.7 Diseños · calendario

- **Qué se ve.** Un mes entero en el que solo la primera semana tiene algo,
  porque los filtros siguen limitados a la semana elegida: cuatro filas vacías.
  Los eventos, en verde sobre verde a 12 px (4,25 a 1, no llega) y de 22 px de
  alto; un domingo enseña «+22 más». El título del mes va en mayúsculas espaciadas
  y monoespaciadas. Hay errores de accesibilidad de la librería del calendario
  (flechas sin nombre, atributos que no le corresponden).
- **Por qué importa.** Un mes vacío dice «no hay nada» cuando sí lo hay
  (heurística 1). Y la app entera se organiza por semanas.
- **Propuesta, decisión de Mario.** O vista de semana (siete columnas, que casa con
  el resto de la app), o quitar el calendario: la lista con ◀ semana ▶ hace su
  trabajo.
- **Mochi.** **Le falta a Mochi:** calendario.
- **Impacto bajo · Esfuerzo medio.**

### 3.8 Diseños · crear

- **Qué se ve.** Ventana grande (de la app, con X y velo oscuro) con una tarjeta
  por pieza: tipo, jugador, fecha y hora, diseñador, detalles, «Carpeta de Drive»
  y «Título». La primera nace abierta (bien, desde hoy). Cada tarjeta nueva nace
  vacía: no hereda tipo, partido ni fecha de la anterior, aunque un lote suele ser
  del mismo partido. Al pie, «1 diseño · peso 0» y crear, que pregunta otra vez.
  «Quitar» en rojo aunque solo haya una tarjeta.
- **Por qué importa.** Flexibilidad y eficiencia (heurística 7): repetir lo mismo
  en cada tarjeta es el mayor coste de la pantalla. La confirmación final existe a
  propósito (crear avisa a personas), pero se puede integrar en el propio botón.
- **Propuesta.** Heredar de la anterior y «Duplicar»; fechas rápidas («Hoy»,
  «Mañana», días de la semana); el botón dice lo que hará: «Crear 5 diseños»; sin
  «peso»; «Quitar» como icono y solo con más de una tarjeta.
- **Mochi.** Se queda en la app mientras Mochi no tenga fecha y campo con
  sugerencias (lo dice el plan). Lo demás (`Dialog`, `Select`, `TextField`,
  `TextArea`, `Button`) ya existe.
- **Impacto medio · Esfuerzo medio.**

### 3.9 Ficha de un diseño · repensar desde cero

**(repensar)** Se abre desde cinco pantallas: es la pieza más usada.

- **Qué se ve hoy.** Ver «No noto apenas diferencia», arriba. En resumen: el
  formulario de antes en una caja de Mochi; el «⋯» abajo a la izquierda; la
  acción principal no es la habitual; la competición manda sobre el jugador; sin
  imagen; sin cierre visible; la fecha con año y en letra monoespaciada; el
  avatar y el nombre del diseñador por separado, uno al lado del otro.
- **Cómo sería desde cero**, por lo que necesita quien la abre:
  1. **Saber qué pieza es.** Jugador como título; competición y partido debajo;
     la imagen de la última versión si la hay (en grande en el ordenador, en
     miniatura en el móvil).
  2. **Saber en qué punto está.** Una línea: etiqueta de estado y una frase,
     «Pendiente · entrega mañana a las 18:00». Sin las tres filas de etiqueta y
     valor.
  3. **Saber de quién es y cambiarlo.** Avatar y nombre como **un solo control**
     que abre la lista del equipo, con lo que tiene cada uno.
  4. **Hacer lo que toca.** Un botón a todo el ancho que cambia con el momento:
     **Entregar** mientras el equipo no suba al feed; después, Subir a revisión →
     Revisar → Nueva versión. Lo raro (Editar, Drive, Eliminar, Volver a
     pendiente), en el «⋯» **de arriba a la derecha**, junto al cierre.
  5. **Lo demás, plegado** (divulgación progresiva): detalles, versiones y votos.
- **Por qué importa.** Ley de Hick (una decisión clara por momento), heurísticas 4
  y 6, y la jerarquía de la Gestalt: lo que más importa, más grande y arriba.
- **Una decisión para Mario.** En el ordenador, ventana centrada (lo decidido en
  junio) o panel lateral que deje ver la lista detrás: con el panel, un gestor
  repasa diez diseños sin abrir y cerrar diez ventanas. Mochi tiene las dos
  (`Dialog` y `Drawer`).
- **Mochi.** `Dialog`, `Menu`, `Badge`, `Avatar`, `Button`, `Collapsible`. **Le
  falta a Mochi:** botones en la cabecera del `Dialog` (es lo que obligó a poner
  el «⋯» abajo), un cierre visible opcional y un `Select` con foto en cada opción.
  Y arreglar la medida de pantalla, que hoy obliga a dos rodeos.
- **Impacto alto · Esfuerzo medio.**

### 3.10 Revisión

- **Qué se ve.** Una tarjeta con la imagen, los datos y dos botones de Mochi en
  píldora. Es la pantalla más clara de la app. Pero **en un portátil los botones
  quedan bajo el borde**: a 900 px de alto, «Aprobar» empieza en el 883 y se ve una
  franja de 17 px; a 800, no se ve nada sin desplazar. En el móvil sí caben. El
  título lleva un icono que ninguna otra página lleva y va centrado cuando los
  demás van a la izquierda. El aviso de la demostración no llega al contraste
  (4,39 a 1) y su «Salir» mide 30×18.
- **Por qué importa.** Ley de Fitts y heurística 1: la acción de la pantalla tiene
  que estar a la vista sin buscarla.
- **Propuesta.** En el ordenador, la imagen con un alto máximo que deje siempre
  los botones visibles, o imagen a la izquierda y datos y botones a la derecha.
  Atajos de teclado (por ejemplo A para aprobar, C para pedir cambios) enseñados
  con su tecla. Fuera el «+» de la barra de abajo en esta pantalla.
- **Mochi.** `Kbd` para enseñar los atajos.
- **Impacto medio · Esfuerzo bajo.**

### 3.11 Campograma (vista de Agentes)

- **Qué se ve.** Cinco cifras arriba, dos de ellas a cero y en gris (parecen
  desactivadas); la categoría como pestañas (en el móvil, desplegable) y un
  buscador; el campo con un círculo por posición y su número; la leyenda debajo.
  Las pestañas sin elegir no llegan al contraste (4,39 a 1), y la etiqueta de «en
  cesión» tampoco (3,99). En la lista, los nombres de jugador son el único sitio
  pulsable de la fila (20 px de alto). El panel de cada jugador es una hoja
  lateral de la app, de unas 925 líneas de código con su formulario.
- **Propuesta.** La del plan: categoría y buscador en una línea, solo las señales
  que no son cero y como botones que filtran, sin la cifra que repite la categoría
  y sin leyenda; fila entera pulsable; y el panel, al final, como el `Drawer` de
  Mochi (decisión 5 del plan).
- **Mochi.** `SegmentedControl`, `Drawer`, `TextField`.
- **Impacto medio (para Agentes) · Esfuerzo alto** (el panel).

### 3.12 Ajustes · General

- **Qué se ve.** Una página larga (2.800 px en el móvil) con cuatro bloques. Sus
  rótulos van en dorado (2,2 a 1). La foto sale con iniciales distintas a las de la
  cabecera (1.6). Correo y rol como campos bloqueados, en gris claro difícil de
  leer. Tema como tres botones sueltos. Los seis interruptores de avisos sin
  nombre (1.7), con mayúsculas a la inglesa y en inglés («Deadlines»). Una caja con
  borde que parece un control y solo es un texto («Preferencias de canales»).
  Debug abierto del todo.
- **Por qué importa.** Heurística 8 y 4.1.2 de WCAG. Comparado con Studio, que
  pone cada bloque en una tarjeta con su título y controles de Mochi, aquí se lee
  como un formulario.
- **Propuesta.** La del plan (correo y rol como texto, tema en control
  segmentado, una frase en vez de la caja, Debug plegado, textos llanos), con las
  piezas de Mochi.
- **Mochi.** `TextField`, `SegmentedControl`, `Switch`, `Accordion` para Debug.
- **Impacto medio · Esfuerzo bajo.**

### 3.13 Ajustes · Miembros

- **Qué se ve.** Tarjetas en tres columnas con un avatar grande, el nombre y el
  rol en mayúsculas de 10 px. Las de gestor, en dorado sobre dorado (2,05 a 1). La
  cuenta de prueba de Director, sin estilo (1.6). En oscuro, el azul de diseñador
  se queda en 3,86 a 1.
- **Propuesta.** Filas compactas (la del plan) con el rol en texto llano y un
  punto de color.
- **Mochi.** `Avatar`, `Dialog`, `Select`.
- **Impacto bajo · Esfuerzo bajo.**

### 3.14 Ayuda

- **Qué se ve.** Está bien. Los rótulos en dorado (2,2 a 1) y los títulos saltan
  de nivel. Dos consejos explican trampas que deberían quitarse (el alcance del
  buscador y el de las fechas), y otro describe la carga con un formato que ya no
  es el de la pantalla.
- **Propuesta.** Cuando se arregle el buscador (3.6), retirar o reescribir esos
  dos consejos. Ojo: los identificadores de los consejos son públicos (regla de
  `.claude/rules/consejos.md`).
- **Impacto bajo · Esfuerzo bajo.**

---

## 4. Lo que Mochi no tiene y haría falta

Por orden de lo que desbloquea:

1. **Barra lateral** (diseñada en `sidebar.md`, sin código). Sin ella, el armazón
   no puede ser de Mochi.
2. **Barra de navegación inferior para el móvil** (su diseño la deja para
   después). Es lo que Mario preguntaba.
3. **Botones en la cabecera del `Dialog` y un cierre visible opcional.** Es lo
   que obligó a encajar la ficha.
4. **Lista de datos o tabla**: filas enteras pulsables, con «⋯», pulsación larga y
   orden por columnas. Studio la hace a mano; la app la necesita en cinco
   pantallas.
5. **Tonos de estado en `Badge`**: «hecho» y «aviso» (ámbar).
6. **Selector de fecha y hora, calendario y campo con sugerencias** (ya estaban
   en la lista de octubre).
7. **`Select` con foto en las opciones**, para elegir personas.
8. **Lista de avisos** para la campana.
9. **Tarjeta de cifra** sin gráfica (Inicio).
10. **Medir bien la pantalla al montarse**: hoy la app lleva dos rodeos para ese
    fallo (anotados en el plan).

---

## 5. Decisiones que son de Mario

1. **El fondo**: la crema de la app o el gris cálido con tarjetas blancas de Mochi
   (1.2). Se recomienda el de Mochi.
2. **La acción principal de un diseño pendiente**: «Entregar» mientras el equipo
   no use el feed, o «Subir a revisión» ya (3.9).
3. **La ficha en el ordenador**: ventana centrada o panel lateral (3.9).
4. **Inicio y Mi semana del diseñador**: una sola pantalla o dos (3.3).
5. **El calendario**: vista de semana o fuera (3.7).

---

## 6. Lista por prioridad

Ordenada por impacto entre esfuerzo. Lo marcado con «Mochi» espera a una pieza de
Mochi.

| # | Qué | Impacto | Esfuerzo | Dónde |
|---|---|---|---|---|
| 1 | El acento como relleno y un tono fuerte para el texto; la sección activa en relleno sólido | Alto | Bajo | 1.1 |
| 2 | Un solo juego de valores: Mochi manda en forma, capas y movimiento; la app, en color de marca y de dato | Alto | Medio | 1.2, 1.3, 1.4 |
| 3 | Entregar en un toque con «Deshacer», visible siempre, y fuera las confirmaciones de lo reversible | Alto | Bajo | 1.8, 2, 3.3 |
| 4 | El jugador visible en todas las listas y como título de la ficha | Alto | Bajo | 1.12 |
| 5 | La ficha desde cero: qué pieza es, en qué punto está, de quién es, qué toca; «⋯» y cierre arriba | Alto | Medio (Mochi) | 3.9 |
| 6 | Diseños: lo pendiente primero, fila entera pulsable y buscador que mire todas las fechas (y ⌘K) | Alto | Medio | 3.6 |
| 7 | Semana y página de un diseñador con las mismas filas, entregados plegados y enlace visible | Alto | Medio | 3.4, 3.5 |
| 8 | Una sola forma para fechas, personas y estados | Medio | Bajo | 1.5, 1.6 |
| 9 | Nombres para el lector de pantalla y un solo anillo de foco | Medio | Bajo | 1.3, 1.7 |
| 10 | Revisión: botones siempre visibles en un portátil y atajos de teclado | Medio | Bajo | 3.10 |
| 11 | Armazón con la barra lateral de Mochi, campana dentro, sin cabecera duplicada; píldora inferior cuando exista | Alto | Alto (Mochi) | 3.1 |
| 12 | Crear por lotes heredando de la tarjeta anterior | Medio | Medio | 3.8 |
| 13 | Ajustes y Miembros con piezas de Mochi y textos llanos | Medio | Bajo | 3.12, 3.13, 1.10 |
| 14 | Inicio del gestor: cifras que llevan a su lista, sin repetidos | Medio | Bajo | 3.2 |
| 15 | Campograma: barra de arriba y, al final, el panel como `Drawer` | Medio | Alto | 3.11 |
| 16 | Calendario en semana o fuera | Bajo | Medio | 3.7 |
| 17 | Puntos de urgencia quietos con «reducir movimiento» | Bajo | Bajo | 1.9 |

**Cómo encaja con el orden del plan** ([`mochi-reorganizacion-plan.md`](mochi-reorganizacion-plan.md)):
los puntos 1, 2, 8 y 9 no son de ninguna pantalla y conviene hacerlos **antes**
de seguir pantalla por pantalla, porque cambian todas a la vez y evitan que cada
pantalla nueva de Mochi vuelva a quedar como un parche. Después, el orden del plan
sirve, con la ficha (5) rehecha y no solo retocada, y el armazón (11) en cuanto
Mochi tenga la barra lateral.
