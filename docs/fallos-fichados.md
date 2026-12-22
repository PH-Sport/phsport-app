# Fallos fichados

> **Actualizado:** 2026-12-16 (lo cerrado ese día, en «Arreglados»). En qué fase cae cada uno de los que
> quedan: [`plan-salida-a-produccion.md`](plan-salida-a-produccion.md). Antes, 2026-12-09 (la fase 2 entera, siete sueltos, F2.9, F2.16 y F3.15, arreglados el 2026-12-08 y subidos a staging el 2026-12-09; F1.13, nuevo). Lista
> viva de los fallos conocidos que siguen abiertos, para que nadie los apunte dos
> veces y para ver qué queda. Sale de la
> [auditoría de cierre](auditoria-mochi-cierre-2026-12-02.md) (2026-12-02), cruzada
> el 2026-12-07 con el código de `preview` (`981db90`). De sus 54 fallos, a
> 2026-12-08 siguen abiertos 23, hay 29 arreglados y 2 se fueron con el calendario. Aparte, al
> medir los saltos al navegar (2026-12-08) entraron tres nuevos: F1.13, abierto, y F2.16 y
> F3.15, arreglados ese día. La auditoría es
> una foto y no se toca; el estado de cada fallo se lleva aquí. Cada código tiene
> en ella su entrada, lo esperado, lo real y la línea que lo causa.
>
> **Al arreglar uno:** pásalo a «Arreglados» con fecha y commit, y actualiza la
> página de capturas (abajo, «Capturas») con su «después». Uno nuevo entra con el siguiente
> número de su capa (F1.17, F2.18…) o, si no se ha podido reproducir, como V17,
> V18…

**Fase** es la del orden de trabajo del
[resumen de la auditoría](auditoria-mochi-cierre-resumen.md): 2, lo común; 3,
Mochi por piezas; 5, con Mochi 0.5.0; 6, limpieza. «P1.4» y similares: lo
resuelve esa decisión de Mario (ver el estado, pendiente 14). «—»: suelto.

## Abiertos

### Inicio y la Semana de quien diseña

Nada abierto (F1.6, F1.12 y F1.13, arreglados el 2026-12-16 al juntar Inicio y Mi semana).

### Diseños y crear

| Código | Qué se ve | Fase |
|---|---|---|
| F1.16 | El filtro por diseñador no ofrece a quien ya no reparte, aunque lo suyo sale en la lista | — |

### Semana

Nada abierto (F2.5 y F2.6, arreglados el 2026-12-08).

### Revisión, entrada y contraseña

Nada abierto (F3.11, arreglado el 2026-12-16).

### Barra lateral, campana y avisos

| Código | Qué se ve | Fase |
|---|---|---|
| F2.20 | En el ordenador, si se pulsa Esc a las pocas milésimas de abrir «Filtros», el panel de Mochi se cierra a la vista pero no se quita del todo. No se nota: el botón sigue abriendo. Hace fallar de vez en cuando la prueba de Lista con el teclado. Es de Mochi | — |
| F2.18 | En Ajustes → Avisos, si no se pueden leer los aparatos de la cuenta, el primer recuadro se queda en blanco y los interruptores, apagados, sin decir por qué | — |

### Ajustes y Miembros

Nada abierto (F3.17, arreglado el 2026-12-16).

### Campograma

| Código | Qué se ve | Fase |
|---|---|---|
| F4.13 | En Lista, en el ordenador, «sin confirmar» se parte en dos líneas (no se reproduce al capturarlo: ver «Capturas») | — |

### Mercado

| Código | Qué se ve | Fase |
|---|---|---|
| F4.20 | En una tableta de pie, con la barra lateral abierta, el título se corta («Merca…») | — |

### Vistos en el código, sin reproducir

No cuentan como fallo hasta verlos, pero su causa sigue en el código. Al
capturarlos (2026-12-07) se vieron V8 y V14 en la app tal cual: ya no son solo
sospechas. Conservan su código.

| Código | Qué pasaría | Fase |
|---|---|---|
| V11 | Darse de alta por invitación son tres pasos hechos desde el navegador | — |

Sin saber todavía: el texto y el enlace del recordatorio de plazos (viven en una
función de la base que no está en el repo) y, en un iPhone de verdad, el teclado
tapando «Guardar» y los desplegables dentro de la hoja.

