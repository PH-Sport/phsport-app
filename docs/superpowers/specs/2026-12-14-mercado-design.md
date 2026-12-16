# Mercado: necesidades de clubes y jugadores de fuera, junto al campograma

**Fecha:** 2026-12-14 · **Estado:** aprobado por Mario el mismo día, con tres decisiones más tras verlo en marcha (abajo, «Lo que decidió Mario al verlo»); construido ese día y subido a staging en el commit `feat(mercado)` (lo que queda, en el pendiente 19 de `docs/estado-y-traspaso.md`) · **Tamaño:** proyecto pequeño, primera versión

## Por qué

Los agentes llevan un Excel, «Mercado invierno», para cubrir necesidades: qué busca
cada club (posición, condiciones) y qué jugadores podrían encajar. No es la cartera de
PH: es un tablero de movimientos posibles, más cerca del scouting, que se rellena con
el tiempo y siempre tiene huecos. La idea es llevarlo a la app, al lado del
campograma, para que se consulte de un vistazo. Por ejemplo: «un club alemán busca un
mediocentro, ¿quién encaja?», y al revés.

Cuando un club busca una posición, los agentes miran **todos** los jugadores: los de
la cartera de PH y los de fuera que tienen controlados. Por eso el Mercado tiene su
propia lista de jugadores de fuera, **separada de la cartera**.

## Objetivos

- Una pantalla «Mercado» en la sección de Agentes, junto a Campo y Lista.
- Clubes con lo que buscan. Lo que falte se lee como «Sin datos aún» y no es un error.
- Jugadores de fuera de PH, con los datos que piden los clubes.
- Un cruce automático por posición, con los jugadores de PH y los de fuera por
  separado, y un registro de a quién se ha ofrecido ya.
- Funciona en los dos sentidos: desde un club ves quién encaja, y desde un jugador ves
  qué clubes buscan su posición.
- Arranca con lo que ya hay en el Excel.

## Lo que no entra en esta versión

- Avisos: el Mercado no dispara campanita, móvil ni correo.
- Exportar a Excel.
- Pasar un jugador de fuera a la cartera de PH.
- Filtrar por edad, pie o altura. En esta versión la edad que pide un club va en la
  nota, y el cruce se hace solo por posición.
- Ventanas de mercado (invierno o verano): es una sola lista viva. Lo cubierto se
  marca como cubierto.
- Historial de cambios como el de la cartera.

**Sería un fracaso aunque funcionase** que los jugadores de fuera se mezclaran con la
cartera de PH, o que un dato del Excel acabara en el repositorio, que es público.

## Restricciones

- **El repositorio es público.** Ni el Excel, ni los clubes con lo que buscan, ni
  nombres de jugadores entran en ningún archivo versionado: ni migraciones, ni tests,
  ni documentos. La carga se hace desde fuera del repo, como la de la cartera.
- **La base de desarrollo es la de producción.** La migración solo añade cosas y una
  fila de permiso, y renombra un rol, así que `main` no se rompe.
- **Permisos en un solo sitio** (`.claude/rules/permisos.md`): el permiso se declara en
  `lib/utils/access.ts` y se da a un rol por migración. Nunca se compara el nombre de
  un rol.
- **Número de migración:** 058, reservado con la sesión «Conversaciones pendientes».
  La 055 sigue sin aplicar, así que la 058 entra antes en la base viva. Hay que
  anotarlo en el estado.

## Enfoques considerados

1. **Listas propias en la app, junto a la cartera** (elegido). Permite el cruce
   automático, separa lectura de edición con los permisos de siempre y deja la
   cartera intacta.
2. **Enseñar el Excel tal cual**, incrustado o como tabla de solo lectura. Es barato,
   pero no cruza nada, no separa quién lee de quién edita y arrastra el vocabulario
   mezclado del Excel.
3. **Meter a los jugadores de fuera en la cartera** con una marca. Rompe justo lo que
   Mario pidió, que estén separados, y ensucia el campograma.

Solo el primero cumple el porqué.

## Lo que decidió Mario

