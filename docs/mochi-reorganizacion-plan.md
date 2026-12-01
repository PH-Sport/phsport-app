# Reorganización de la app con Mochi

> **Estado:** propuesta del 2026-12-01, pendiente de que Mario la apruebe. Nada de
> lo que sigue está hecho salvo donde se dice. El mismo día se hicieron los
> arreglos sueltos (paso 1 del orden), con su visto bueno. Sale de un repaso de todas las
> pantallas (capturas en móvil y escritorio, solo lectura) contrastado con el
> código. Contexto y orden general: pendiente 14 de
> [`estado-y-traspaso.md`](estado-y-traspaso.md); el plan anterior, cuyas reglas
> siguen valiendo salvo donde se dice, es [`rediseno-plan.md`](rediseno-plan.md).

## Para qué

Mario, 2026-11-30: aprovechar Mochi para reorganizar «ligeramente la UX/UI […] de
manera que a todos les parezca más cómodo, pulido y profesional, sin necesidad de
tener mil botones por doquier». Hasta hoy solo el feed de revisión usa piezas de
Mochi (fase 1, pendiente 14): el resto de la app está como estaba.

## Criterios

1. **Una acción principal por pantalla o por ficha**, a la vista. Lo secundario va
   a un menú «⋯» (Editar, Drive, Eliminar…).
2. **No confirmar lo que se deshace en un toque.** Entregar o reasignar se hace al
   momento, y el aviso trae «Deshacer». Se confirma solo lo que no tiene vuelta
   atrás fácil (borrar, volver a pendiente). Es lo que ya pedía el plan de junio
   (7.3b) y el código no llegó a hacer.
3. **Cada cosa en un solo sitio.** Si un botón, una cifra o un enlace ya está en
   otra parte de la misma pantalla, se quita.
4. **Guardar solo.** Un ajuste se guarda al tocarlo, no con un botón al pie.
5. **Una sola pieza para móvil y escritorio** cuando Mochi ya la adapta: su ventana
   y su panel flotante son hoja en el móvil y ventana o panel en el ordenador.
6. **Sin mezclar capas** de Mochi y de Radix en un mismo recorrido (regla de
   Mochi): una ventana pasa a Mochi con todo lo que abre encima.

## Fallos reales que salieron del repaso

No eran opinión: se podían reproducir. **Arreglados los ocho el 2026-12-01**, y
comprobados en el navegador sin escribir en la base. Cómo quedó cada uno, en la
última columna.

| Fallo | Dónde | Qué pasaba | Cómo quedó |
|---|---|---|---|
| La sobrecarga se contradice | Inicio (`admin-dashboard.tsx`, regla «más de 5 activos») y Semana (`equipo/page.tsx`, regla «carga por encima de la capacidad») | La misma persona sale «con sobrecarga» en Inicio y sin ella en Semana | Una sola regla, la de capacidad, en `lib/utils/workload.ts`, para Inicio, Semana y la página de cada diseñador. La barra de Inicio también mide carga sobre capacidad |
| Los avisos de Ajustes se pierden | Ajustes · General (`use-user-preferences.ts`) | Tema y acento se guardan al tocarlos; nombre, alias, vista y los 6 interruptores, solo con «Guardar cambios», que en móvil queda ~1.800 px más abajo. Si sales sin pulsarlo, se pierde sin aviso | Todo se guarda solo: los avisos al tocarlos (si falla, vuelven atrás y lo dice), la vista al elegirla y el nombre al salir del campo. Sin «Guardar cambios» |
| La barra de abajo marca «Inicio» donde no es | Ajustes y Ayuda, en móvil (`mobile-tab-bar.tsx`, `activeHref = routeHref ?? items[0]`) | Parece que estás en Inicio | Fuera de las pestañas no se marca ninguna |
| Revisión sin rótulo | Cabecera de escritorio (`lib/ui/section-label.ts` no tiene `revision`) | La barra de arriba sale vacía | Dice «Revisión» |
| Un consejo de Ayuda miente | `lib/help/tips.ts` | Dice que en escritorio el «+» está en la cabecera (no está) y que es un «círculo dorado» (sale del acento) | «Dónde se crean los diseños», con el sitio real en cada uno (mismo id) |
| Crear: cada tarjeta nace plegada | `use-design-draft.ts` (`addCard` no la abre) | Un toque de más por diseño en cada alta por lotes | Una tarjeta sola nace abierta; al añadir, se abre la nueva |
| La ficha ofrece dos botones que acaban igual | Ficha del diseño | «Subir a revisión» ya marca entregado (`afterUpload`), y al lado está «Marcar como entregado» | «Marcar como entregado» pasa a botón secundario. El rediseño de la ficha (paso 3) lo lleva al «⋯» |
| Los botones del feed quedan tapados | Revisión, móvil | Con nota o votos, la tarjeta crece y los botones caen bajo la barra de abajo | Se quedan pegados encima de la barra de abajo |

