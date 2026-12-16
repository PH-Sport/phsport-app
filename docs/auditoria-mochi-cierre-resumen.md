# Auditoría de cierre de Mochi · resumen

> **Fecha:** 2026-12-02. Resume la [auditoría completa](auditoria-mochi-cierre-2026-12-02.md)
> (capas 0 a 4) y propone el orden de trabajo. Es una foto de ese día: lo que se
> vaya haciendo se anota en el estado ([`estado-y-traspaso.md`](estado-y-traspaso.md),
> pendiente 14) y en el [plan de Mochi](mochi-reorganizacion-plan.md), no aquí.
>
> **Qué se miró:** el código de `preview` (staging, commit `da22a45`), lo mismo que
> subirá a producción, montado en local como en producción. Solo lectura: sin
> escribir en la base, sin avisos y sin commits. **Sin comprobar:** un iPhone de
> verdad y Safari, y entregar, subir, reasignar, crear o borrar de verdad.
>
> Los fallos se citan F1.1 a F4.13 (capa y número) y las preguntas, P1.1 a P4.8.
> Cada uno tiene en la auditoría su entrada, resultado esperado, resultado real y
> la línea que lo causa.

## Lo esencial

- **La app parece Mochi, pero por dentro casi todo es lo de antes.** Solo 9
  archivos usan piezas de Mochi. Quedan 45 piezas antiguas (206 usos) y 15 cosas
  que se hacen de dos o más maneras: tres sistemas de botones, cuatro de ventanas,
  dos de confirmaciones, tres de desplegables, cinco de explicaciones al pasar…
- **54 fallos que se pueden reproducir:** 12 en lo más usado, 15 en Revisión,
  Semana y el armazón, 14 en Ajustes, Ayuda y acceso, y 13 en el campograma.
- **40 preguntas para Mario.** Varias bloquean trabajo (abajo, «Decisiones»).
- **Lo más rentable no es de ninguna pantalla:** lógica repetida en varios sitios
  que, puesta en uno solo, arregla fallos en varias pantallas a la vez.
- **El campograma es la zona más sana por dentro**; su trabajo es sobre todo
  cambiar piezas, salvo el panel lateral (650 líneas).

## Lo más grave

Fallos que hacen daño o engañan sin que nadie lo note. No dependen de Mochi.

| Fallo | Qué pasa |
|---|---|
| **F2.2 y F2.3** | En Revisión, las flechas del teclado aprueban desde cualquier sitio, también con un menú abierto. Dejando la tecla pulsada se aprueban 9 diseños en 3 segundos, y cada aprobación avisa al diseñador |
| **F3.1** | El recordatorio diario de plazos **falla cada mañana desde enero** (316 ejecuciones). Arreglarlo es empezar a mandar un aviso nuevo al equipo: ver P3.1 |
| **F3.2** | El interruptor «Cambios de Estado» de Ajustes controla un aviso que no existe |
| **F3.3** | Miembros: al cerrar la ventana de una persona, el cambio de rol se pierde sin avisar |
| **F3.8** | Ajustes: si vacías tu nombre, guarda como nombre el principio de tu correo |
| **F2.5** | La semana se corta con la hora del servidor, que en Vercel es la universal: un diseño del lunes a la 01:30 sale en la semana anterior |
| **F1.9 y F2.8** | Las preguntas de borrar, volver a pendiente o pedir cambios nombran la competición, no el jugador. Esta semana hay 19 «COPA DEL REY»: no sabes cuál borras |
| **F1.4, F1.5 y F1.6** | Inicio cuenta mal los que vencen, avisa de «sin asignar» por un diseño ya entregado, y el del diseñador esconde la entrega más urgente si hay otra atrasada |
| **F4.3** | Campograma: «Recuperar» envía dos veces y no se nota que el toque ha servido |
| **F2.11** | Borrar un aviso de la campana falla sin decir nada |

**Tres son de la tanda del 2026-12-01 (fases C y D) y ya están en staging:** el
nombre cortado a 57 px en Mi semana en el móvil (F1.7), «Entrega Mañana» con
mayúscula en la ficha (F1.11) y el calendario atado a una semana y al buscador
(F1.2).

**Accesibilidad**, para hacerla de una vez: la campana no se usa con teclado
(F2.10); la ventana de Miembros no cierra con Esc y el foco se queda detrás
(F3.5); el ojo de la contraseña no se alcanza y mide 20 px (F3.13); el foco se
pierde al cerrar el panel del campograma (F4.11); la foto de Ajustes no se alcanza
con el teclado (F3.9).

## Lo común: hacerlo una vez

1. **Abrir la ficha**, copiado en cinco páginas: un solo gancho que además lea y
   limpie `?open=` (arregla F1.1).
2. **Entregar, volver a pendiente y «Deshacer»**, escritos dos veces con textos
   distintos: un solo sitio.
3. **Fechas de entrega**, cinco formatos distintos: uno, con su prueba.
4. **Urgencia y estado de un diseño**, decididos dentro de componentes y sin
   prueba: a `lib/utils/`, con prueba.
5. **El nombre de un diseño**: el jugador primero, en títulos, preguntas y avisos
   (F1.9 y F2.8).
6. **La semana**: un solo sitio que la corte con la hora de España (F2.5) y que
   viaje en la dirección (F2.6).
7. **Quién entra en cada pantalla**, decidido en cinco sitios: uno (F2.1).
8. **Textos**: mensajes en inglés («Failed to fetch», «Close»), mayúsculas a la
   inglesa («Nuevas Asignaciones»), «Haz clic» en el móvil. Una pasada.