- **Quién edita:** Agentes lo lee por defecto, y editan solo unas personas elegidas.
  Para eso se aprovechan los dos roles que ya hay:
  - «Director» pasa a llamarse **«Responsable»** y además edita el Mercado.
  - **«Agente»** no cambia de nombre: lee el Mercado y sigue editando la cartera como
    hasta ahora.
  - Ojo: quien tenga que editar será Responsable, y eso también le deja invitar y
    gestionar agentes y dar de baja jugadores.
- **Datos del jugador de fuera:**
  - Todo lo que pide el Excel tiene su propio campo: nombre, posiciones, club actual,
    año de nacimiento, pie, altura y quién lo lleva.
  - Lo que cambia a menudo, como la situación del contrato, va en «Anotaciones».
- **Cruce:** las sugerencias automáticas y, además, el registro de a quién se ha
  ofrecido.
- **Condiciones del Excel de Alemania** («A / B»): se leen como traspaso y sueldo, con
  esa etiqueta, de forma **provisional**. Se guardan como texto, así que cambiarlo no
  obliga a tocar la base.
- **«Second striker»:** cuenta como delantero y como mediapunta, con el texto original
  en la nota. En general, cuando el Excel es más concreto que la posición, el texto
  original va a la nota.
- **Los nombres de la columna «Opciones»** son jugadores de la cartera de PH: se
  enlazan como ya ofrecidos.
- **Nombre de la pantalla:** «Mercado».

### Lo que decidió Mario al verlo (2026-12-14, la misma tarde)

- **Un país cada vez.** La lista de 111 clubes en una sola tira era infinita. Arriba van
  unas pestañas de país con cuántos clubes tiene cada uno («España 34»), y se ve solo
  el elegido. Empieza en España; después, de más clubes a menos. En el móvil, la fila
  se desliza de lado. La búsqueda **no** mira el país: mientras se escribe, salen los
  clubes de todos los países que encajan, agrupados por país, para que nadie necesite
  saber de dónde es un club para encontrarlo. Se descartó una lista de países como
  primera pantalla, porque era un toque más para lo mismo.
- **Lo buscado sale coloreado**, como en WhatsApp: al escribir «Bund», esas letras se
  ven en el color de la marca en cada resultado. Usa la misma regla que la búsqueda,
  así que no importan las tildes ni las mayúsculas.
- **«Encajan · De PH» no es toda la cartera.** *(Cambiado el 2026-12-16: ver abajo.)* Sacar a todos los jugadores de PH de la
  posición no ayuda, porque la mayoría no se va a mover pronto. El Mercado es una
  pantalla viva: los responsables ponen **en el mercado** a los jugadores de PH que
  están por moverse, desde el propio Mercado y con una nota corta de por qué («acaba
  contrato en junio», «busca cesión»). Solo esos salen en «Encajan». Se marca desde el
  Mercado y no desde la ficha del campograma: Mario lo eligió así para llevar todo el
  mercado desde una pantalla. Al estrenarlo entran ya los tres que el Excel traía
  ofrecidos. Quitar a uno del mercado pide confirmación, porque se pierde la nota; a
  quién se le ofreció se conserva.

### El cambio de rumbo (Isma y Mario, 2026-12-16)

**La cartera entera de PH se puede ofrecer, sin ponerla antes «en el mercado».** Al usarlo,
Isma vio que para proponer a un jugador a un club había que ir a añadirlo, volver y
buscarlo otra vez. Son más de 160, y la condición de Mario es que no abrume a nadie, tampoco
a alguien de 70 años en un móvil. Aprobó un boceto que se podía tocar, y quedó así:

- **Nadie sale hasta que se pide.** La ficha de un club dice a quién se ofreció y tiene un
  botón «Ofrecer jugador» por necesidad. Se descartó dejar la lista en la ficha: un club con
  cuatro necesidades abría con casi cien nombres.
- **Primero, los de su nivel.** Al elegir, salen abiertos los de la posición y el nivel del
  club (seis de mediana, frente a veinte sin mirar el nivel); los demás, plegados y con su
  número. El buscador encuentra a cualquiera, juegue donde juegue.
- **Se marcan varios y se ofrecen de una vez**, con un botón que no se mueve de abajo.
- **También al revés:** en la ficha de un jugador, los clubes que buscan su posición, con
  «Ofrecer» en cada uno.