Capturas que no sirvieron (repetir si hace falta): el Inicio de Agentes (la cookie
de vista no se aplicó), la página de un diseñador (el id no tenía datos esa
semana) y Mi semana e Inicio del diseñador (la cuenta de desarrollador entra como
mánager). Esas pantallas se valoraron por el código.

## Decisiones que son de Mario

1. ~~**El color de acento.**~~ **Decidido y hecho el 2026-12-01.** Se queda el
   dorado de PH por defecto y el selector, simplificado a cuatro colores (Dorado,
   Verde, Azul, Morado). Mario: PHSPORT tiene sus colores de marca y elegir color
   es una personalización que gusta.
   - **Mochi sigue el color de cada persona.** Las reglas de acento de
     `lib/theme/accent-colors.ts` le pasan el acento, el texto de encima y un tono
     fuerte para usar suelto (más oscuro en el dorado claro). La prueba de ese
     archivo comprueba que todo se lee.
   - **Se retiraron Rojo y Rosa** (se confundían con los errores y con «Pide
     cambios»), **Naranja** (pegado al dorado y al ámbar de los avisos) **y
     Turquesa** (entre Verde y Azul). Nadie los usaba.
   - **Descartado:** pasar la app al matcha de Mochi. La advertencia de que el
     texto no se leería sobre acentos oscuros era falsa: Mochi deja cambiar
     también el color del texto, y la app ya tenía un par legible para cada color.
   - **Detalle pendiente:** el comentario de la columna `profiles.accent_color` en
     la base aún lista los ocho. Se corrige en la próxima migración que toque
     `profiles`.
2. **Entregar y reasignar sin confirmación**, con «Deshacer» en el aviso
   (criterio 2). Aplicado en la ficha el 2026-12-01 al aprobar Mario su paso 3;
   falta Mi semana. Crear diseños confirma a propósito (lo dice el código); eso se
   queda salvo que Mario diga otra cosa.
3. ~~**Una sola regla de sobrecarga**~~: la de capacidad. Aplicada el 2026-12-01
   con los arreglos sueltos, que Mario aprobó con esta recomendación dentro.
4. **El rótulo de la cabecera en escritorio solo al desplazar**, como en móvil. Va
   contra una decisión anotada en `header.tsx`.
5. **El panel del campograma desde el borde.** El plan de junio cerró «nada de
   hojas desde el borde» y el del campograma es lateral; con Mochi sería su `Drawer`.

## Pantalla por pantalla

**Armazón** (cabecera, barra lateral, barra de abajo, perfil, campana)
- Ajustes y Ayuda una sola vez en escritorio (pie de la barra lateral; fuera del
  menú del avatar). Creativo/Agentes, que solo usa la cuenta de desarrollador, al
  menú de perfil también en escritorio. «Contraer» como botón de icono con su atajo.
- Perfil y campana como `Popover` de Mochi: una pieza en vez de dos (desplegable en
  escritorio y hoja en móvil).
