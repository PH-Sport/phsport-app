# Plan de salida a producción

> **Actualizado:** 2026-12-15. Mario le dio el visto bueno ese día. Dice
> qué queda antes de juntar `preview` con `main`, en qué orden y cuándo está hecha cada
> fase. El detalle de cada cosa vive donde se enlaza; aquí solo van el orden, las
> dependencias y el final de cada fase. Al cerrar un paso, táchalo aquí con su fecha.

**Lo que decidió Mario (2026-12-15):** se sale cuanto antes, pero sin dejar nada a
medias. Los rediseños con decisión van **antes** de salir. El feed de revisión deja de
estar en espera. Arreglar los avisos al móvil y rehacer los del feed son trabajos
distintos y van en fases separadas. Isma entra cuando haya más trabajo hecho; si se
alarga, Mario avisa y entra antes.

## De un vistazo

| Fase | Qué es | Depende de |
|---|---|---|
| 0 | Recoger lo que está suelto | — |
| 1 | Mochi: las piezas comunes | 0 |
| 2 | Avisos al móvil: que no se apaguen en silencio | 0 |
| 3 | Avisos del feed: que suenen lo justo | 0 |
| 4 | Los cuatro rediseños | 1 |
| 5 | Campograma y Mercado | 1 |
| 6 | El feed, con el equipo | 3 y 4.1 |
| 7 | Ensayo general | todo lo anterior |
| 8 | Salida | 7 |

**Dos vías a la vez.** La 2 y la 3 tocan la base y un archivo suelto, así que pueden ir
mientras se hace la 1, que toca casi todas las pantallas. La 4 y la 5 esperan a la 1:
hacerlas antes sería construir con piezas que se van a cambiar.

## Fase 0 · Recoger lo que está suelto

1. ~~Guardar lo suelto: la limpieza de código con las migraciones 055 y 060 (ya
   aplicadas), y el botón único «Añadir jugador».~~ HECHO el 2026-12-15.
2. ~~Subirlo a staging.~~ HECHO el 2026-12-15.
3. Mario invita a Isma desde staging, como Responsable. Es la primera invitación
   completa desde la 055: sirve de prueba. **No frena a las demás fases:** Mario decide
   cuándo.

**Hecha cuando:** staging enseña lo último. La invitación queda para cuando diga Mario.

## Fase 1 · Mochi: las piezas comunes

Por piezas y no por pantallas, para no tener dos estilos en la misma. Entre paréntesis,
los archivos que usaban la pieza antigua el 2026-12-15. Cada paso sube a staging solo.

1. **Instalar la 0.5.0**, quitar los dos apaños de ancho y pasar las explicaciones de la
   barra lateral (estado, §2 de diciembre).
2. **Botones** (28).
3. **Campos**: una línea (15), varias líneas (6) y desplegables (9). Arregla F3.13.
4. **Ventanas y confirmaciones**: ventanas (8), hojas (2), confirmaciones (11). Arregla
   F3.4, F3.5 y F4.12.
5. **Menús, pestañas, perfil y campana.** Arregla F2.10.
6. **Recuadros** (superficies, 20; tarjetas, 6).
7. **Avisos emergentes.** A los de Mochi les faltan el tono de error y la descripción:
   antes hace falta una versión nueva de Mochi. Arregla F2.12.
8. **Barra de abajo y barra lateral** (P2.9).
9. **Remates:** la letra de máquina en fechas y cifras, los fondos teñidos del acento,
   F2.15, F3.10 y F4.10.

**Hecha cuando:** una búsqueda no encuentra ninguna pieza antigua y Mario ha visto cada
paso en staging, en ordenador y en su iPhone.

## Fase 2 · Avisos al móvil: que no se apaguen en silencio

Hoy el interruptor dice «activado» si el navegador guarda una suscripción, sin mirar si
todavía sirve. Deja de servir en dos casos: si cambiaron las claves con las que se creó,
o si el servidor ya la borró por caducada. Nadie se entera. **No se ha visto pasar:** es
lo que permite el código (`lib/push/use-push-subscription.ts`).

1. Comprobar al abrir la app que la suscripción usa la clave actual y sigue en la base;
   si no, renovarla sola.
2. Probarlo con el móvil de Mario y con ningún otro.
3. El 2026-12-17, comprobar que sale el recordatorio de entregas de las 8:00 (060).

**Las claves no se tocan antes de salir.** La actual no se puede leer (en Vercel y en
Supabase es de solo escritura), pero funciona. Si se cambiara con la versión vieja en
producción, los móviles del equipo dejarían de recibir avisos. Cambiarla es opcional y va
después de la fase 8, con el arreglo ya en producción: `NEXT_PUBLIC_VAPID_KEY` en Vercel
y `VAPID_PUBLIC_KEY` y `VAPID_PRIVATE_KEY` en Supabase, las tres a la vez.