- **«Añadir jugador» queda solo para los que no son de PH**: alguien a quien la agencia le
  tiene echado el ojo. Los de PH se dan de alta en el campograma, como siempre.

El nivel de un club sale de su categoría (`clubLevel`, en `lib/utils/mercado.ts`): RFEF y
cantera son lo suyo, y todo lo demás va con 1ª y 2ª, también los extranjeros, porque así los
junta la cartera.

## Datos

Son cinco tablas nuevas, aparte de las `portfolio_*` (cuatro de la 058 y una de la 059):

| Tabla | Qué guarda |
|---|---|
| `market_clubs` | Nombre (obligatorio), equipo (opcional: separa filial, juvenil o sub-20 del mismo club), país, categoría (texto) y anotaciones del club |
| `market_needs` | Club, posiciones (de las once del campograma; vacío = cualquier posición), anotaciones, condiciones (texto) y estado (`open` / `covered`) |
| `market_players` | Nombre (obligatorio), posiciones (al menos una), club actual, año de nacimiento, pie (`right` / `left` / `both`), altura en cm, quién lo lleva y anotaciones |
| `market_offers` | Una necesidad y un jugador **de PH o de fuera**, uno de los dos y nunca ambos, con quién lo apuntó y cuándo |
| `market_ph_players` | **Sin uso desde el 2026-12-16.** Los jugadores de PH «en el mercado» (059), con una nota opcional de por qué se movían. Retirarla pide una migración |

Todas llevan `created_at`, `updated_at` y `updated_by` (los ofrecimientos, `created_by`), y los pone la base. Al borrar
un club se borran sus necesidades, y al borrar una necesidad o un jugador, sus
ofrecimientos. Un jugador de la cartera nunca se borra (se da de baja), y su
ofrecimiento se conserva.

**Permisos en la base:**
- Leer: `in_department(…, 'agentes')`.
- Crear, cambiar y borrar: `has_permission(…, 'editar_mercado')`.
- Creativo no lo ve.
- La cuenta de desarrollador tiene el permiso por ser admin absoluto (053).

## Pantallas

**Mercado** (`/mercado`) es una sola entrada en la barra lateral y en la tab bar, detrás
de Campo y Lista. Dentro hay dos vistas, *Clubes* y *Jugadores*, con búsqueda y
un botón «Filtros» (desde el 2026-12-16; antes, un desplegable de posición). En Clubes,
además, una pestaña por país, y los filtros incluyen las categorías de ese país.

```
Mercado                              [Clubes] [Jugadores]
Buscar…                                    [Filtros · 2]
[Lateral der. ✕] [Primera RFEF ✕]  5 clubes
[España 34] [Italia 40] [Alemania 26] [Polonia 5] …   ← se desliza en el móvil
  Club A        Primera RFEF   LD · MC · DEL    1 ofrecido
  Club B        Segunda RFEF   Sin datos aún
```

Con algo escrito en la búsqueda, las pestañas no filtran: sale «Buscando en todos los
países» y los resultados agrupados por país. Salvo con una categoría marcada, que es de un
país: entonces busca solo en él. La vista *Jugadores* tiene una pestaña por nivel de la
cartera («1ª y 2ª», «RFEF», «Cantera») y otra «De fuera»; buscar mira en todas.

- **Panel de un club:**
  - Arriba, sus anotaciones.
  - Debajo, cada necesidad: posiciones, nota, condiciones y estado.
  - En cada necesidad, a quién se ofreció ya y «Ofrecer jugador». Editarla, marcarla
    cubierta y borrarla van en su botón «…».
- **Elegir a quién se ofrece:** el buscador, «De su nivel» abierto y los demás grupos
  plegados. Como mucho diez por grupo, con «Ver los N que faltan». Quien ya está ofrecido
  ahí o ya es de ese club solo sale al buscarlo, con el porqué y sin casilla. Salir con
  alguien marcado pregunta antes.
- **Panel de un jugador de fuera:** sus datos, los clubes con necesidades abiertas que
  buscan alguna de sus posiciones, con «Ofrecer» en cada uno, y a qué clubes se ha ofrecido.
  Los de su nivel van antes, y salen seis con «Ver los N que faltan».