## Arreglados

- **2026-12-03, `6bbd150`:** F1.7, F1.9, F1.11, F2.2, F2.3, F2.8, F2.11, F3.8, F4.3.
- **2026-12-04:** F2.4 (el aviso de instalar sale una vez, en Inicio), F3.2,
  F3.3 y F4.6.
- **2026-12-07:** F2.7 y el esqueleto de la página de un diseñador.
- **2026-12-08, fase 2 entera (subida a staging el 2026-12-09):** F1.4 y F1.5 (paso 1), F2.5,
  F2.6 y V1 (paso 2), F1.1 (paso 3), F2.1, F3.14 y V4 (paso 5). Sueltos, el mismo
  día: F1.8, F1.10, F2.14, F3.6, F3.7, F3.9 y F3.12. Y F3.15, nuevo: en el móvil,
  mientras carga Revisión, la barra de abajo desaparecía casi un segundo (el
  esqueleto ponía dos píldoras de ancho completo en fila, la página medía el doble
  y el móvil se alejaba). Y, con el sí de Mario, F2.9 y F2.16, nuevo, juntos: la
  barra plegada ya no se abre al recargar, y en el móvil el contenido ya no entra
  deslizándose desde la derecha. Al hacer el commit, apunta aquí su identificador.
- **2026-12-15:** F3.1, el recordatorio de plazos (migración 060, ya en la
  base). Falta verlo salir: el primer día con entregas es el 2026-12-17.
- **2026-12-16** (`718dd9c`): F3.13, el ojo de la contraseña: 40 px y se llega con el
  tabulador.
- **2026-12-16** (`9cee873`), con las ventanas de Mochi: F3.4, F3.5, F4.11 y F4.12.
- **2026-12-16** (`c44e5e6`), al juntar Inicio y Mi semana de quien diseña en
  una sola pantalla, «Semana»: F1.6 (el bloque rojo ya no está; lo atrasado y lo de las
  próximas 48 h salen juntos, por días), F1.12 (una sola cifra de pendientes, que cuenta lo
  de la semana en curso), F1.13 (sin el consejo, nada empuja la pantalla vacía) y V3 (los
  entregados son los de la semana que se mira, entera).
- **2026-12-16** (`8448ead` y `075be29`), con la entrada nueva: F3.11. Un enlace de
  contraseña caducado o ya usado lleva a «Ese enlace ya no vale», que deja pedir otro, se
  llegue como se llegue: por nuestras rutas, con el error de Supabase detrás de la
  almohadilla, abriendo `/reset-password` sin sesión o con la sesión abierta (antes, a
  Inicio sin decir nada). El de confirmar el correo, que pasa por la misma ruta, lo dice en
  la entrada; con la sesión abierta lleva dentro, porque ya está confirmado. Y V12: los errores de entrar, recuperar, contraseña nueva e invitación salen
  en castellano (`lib/utils/auth-copy.ts`).
- **2026-12-16** (`cdc24dc`), Campograma: F4.1, si otra persona da de baja al
  jugador que se mira, se vuelve a la lista de la que se venía (o se cierra) y se dice;
  editándolo, el formulario ya no se convierte en el de un alta, que podía duplicarlo.
  F4.2, F4.5, F4.7, F4.8 y F4.4 («No hay jugadores en esta categoría»). F4.15, que
  pasaba también en el ordenador: «Dar de baja» ya no se cierra al tocar fuera y pregunta antes
  de descartar, como editar; por eso en el móvil su hoja mide ahora lo mismo.
- **2026-12-16** (`cc50175`): F3.16, guardar la edición de un diseño ya no borra
  el borrador de «Crear Diseños».
- **2026-12-16** (`59dea27`), Mercado, dos nuevos: F4.16, un jugador se sugería
  al club en el que ya juega (se compara el nombre entero, sin tildes ni mayúsculas: si
  está escrito de otra manera, se sigue sugiriendo); y F4.17, un club sin necesidades pero
  con nota salía «Sin datos aún»: ahora sale su nota.