- Campana: «Marcar leídas» a la vista, «Borrar todas» al «⋯», fuera el filtro
  Todo/No leídas (las no leídas ya se distinguen).
- El «+» solo donde se crea (fuera de Revisión, donde compite con «Aprobar»).
- Sin Mochi: la barra lateral y la de abajo siguen siendo propias, con sus muelles.

**Inicio · mánager**: avisos sin el número grande («02» cuenta tipos de aviso, no
diseños), cada aviso enlaza a su sitio, un solo botón («Repartir sin asignar»);
la tira de cifras de 4 a 2 (Entregados y Atrasados), porque «Equipo» y «Activos»
repiten la tarjeta de carga; las filas de carga llevan a la página de la persona.

**Inicio · diseñador**: el bloque principal gana su acción («Entregar») y sobra uno
de los dos «Ver mi semana».

**Mi semana**: entregar en un toque con «Deshacer» (hoy pide confirmación siempre).

**Semana del equipo y página de un diseñador**: los entregados, plegados en una
línea al pie de cada tarjeta (hoy son casi la mitad de las filas, tachados); la
flecha a la persona, visible (hoy solo aparece al pasar el ratón); tarjetas
alineadas arriba; un solo nombre para la sección («Semana» en el menú, «Equipo» al
volver). En la página de la persona, tres cifras en vez de cuatro y las mismas
filas que en Semana.

**Diseños · lista**: ◀ semana ▶ en vez de «Desde» y «Hasta» (la confusión número
uno, según el propio consejo `rango-de-fechas`; Semana ya lo hace así), con las
fechas sueltas en un panel; Estado como control segmentado; fuera la columna «⋯»
(repite lo que hay en la ficha; queda como clic derecho o pulsación larga) y
«Mostrar 10»; la fila entera abre la ficha. De ~15 controles a 6.

**Diseños · ficha** (la más usada: se abre desde cinco pantallas). En marcha desde
el 2026-12-01, en tres pasos:
- **Paso 1, hecho.** La ficha, el zoom y la pregunta de «Volver a pendiente» son
  ventanas de Mochi (Mochi admite una encima de otra), y Editar aparta la ficha y la
  devuelve al terminar. El contenido es el de antes. La ventana de Mochi no trae X:
  se cierra tocando fuera, con Esc o, en el móvil, arrastrando la hoja.
  **Rodeo:** Mochi 0.4.0 mide la pantalla una sola vez, al montarse, y en el móvil
  podía quedarse con un ancho viejo (450 px en 390). La ficha le pide medir otra vez
  al abrirse. Avisado a Mochi; cuando lo arregle, el rodeo sobra.
- **Paso 2, hecho.** Menos botones a la vista:
  - **El «⋯».** Al pie de la ficha, porque la cabecera de Mochi no admite botones.
    Lleva Editar, la carpeta de Drive si la hay, «Entregar sin subir» o «Volver a
    pendiente», y Eliminar donde la pantalla lo permite (hoy, Diseños).
  - **Estado.** Una sola etiqueta que junta entrega y revisión
    (`designStateBadge`, con su prueba).
  - **Diseñador.** Desplegable de Mochi con su foto; en el móvil abre el selector
    del teléfono.
  - **Fuera.** Los botones sueltos y «Sin Drive».

  Ojo hasta que el equipo use el feed: entregar sin subir, que hoy es lo
  habitual, pasa a estar en el «⋯». Desde Mi semana se sigue entregando en un
  toque.