- **Panel de un jugador de PH:** su posición, su año, su club y un enlace a su ficha del
  campograma; debajo, lo mismo que el de uno de fuera.
- **Ficha de un jugador de PH en el campograma:** un bloque pequeño que dice cuántos clubes
  buscan su posición y a cuáles se ha ofrecido. «Ver en el Mercado» abre su panel ahí
  (`/mercado?ph=<id de la cartera>`), como `?club=` abre un club y `?jugador=` un
  jugador de fuera; si ya no está en la cartera, un aviso.
- **Edición, solo para Responsables:**
  - Dar de alta y editar clubes, necesidades y jugadores de fuera.
  - Marcar una necesidad como cubierta.
  - Ofrecer, a varios de una vez (o se guardan todos o ninguno), y quitar un ofrecimiento.
  - Borrar, con confirmación.
  - Editar envía solo los campos que cambiaron, para que dos responsables a la vez no
    se pisen; si los dos cambian el mismo campo, gana el último que guarda. Si una
    escritura no toca ninguna fila, el aviso no culpa al permiso: puede que otra
    persona lo haya cambiado o borrado.
- **Agentes sin permiso:** ven lo mismo sin ningún botón de cambiar.

## Cómo se traduce el Excel

La carga es una sola vez, desde un guion **fuera del repo**. Lo carga el agente con el
permiso de Mario, que lo pidió el 2026-12-14. Reglas:

- Cada fila del Excel es un club, y cada línea de «Posiciones» es una necesidad.
- **Clubes con varios equipos** (primer equipo, filial, juvenil, sub-20) van como
  entradas separadas, con el equipo puesto.
- **País:** sale de la hoja. Si una hoja junta dos países, se decide club a club. Las
  hojas de categorías españolas («Primera RFEF», «Segunda RFEF», «Cantera») son
  España, con esa categoría.
- **Posiciones:**
  - Sin lado: «central», «extremo» y «winger» cuentan los dos lados. «Carrileros»
    cuenta los dos laterales. «Mediapunta», «MP», «CAM» y «10» cuentan los dos
    mediapuntas.
  - Con matiz: «MC 6», «MC 8», «MCD» y «DM» van como mediocentro, con el matiz en la
    nota. «CAD» (carrilero derecho, según la leyenda del Excel) va como lateral
    derecho.
  - Por el pie: «central zurdo» va como central izquierdo y «CB right-footed» como
    central derecho. Cuando la banda de un extremo es dudosa («ED para izquierda»,
    «RW left»), cuenta en los dos lados, con el texto original en la nota.
- **Estados en vez de posiciones** («nada para enero», «refuerzos en general»…): van a
  la nota del club y no crean necesidad. «Cualquier posición» y «sub-23 de nivel»
  crean una necesidad de cualquier posición.
- **Condiciones:**
  - Las de la hoja de Alemania se escriben «Traspaso A · Sueldo B».
  - Las demás se copian tal cual.
  - Las erratas en cifras se copian tal cual: las corrige quien sepa la cifra.
- **Opciones:** se enlazan como ofrecimiento a la necesidad cuya posición encaja con
  la del jugador de la cartera.
- **Clubes sin nada:** se cargan igual y se ven como «Sin datos aún».

## Orden de construcción

Cada fase se comprueba antes de pasar a la siguiente: tipos, lint, build y la prueba
que toque.

1. **La base y los permisos:**
   - La migración 058: tablas, reglas de acceso, `editar_mercado` para el rol con
     `gestionar_agentes`, y el cambio de nombre a Responsable.
   - El permiso en `access.ts`, con su frase.
2. **Cargar el Excel** desde fuera del repo, comprobando los recuentos contra el Excel.
3. **La pantalla en lectura:** la entrada de navegación, las dos vistas, los paneles y
   el cruce. El cruce es lógica pura en `lib/utils/` y tiene tests.
4. **La edición para Responsables.**
5. **El bloque en la ficha del campograma.**

## Lo que queda a quien construya

La maquetación exacta de las filas y los paneles, siguiendo los del campograma; los
textos vacíos; el orden dentro de cada país; y el «+» de la tab bar en el Mercado (si
da de alta un club para Responsables o no aparece).