- **2026-12-16** (`f231416`), con los menús de Mochi: F2.10. Con el teclado se
  entra en la campana, se recorre, Esc la cierra y el foco vuelve a ella; en la papelera de
  un aviso, Intro lo borra, que antes lo abría. Y con él se acaba «tocar fuera no cierra»
  (pendiente 15 del estado): las dos hojas que quedaban, la campana y el perfil, ya se
  cierran. También arreglado, nuevo: con la ventana estrecha y ratón, la opción de un «⋯»
  en la cabecera de una hoja («Eliminar usuario», en Miembros) no respondía. Con el dedo, sí.
- **2026-12-16** (`f127cc8`), con los filtros de Lista (P4.3): F4.9. Ya no hay
  botón y panel con un nombre cada uno: «Sin club» se llama igual en la opción, en el filtro
  puesto y en el aviso de la lista vacía, y los tres salen del mismo sitio.
- **2026-12-16** (de `bb189b0` a `1894753`), con los recuadros: F2.15 (el cuadrito de «Instala
  PHSPORT», en gris: el dorado flojo que le tocaba no existía en la escala y no se pintaba),
  F3.10 (al cargar, Ajustes mide lo mismo que cargado) y F4.10 (al cargar Lista se ve una
  lista, y el campo ya no baja al llegar la barra de categorías). Y uno nuevo, visto al
  juntarlos: en Miembros, los gestores y los de Agentes no tenían círculo tras las iniciales.
- **2026-12-16** (`179c73b` y `ff4d8ea`), Campograma: F4.18, cerrar la ficha mientras «Recuperar»
  guarda ya no la vuelve a abrir. A editar y al alta les pasaba lo mismo (preguntaban «¿Descartar
  lo escrito?» con lo escrito ya en camino, y la ficha volvía), y dar de baja preguntaba igual:
  ahora, como en el Mercado, mientras se guarda no se cierra. V15, con todos de baja y permiso
  para verlos, se llega a ellos como siempre, por Lista → «Filtros»; sin ese permiso sigue
  saliendo «La cartera está vacía». V16, si los de baja no cargan, el filtro dice «sin cargar» en
  vez de 0, y dentro se puede reintentar.
- **2026-12-16** (`b1d05a4`), Mercado: F4.14, en una tableta cada club va en dos líneas, como
  en el móvil, y las posiciones caben.
- **2026-12-16** (`45b2239` y `6aed30b`), diseños: F3.17, la ventana y la ficha enseñan lo guardado
  desde el primer momento. V2, si la hora no cae en un cuarto, sus minutos salen entre las opciones:
  antes se veía «00», y cambiar solo el día la redondeaba.
- **2026-12-16** (`ff6b9de`), Semana: V6, quien ya no reparte sale, detrás del equipo, las
  semanas en las que tiene algún diseño.
- **2026-12-16** (`a9825e5`), la campana: F2.17, lo que llegaba no se veía hasta recargar. Hay dos
  campanas en la página (cabecera del móvil y barra lateral) y compartían canal: el navegador lo
  cerraba nada más abrirse. El número de Revisión se refresca por esa misma escucha.
- **2026-12-16** (`c6d5651`), diseños: F1.14, el diseño de quien ya no reparte lleva su
  nombre en la ficha y al editarlo. Pasaba también en la lista de Diseños y en «Vencimientos», en
  Inicio. Esa persona solo sale como opción en lo que ya tiene: en cuanto pasa a otra, deja de salir.
- **2026-12-16** (`01f331c`), diseños: F1.15, con la cuenta borrada la ficha dice «Nombre (exmiembro)», como
  la lista, y no «Sin asignar».
- **2026-12-16** (`981e655`), Mercado: F4.19, en una tableta cada jugador va en dos líneas,
  como los clubes. En una sola (desde 1024 px), la última columna tiene un ancho mínimo: a 1024
  tampoco cabía.
- **2026-12-16** (`4928bc0`), con los avisos emergentes de Mochi: F2.12. En el
  móvil salen abajo, sobre la barra, y el título, la campana y la foto quedan a mano. Con
  una ventana abierta salen arriba, para no tapar «Guardar»; con el teclado fuera, por
  encima de él. Se quitan tocándolos. El teclado se probó simulado: falta verlo en un iPhone.