9. **Campograma**: la situación de un jugador se dice de once maneras, la
   búsqueda se calcula tres veces y escribir en la cartera está en tres sitios.

## Orden de trabajo propuesto

Por fases pequeñas, con tipos, lint, pruebas y build entre una y otra, como pide
el proyecto. Cada fase tiene su «hecho cuando» en la auditoría.

1. **Lo grave y mis tres fallos de la tanda anterior.** Todo lo de «Lo más grave»
   menos F3.1, que espera a P3.1, y menos F1.4 a F1.6 y F2.5, que se arreglan de
   paso en la fase 2 (la primera versión de este resumen los ponía en las dos).
   Primero F2.2 y F2.3, antes de que el equipo use el feed.
2. **Lo común**, los puntos 1 a 7. Arregla de paso F1.1, F1.4 a F1.6, F2.5 y F2.6.
3. **Pasar a Mochi por piezas, no por pantallas:** botones, ventanas y
   confirmaciones, desplegables, menús y pestañas, campos, y después interruptores,
   avatares, esqueletos y explicaciones. Cada pieza está hecha cuando una búsqueda
   no encuentra la antigua. Perfil y campana pasan a `Popover` aquí. Los avisos
   emergentes esperan: a los de Mochi les falta el tono de error y la
   descripción.
4. **Las pantallas que esperan una decisión tuya** (abajo): calendario, Inicio del
   diseñador, cabecera del ordenador, ventana de Miembros, login, panel del
   campograma.
5. **Con Mochi 0.5.0:** la barra de abajo, la lateral y los botones en la cabecera
   de las ventanas. Antes de darlas por buenas, en un iPhone de verdad.
6. **Limpieza:** código sin uso (5 archivos y 7 funciones), archivos grandes
   (panel del campograma y ficha), la letra de máquina en fechas y cifras, y los
   tintes del acento.

## Decisiones pendientes

Las que bloquean trabajo van en **negrita**. Detalle y recomendación de cada una,
en la auditoría.

**Diseños, ficha e Inicio**
- **P1.1** ¿Se quita el calendario? (recomendado: sí).
- P1.2 Un diseño entregado sin imagen, ¿sigue ofreciendo «Subir a revisión»?
- P1.3 En Mi semana, ¿«Entregar» o «Subir»?
- **P1.4** ¿Inicio del diseñador y Mi semana, una pantalla o dos?
- P1.5 ¿Mi semana enseña cuatro semanas o una con ◀ ▶?
- P1.6 ¿Eliminar solo desde Diseños o desde cualquier ficha?
- P1.7 ¿Se borran los diseños de prueba de junio de 2027? (es escribir en la base)
- **P1.8 y P4.5** ¿El dorado «solo para la acción principal» incluye «Aprobado», «Visto bueno», cifras, barras e iniciales?
- **P1.9** ¿Se quitan los tipos de diseño y el peso? (pendiente 17)
- P1.10 ¿Hace falta dejar un diseño sin asignar desde la ficha?

**Revisión, Semana y armazón**
- **P2.1** Las flechas en Revisión: ¿protegidas y a la vista, o fuera? (recomendado: protegidas).
- P2.2 Revisión en un portátil: ¿imagen a la izquierda o más baja?
- P2.3 El aviso «Instala PHSPORT»: ¿solo, o en un sitio fijo?
- P2.4 ¿En qué pantallas se queda el «+»?
- **P2.5** ¿Se quita la franja de arriba del ordenador y la campana y el avatar van a la barra lateral?
- P2.6 ¿Ajustes, Miembros y Ayuda salen del menú del avatar?
- P2.7 ¿Cerrar sesión pregunta o no?
- P2.8 La campana como dice el plan: ¿vale tal cual?
- **P2.9** Barras de abajo y lateral: ¿esperar a Mochi 0.5.0? (recomendado: sí).
- P2.10 ¿Una tarjeta «Sin asignar» en Semana?
- P2.11 ¿«Semana» en todo, en vez de «Equipo»?
- P2.12 ¿Se queda la página de cada diseñador o Semana lleva a Diseños filtrado?

**Ajustes, Ayuda y acceso**
- **P3.1** El recordatorio de plazos: ¿se arregla (será un aviso nuevo cada mañana) o se quita?
- P3.2 «Cambios de Estado»: ¿se quita la fila? ¿Los avisos de revisión llevan la suya?
- P3.3 Ventana de una persona: ¿rol a la vista y un «Guardar»? (recomendado: sí).
- P3.4 ¿Ver y anular invitaciones pendientes?
- P3.5 ¿Cambiar la contraseña desde Ajustes, o basta con «¿Olvidaste…?»?
- P3.6 El panel carbón del login: ¿se queda o pasa a blanco?
- P3.7 Debug: ¿plegado en Ajustes o en una página aparte?
- P3.8 Consejos de Revisión y de Agentes en Ayuda: ¿ahora o tras producción?
- P3.9 El rol «Diseñador senior», ¿es a propósito? (corrige la documentación, no la app)
- P3.10 ¿La cuenta de prueba de Director sigue en Miembros?

**Campograma**
- **P4.1** El panel: ¿lateral o como la ficha de un diseño? (recomendado: lateral).
- P4.2 «Foto» y «División», sin usar: ¿se quedan, se pliegan o se quitan?
- P4.3 En Lista, ¿las señales filtran la lista?
- P4.4 ¿Se puede editar a alguien de baja?
- P4.6 Cerrar el formulario con algo escrito: ¿pregunta o no se cierra al tocar fuera?
- P4.7 ¿Un enlace propio para cada jugador?
- P4.8 Los entrenadores: ¿serán más y se editarán desde la app?