- **Paso 3, hecho.** Una sola acción principal al pie, a la derecha del «⋯» y en
  el color de cada persona (`primaryReviewAction`, con su prueba):
  - **«Subir a revisión»** si no hay nada subido;
  - **«Revisar»**, que lleva al feed, si te toca opinar (`canReviewFromSheet`);
  - **«Nueva versión»** si han pedido cambios;
  - **ninguna** si está en revisión sin que te toque, o aprobado.

  «Original», y «Nueva versión» cuando no es la principal, van como botones
  secundarios en el cuerpo.
  - **Sin preguntar.** Entregar y reasignar se hacen al momento, y el aviso trae
    «Deshacer». A un exmiembro no se puede devolver. Volver a pendiente sigue
    preguntando. Decisión 2 de abajo, aplicada solo a la ficha: Mi semana sigue
    preguntando al entregar (paso 5).
  - **Segundo rodeo por el mismo fallo de Mochi.** Su bloqueo de scroll le ponía a
    `<html>` un `padding-right` calculado con la medida vieja (76 px en el móvil) y
    la página de detrás se estrechaba. `globals.css` lo anula: con
    `scrollbar-gutter: stable` esa compensación nunca hace falta. Avisado a Mochi.

Lo propuesto:
- Cabecera: título, «⋯» y cerrar. El «⋯» lleva Editar, Drive, Entregar sin subir o
  Volver a pendiente, y Eliminar.
- Una sola acción principal a todo el ancho según el momento: Subir a revisión →
  Revisar (si te toca) → Nueva versión (si piden cambios).
- Estado y revisión en una sola línea; fuera «Sin Drive» como botón muerto.
- Editar por intercambio (se cierra la ficha, se abre el formulario, al guardar
  vuelve la ficha) en vez de apilar una ventana encima, como pide la regla de
  interacción del plan de junio.
- Pasa entera a Mochi (`Dialog`, `Menu`, `Select`, `Button`) con todo lo que abre:
  confirmaciones y el zoom de la imagen. Antes, comprobar si Mochi admite una
  ventana encima de otra (el zoom); si no, la miniatura lleva al feed.

**Diseños · crear**: la tarjeta nace abierta y, al añadir otra, se abre la nueva;
Detalles, Drive y Título dentro de un «Más» plegado; «Quitar» como icono (y no
aparece al editar); el «peso» solo con un tipo elegido. **Se queda en Radix** por
ahora: la fecha y el campo con sugerencias no los tiene Mochi.

**Ajustes · General**: todo se guarda solo (los interruptores al tocarlos, el nombre
al salir del campo) y desaparece «Guardar cambios»; Email y Rol como texto, no como
campos bloqueados; tema y vista como control segmentado; la caja de «Preferencias
de canales», una frase; «Debug» plegado; textos en castellano llano («Nuevas
asignaciones», «Entregas próximas»).

**Ajustes · Miembros**: filas compactas en vez de tarjetas; en la ventana de cada
persona, un solo «Guardar» que incluya el rol y sin «Cancelar» (ya está la X). La
ventana, su desplegable, sus confirmaciones y la invitación pasan juntas a Mochi.

**Ayuda**: está bien; solo corregir textos (el «+», y que un agente vea consejos
del campograma y no de una vista que no tiene).

**Campograma**: arriba, categoría y buscador en una línea; debajo, solo las
señales que no son cero y como botones que se vean (hoy parecen cifras); fuera
«Jugadores», que repite el número de la categoría, y la leyenda; en la lista móvil,
un solo «Ordenar». El panel lateral (~925 líneas) va el último.

## Orden propuesto

Por fases pequeñas, con tipos, pruebas, build y capturas entre una y otra:

1. ~~**Arreglos sueltos**~~: la tabla de fallos de arriba. HECHO el 2026-12-01.
2. **Armazón.** El acento ya está decidido (decisión 1).
3. **Ficha del diseño**, cuando llegue la 0.4.0 de Mochi (botón a todo el ancho,
   etiqueta, avatar).
4. **Diseños · lista y crear.**
5. **Inicio, Mi semana, Semana y página de un diseñador.**
6. **Ajustes y Miembros.**
7. **Campograma**: primero la barra de arriba; el panel, al final.

## Lo que Mochi no tiene y harán falta

Tabla, calendario, selector de fecha y campo con sugerencias. Los dos últimos
estaban en la lista de octubre (`Combobox` y fechas). Mientras no existan, las
pantallas que los usan (crear diseños, filtros de fechas) siguen con las piezas
de la app.