- **2026-12-22**, los saltos al cargar: F2.19 (el velo de una ventana cubre ya todo el ancho) y
  uno sin fichar: en Safari, con ratón, el contenido se movía 11 px al pasar de una pantalla corta
  a una larga. La barra de desplazamiento está ahora siempre (`app/globals.css`). Y las pantallas
  de carga miden lo que la pantalla que llega. Los dos huecos que quedaban se cerraron ese día
  (estado, §8 de diciembre): «Avisos» en Inicio y la ficha de un diseño. Aún pueden moverse una vez
  en la primera visita, o al abrir un diseño desde un enlace si su título ocupa varias líneas.
- **2026-12-22**, los remates de Mochi: F2.13 (en el móvil, «Viendo
  como…» y el rol de prueba van en su propia franja, encima de la cabecera), V5 (la barra del
  navegador, blanca como la página; falta verlo en un Android), V7 (la lista de la campana ya
  no se vacía al releerse) y V8 (en Windows y Linux, «Ctrl+B»).
- **Ya no pasaban (2026-12-16):** al ir a arreglarlos, probados con el fallo provocado.
  V10: si el navegador no deja copiar, la ventana dice «Enlace creado» (`e99b486`). V13: a
  los 5 s dice «No se ha podido comprobar», y el correo se puede tocar (`5a67611`); lo que
  queda cerca es F2.18. V14: desde `5a67611` Agentes también puede activar los avisos, así
  que el consejo le sirve.
- **Desaparecidos con el calendario (2026-12-04):** F1.2 y F1.3.
- **Descartado al capturarlo (2026-12-07):** V9. El esqueleto de Semana tiene la
  forma buena desde junio; lo que decía la auditoría valía para la página de un
  diseñador, arreglada ese mismo día.

## Capturas

Cada fallo con su foto de hoy, en una página aparte (privada de Mario, que es
quien la comparte): https://claude.ai/artifact/3vDa6VrJKJtxtFCB1KJqyR. Arriba, un
tablero con una casilla por fallo, por pantallas y del color de su estado; debajo, las
fichas. Se filtra por pantalla, fase y estado, y un enlace como `#F1-4` abre esa ficha.

Se hicieron el 2026-12-07 sobre `preview` (`981db90`) servida en local con
`npm run build && npm start`, en Chromium. Los nombres de personas y jugadores, los
correos y las fotos se cambian por inventados antes de que lleguen a la pantalla, y
nada se escribe en la base: cada guardado se corta o se contesta antes de salir del
navegador. Donde hizo falta tocar los datos para provocar un fallo (una categoría
vacía, una foto rota, bajas fingidas), lo dice el pie de la foto. Lo que no se ve en
una foto (un aviso que no llega, lo que dice el lector de pantalla) lleva el motivo
en su ficha.

Al capturarlos salió esto, que corrige la auditoría:

- **F4.13 no se reproduce:** en Chrome y en Safari, de 1024 a 1440 px de ancho, la
  columna Año se ensancha y «sin confirmar» cabe en una línea. Sigue en su tabla
  hasta que se vea partido en alguna pantalla o se descarte. El 2026-12-16 tampoco:
  Chromium y WebKit, de 1024 a 1920 px, con la barra lateral abierta y plegada.
- **F3.4, en el ordenador, ya solo es el velo corto:** desde que la campana está en
  la barra lateral (`21233a3`) queda por debajo de la franja sin cubrir. En el móvil
  sí se pulsa a través, como decía la auditoría.
- **V9, descartado** (arriba, en «Arreglados»).

**Para el «después»:** la misma pantalla con los mismos datos inventados, y se
republica la página con la foto nueva en su ficha. Ya lo tienen los arreglados el
2026-12-08, menos tres que no se ven en una foto: V1 (las capturas fingen la
respuesta del servidor; lo cubre su prueba), y F2.1, F3.14 y V4 (los cubre
`middleware.test.ts`, y se comprobaron pidiendo las páginas sin sesión). F1.13, F2.16 y
el «después» de F2.9 están en la página sin foto: son movimiento, no se ven en una foto fija; cómo se
midieron está en el estado (pendiente 14, «Saltos al navegar»). F3.15 solo tiene la del
«después»: la del antes la pisó la comprobación del arreglo. Las herramientas con las que se
hicieron no están en el repo: vivían en una carpeta temporal de la sesión.
