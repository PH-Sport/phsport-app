# Plan de salida a producción

> **Actualizado:** 2026-12-17. Mario le dio el visto bueno el 2026-12-16. Dice
> qué queda antes de juntar `preview` con `main`, en qué orden y cuándo está hecha cada
> fase. El detalle de cada cosa vive donde se enlaza; aquí solo van el orden, las
> dependencias y el final de cada fase. Al cerrar un paso, táchalo aquí con su fecha.

**Lo que decidió Mario (2026-12-15):** se sale cuanto antes, pero sin dejar nada a
medias. Los rediseños con decisión van **antes** de salir. El feed de revisión deja de
estar en espera. Arreglar los avisos al móvil y rehacer los del feed son trabajos
distintos y van en fases separadas. Isma entra cuando haya más trabajo hecho; si se
alarga, Mario avisa y entra antes.

**Cambio de orden (Mario, 2026-12-16): se sale ya, y después por partes.** Le urge que
Agentes esté en producción. La primera salida lleva todo lo que haya en staging, con
Revisión escondida para el equipo (`.claude/rules/permisos.md`). Desde entonces, cada tarea
terminada va a staging, Mario la mira y pasa a producción. Las fases siguen valiendo como
lista de lo que queda, pero ya no frenan la salida.

**La primera salida:**

1. ~~Esconder Revisión.~~ HECHO el 2026-12-16.
2. ~~Repaso por rol, cambio de versión con la app abierta, invitación ensayada y revisión
   independiente de permisos.~~ HECHO el 2026-12-16 (estado, §3 de diciembre).
3. ~~El «sí» final de Mario, la unión con `main` y la función de borrar cuentas.~~ HECHO el
   2026-12-16 (`9bdc8f6`). Queda entrar en producción con una cuenta de cada rol.
4. Mario invita a Isma **desde producción**, como Responsable: el enlace lleva al sitio desde
   el que se crea.

**La segunda, el mismo día:** solo el Mercado (`eb33d63`), sin el resto de staging. Cómo se
separó, en el estado, §3 de diciembre.

**La tercera, el 2026-12-17: todo lo que había en staging** (`be5cdbf`), con la invitación de
grupo. Falta mandar el enlace a las 14 personas de Agentes (estado, pendiente 20).

**Lo siguiente: el feed de revisión** (Mario, 2026-12-17). Es la fase 6, con lo que quede de la 3.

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

**En paralelo, sin frenar nada: acortar los textos** (Mario, 2026-12-16). La app explica
de más. Las reglas están en `.claude/rules/textos.md`. Los de los avisos al móvil ya van
cortos con la fase 2. El resto, 79 cambios que Mario aprobó, HECHO el 2026-12-16.

## Fase 0 · Recoger lo que está suelto

1. ~~Guardar lo suelto: la limpieza de código con las migraciones 055 y 060 (ya
   aplicadas), y el botón único «Añadir jugador».~~ HECHO el 2026-12-15.
2. ~~Subirlo a staging.~~ HECHO el 2026-12-15.
3. La invitación de Isma pasa a la primera salida (arriba, paso 4).

**Hecha cuando:** staging enseña lo último.

## Fase 1 · Mochi: las piezas comunes

Por piezas y no por pantallas, para no tener dos estilos en la misma. Entre paréntesis,
los archivos que usaban la pieza antigua el 2026-12-15. Cada paso sube a staging solo.

1. ~~**Instalar la 0.5.0**, quitar los dos apaños de ancho y pasar las explicaciones de la
   barra lateral (estado, §2 de diciembre).~~ HECHO el 2026-12-15.
2. ~~**Botones** (28).~~ HECHO el 2026-12-15; los dos últimos, con el paso 5. Qué variante toca a cada botón, en
   `.claude/rules/componentes-ui.md`.
3. **Campos, los de las pantallas**: ~~entrada, invitación, contraseña, Ajustes, los
   buscadores y los filtros~~. HECHO el 2026-12-16; arregla F3.13.