**Hecha cuando:** una suscripción estropeada a propósito se arregla sola al abrir la app.

## Fase 3 · Avisos del feed: que suenen lo justo

Las reglas están decididas: pendiente 18 de
[`estado-y-traspaso.md`](estado-y-traspaso.md). Aquí, el orden para construirlas. Todo
sigue apagado para el equipo (057) hasta la fase 8.

1. **Cuándo suena:** al que revisa, solo cuando pasa de no tener nada a tener algo. Al
   diseñador, en el móvil solo «Te piden cambios»; «Aprobado», en la campana.
2. **Franja de 8:00 a 22:00**, hora de Madrid. Lo de fuera suena a las 8:00.
3. **Recordatorio a las 12:00 y a las 18:00** para lo que lleve más de dos horas
   esperando.
4. Probar las tres con la cuenta de Mario.

El interruptor «Revisión» de Ajustes ya existe y la función del móvil lo respeta: nada
que hacer ahí.

**Hecha cuando:** una tanda de prueba de diez diseños hace sonar el móvil de Mario una
vez y no diez, y a nadie más.

## Fase 4 · Los cuatro rediseños

Decididos y con maqueta: pendiente 14 del estado, «Cuatro pantallas con decisión y sin
construir». Cada uno sube a staging y Mario lo ve antes de empezar el siguiente.

1. **Revisión en el portátil.** Antes iba la última porque el feed estaba en espera;
   ahora va la primera, porque el equipo lo verá así en la fase 6.
2. **Entrada y contraseña.** Arregla F3.11. Cambiar la contraseña se prueba con la cuenta
   de prueba, que después se borra con el «sí» de Mario.
3. **Debug apartado.**
4. **La página del diseñador.** La más grande. Arregla F1.6, F1.12 y F1.13. Lleva
   dentro **Drive**, que arranca con la cuenta de Google de Mario (2026-12-04, confirmado
   el 2026-12-15). Es provisional: mientras, se resuelve la cuenta de PH o se estudia que
   cada persona conecte la suya. Construirlo de modo que cambiar de cuenta no obligue a
   rehacerlo.

**Hecha cuando:** las cuatro están en staging y Mario ha dado el visto bueno a cada una.

## Fase 5 · Campograma y Mercado

1. **Filtros del campograma** (P4.3, decidido). Arregla F4.9.
2. **Entrenadores en un solo campo** (P4.8, decidido). Guardarlos como fichas cambia la
   base: pide el «sí» de Mario antes de aplicarlo.
3. **Fallos sueltos del campograma:** F4.1, F4.2, F4.4, F4.5, F4.7, F4.8, F4.11 y F4.13.
4. **Mercado:** los dos fallos y hacerlo más directo (pendiente 19, puntos 5 y 6). Lo
   segundo está sin decidir: primero, un boceto.

**Hecha cuando:** esos puntos están cerrados en [`fallos-fichados.md`](fallos-fichados.md)
y en el pendiente 19, e Isma ha usado el Mercado sin ayuda.

## Fase 6 · El feed, con el equipo

1. Mario lo prueba en su iPhone, desde staging.
2. Mario decide si Izan y Lluís cierran revisiones, si subir cuenta como entregado y
   cuándo se borran las imágenes.
3. Se enseña al equipo con la demostración y se recoge qué cambiar.

**Hecha cuando:** lo que pida el equipo está hecho o anotado para después.

## Fase 7 · Ensayo general

1. Un repaso por rol: Gestor, Diseñador, Responsable y Agente.
2. La matriz de navegadores entera y un iPhone de verdad, en claro y en oscuro.
3. Una revisión independiente de permisos y base: la 055 y la 060 no la tuvieron.
4. Los fallos sueltos que queden abiertos (F2.13): se arreglan o se aparcan por escrito.

Durante esta fase no entra nada nuevo.

**Hecha cuando:** no queda ningún fallo que impida trabajar.

## Fase 8 · Salida

1. Avisar al equipo del día, de qué cambia y del aviso nuevo de las mañanas.
2. Juntar `preview` con `main`, con merge (`main` tiene dos commits propios).
3. Desplegar la función de borrar cuentas, cuyo código ya está en el repo.
4. Comprobar producción con una cuenta de cada rol.
5. Encender los avisos del feed para el equipo.

**Hecha cuando:** el equipo lleva un día trabajando en producción sin nada roto.

**Después, aparte:** la limpieza de la base (049 y lo de Jugadores, pendiente 11), borrar
la clave antigua de IA en Vercel (pendiente 1), pasar el repositorio a privado y, si se
quiere, las claves de los avisos (fase 2).

## Lo que no entra en esta salida

- **El lector con IA del Mercado y los partidos** (pendientes 19 y 10): ideas nuevas.
- **Rediseñar el panel de crear diseños** para Jota: sin estudiar todavía.
- **Consejos nuevos** (P3.8): Mario ya decidió que van después de producción.