4. ~~**Ventanas y confirmaciones**, con sus campos dentro: Ajustes, crear y editar diseños,
   Campograma y Mercado.~~ HECHO el 2026-12-16; arregla F3.4, F3.5, F4.11 y F4.12.
5. ~~**Menús, pestañas, perfil y campana.**~~ HECHO el 2026-12-16 (§4 de diciembre del
   estado); arregla F2.10.
6. ~~**Recuadros** (superficies, 20; tarjetas, 6).~~ HECHO el 2026-12-16 (§4 de diciembre
   del estado).
7. ~~**Avisos emergentes.**~~ HECHO el 2026-12-16, con Mochi 0.6.0 (§4 de diciembre del
   estado); arregla F2.12.
8. ~~**Barra de abajo** (P2.9).~~ HECHO el 2026-12-16 (§4 de diciembre del estado). La
   barra lateral se queda en la app: Mochi no tiene esa pieza.
9. **Remates:** ~~la letra de máquina en fechas y cifras, los fondos teñidos del acento,
   F2.15, F3.10 y F4.10~~, HECHOS el 2026-12-16. ~~Las pestañas de Ajustes y el aviso
   «otras categorías» del campograma~~, HECHOS el 2026-12-22. ~~El modo oscuro
   de Mochi~~, HECHO el 2026-12-22: Mario eligió el gris azulado de la app.

**Hecha cuando:** una búsqueda no encuentra ninguna pieza antigua y Mario ha visto cada
paso en staging, en ordenador y en su iPhone.

## Fase 2 · Avisos al móvil: que no se apaguen en silencio

Hoy el interruptor dice «activado» si el navegador guarda una suscripción, sin mirar si
todavía sirve. Deja de servir en tres casos: si cambiaron las claves con las que se creó,
si el servidor ya la borró por caducada, o si en ese móvil entró otra persona (cerrar
sesión no la quita: los avisos siguen siendo del anterior). Nadie se entera. **No se ha
visto pasar:** es lo que permite el código (`lib/push/use-push-subscription.ts`).

A 2026-12-15 lo tienen activado dos de los cuatro diseñadores que reciben avisos y uno de
los tres gestores que aprueban. Ninguno de los 761 avisos de la campana está leído.

**Decidido con Mario el 2026-12-15:**

- **Una sola ventana** que invita a activarlos, en la pantalla de entrada, igual para
  todos los roles y sin enumerar avisos (2026-12-16: vienen roles y avisos nuevos, y así
  no hay que tocarla). Un agente también la ve, aunque hoy no reciba ninguno. «Ahora no»
  la esconde una semana; a la tercera deja de salir. Sin otra ventana que recuerde
  repasar la configuración: activar lo deja bien.
- **Ajustes:** la columna del móvil, en gris hasta activarlo; al activarlo se encienden
  todos. Vale para la cuenta, no para el aparato: en el ordenador, si el iPhone está
  activado, lo dice y no sale en gris.
- **Correo:** al activar el móvil se apaga solo. Si el móvil deja de recibir, vuelve.
- **Quién recibe qué sale de los permisos, nunca del nombre del rol:** van a entrar más
  perfiles de los dos departamentos y algún rol mixto.

**En marcha desde el 2026-12-16, con el «sí» de Mario.** Pasos 1 a 3 hechos: la 061
aplicada en la base, las dos funciones de envío desplegadas y la app en staging. Antes se
ensayó en una base de usar y tirar (45 comprobaciones, incluida la marcha atrás) y con un
móvil simulado. Ya en la real: un aviso de asignación de prueba, deshecho en la misma
operación, sigue saliendo al momento por correo y al móvil, y las dos funciones arrancan.
**Falta el paso 4:** ningún iPhone de verdad lo ha probado. Lo que conviene saber:

- El correo de respaldo solo sale a quien activó un móvil con la versión nueva (marca
  `email_backup` en sus preferencias). Sin la marca, quien apagara el correo desde `main`
  empezaría a recibirlo, porque las dos versiones comparten base.
- Los avisos de revisión siguen sin correo, tampoco de respaldo. Si «Te piden cambios»
  debe tenerlo, se decide en la fase 3.
- Un aviso que se añada más adelante llega al móvil de quien lo tenga activado, y por
  correo solo si el móvil falla, sin tocar sus preferencias.

Pasos:

1. Comprobar al abrir la app que la suscripción usa la clave actual, sigue en la base y es
   de quien ha entrado; si no, renovarla, o pedir que se pulse si el iPhone lo exige.
2. **El móvil confirma cada aviso que recibe.** Si en 15 minutos no confirma ninguno, sale
   el correo. No vale fiarse de la respuesta de Apple: tras desinstalar o quitar el permiso
   puede seguir contestando que sí, sin plazo conocido
   ([WebKit 249766](https://bugs.webkit.org/show_bug.cgi?id=249766)). Un móvil que lleva
   30 días sin abrir la app no cuenta, aunque confirme: es el teléfono viejo en un cajón.
3. La ventana y los cambios de Ajustes.
4. Probarlo con el móvil de Mario y con ningún otro.
5. El 2026-12-17, comprobar que sale el recordatorio de entregas de las 8:00 (060).

**Las claves no se tocan antes de salir.** La actual no se puede leer (en Vercel y en
Supabase es de solo escritura), pero funciona. Si se cambiara con la versión vieja en
producción, los móviles del equipo dejarían de recibir avisos. Cambiarla es opcional y va
después de la fase 8, con el arreglo ya en producción: `NEXT_PUBLIC_VAPID_KEY` en Vercel
y `VAPID_PUBLIC_KEY` y `VAPID_PRIVATE_KEY` en Supabase, las tres a la vez.

**Hecha cuando:** una suscripción estropeada a propósito se arregla al abrir la app, y un
aviso a un móvil con la app desinstalada llega por correo.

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

**En marcha desde el 2026-12-16, solo para la cuenta de Mario.** Pasos 1 a 3 hechos: la
063 aplicada detrás de la 061 (la 062 queda para la fase 1) y la app en staging. Incluye el
número de la pestaña Revisión, que el acuerdo daba por hecho y no existía: solo le sale a
quien aprueba. Lo que se ve está probado con datos inventados, y la migración, ensayada
detrás de la 061 en una base de usar y tirar con la misma versión que la real: 73
comprobaciones bien, incluidas diez subidas seguidas (un solo aviso, solo a Mario) y la
marcha atrás. **Sin ensayar:** la espera cuando dos subidas coinciden en el mismo
instante, que esa base no puede simular. En la base real, tres subidas simuladas y
deshechas: suena una, a nadie más le llega nada y no sale ningún correo. **Falta el
paso 4**, con su iPhone.

El interruptor «Revisión» de Ajustes ya existe y la función del móvil lo respeta: nada
que hacer ahí.

**Hecha cuando:** una tanda de prueba de diez diseños hace sonar el móvil de Mario una
vez y no diez, y a nadie más.

## Fase 4 · Los cuatro rediseños

Decididos y con maqueta: pendiente 14 del estado, «Cuatro pantallas con decisión y sin
construir». Cada uno sube a staging y Mario lo ve antes de empezar el siguiente.

1. ~~**Revisión en el portátil.**~~ Hecha el 2026-12-16; se ve al abrir
   Revisión.
2. ~~**Entrada y contraseña.**~~ Hecha el 2026-12-16 (§4 de diciembre del estado), en
   producción desde el 2026-12-17. Queda probar de verdad el cambio de contraseña con la cuenta de
   prueba, que después se borra con el «sí» de Mario.
3. ~~**Debug apartado.**~~ Hecho el 2026-12-16 (§4 de diciembre del estado), en
   producción desde el 2026-12-17.
4. **La página del diseñador.** ~~La pantalla~~, hecha el 2026-12-16 (§4 de diciembre del
   estado), en producción desde el 2026-12-17. Queda lo que iba
   dentro, **Drive**, que arranca con la cuenta de Google de Mario (2026-12-04, confirmado
   el 2026-12-15). Es provisional: mientras, se resuelve la cuenta de PH o se estudia que
   cada persona conecte la suya. Construirlo de modo que cambiar de cuenta no obligue a
   rehacerlo.

**Hecha cuando:** las cuatro están en staging y Mario ha dado el visto bueno a cada una.

## Fase 5 · Campograma y Mercado

1. ~~**Filtros del campograma** (P4.3).~~ HECHO el 2026-12-16 (§4 de diciembre del estado);
   arregla F4.9. En producción desde el 2026-12-17.
2. **Entrenadores en un solo campo** (P4.8, decidido). Guardarlos como fichas cambia la
   base: pide el «sí» de Mario antes de aplicarlo.
3. ~~**Fallos sueltos del campograma:** F4.1, F4.2, F4.4, F4.5, F4.7, F4.8 y F4.11.~~ HECHO
   el 2026-12-16. F4.13 no se reproduce.
4. ~~**Mercado:** los dos fallos, el filtro y ofrecer a toda la cartera.~~ HECHO el
   2026-12-16 y en producción desde ese día (estado, §3 de diciembre).

**Hecha cuando:** esos puntos están cerrados en [`fallos-fichados.md`](fallos-fichados.md)
y en el pendiente 19, e Isma ha usado el Mercado sin ayuda.

## Fase 6 · El feed, con el equipo

1. Mario lo prueba en su iPhone, desde staging.
2. ~~Mario decide si Izan y Lluís cierran revisiones, si subir cuenta como entregado y
   cuándo se borran las imágenes.~~ Decidido el 2026-12-31 (pendiente 18 del estado, paso 4);
   construido ese día, en staging. Falta que Mario decida si la casilla puede moverse al marcarla.
3. Se enseña al equipo con la demostración y se recoge qué cambiar.
4. Se abre al equipo: `REVIEW_OPEN_TO_TEAM` y los avisos, a la vez. Lo segundo es una
   migración y pide el «sí» de Mario.

**Hecha cuando:** lo que pida el equipo está hecho o anotado para después.

## Fase 7 · Ensayo general

1. Un repaso por rol: Gestor, Diseñador, Responsable y Agente.
2. La matriz de navegadores entera y un iPhone de verdad, en claro y en oscuro.
3. Una revisión independiente de permisos y base: la 055 y la 060 no la tuvieron.
4. Los fallos sueltos que queden abiertos (F2.13): se arreglan o se aparcan por escrito.

Durante esta fase no entra nada nuevo.

**Hecha cuando:** no queda ningún fallo que impida trabajar.

## Fase 8 · Salida

1. Avisar al equipo de qué cambia y del aviso nuevo de las mañanas. El texto lo tiene Mario.
2. ~~Juntar `preview` con `main`, con merge.~~ HECHO el 2026-12-16 (`9bdc8f6`).
3. ~~Desplegar la función de borrar cuentas.~~ HECHO el 2026-12-16.
4. Comprobar producción con una cuenta de cada rol.

Los avisos del feed ya no van aquí: se encienden al abrir Revisión (fase 6, paso 4).

**Hecha cuando:** el equipo lleva un día trabajando en producción sin nada roto.

**Después, aparte:** la limpieza de la base (049 y lo de Jugadores, pendiente 11), borrar
la clave antigua de IA en Vercel (pendiente 1), pasar el repositorio a privado y, si se
quiere, las claves de los avisos (fase 2).

## Lo que no entra en esta salida

- **El lector con IA del Mercado y los partidos** (pendientes 19 y 10): ideas nuevas.
- **Rediseñar el panel de crear diseños** para Jota: sin estudiar todavía.
- **Consejos nuevos** (P3.8): Mario ya decidió que van después de producción.
