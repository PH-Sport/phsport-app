---
paths:
  - "e2e/**"
  - "playwright.config.ts"
---

# Pruebas de navegador

La matriz de motores, qué cubre cada uno y cómo se regeneran las capturas están
en `docs/testing-navegadores.md`. Lo que no está ahí:

**Las capturas de referencia se hicieron en Windows.** Las dos que hay en
`e2e/__capturas__/` se generaron en la máquina de Windows de Mario. macOS y Linux
dibujan las tipografías de otra forma, así que **en otro sistema esos dos tests
fallan sin que haya ningún fallo real**. No es una regresión: es la línea base,
que es específica del sistema. Si se trabaja desde otro equipo, comparar el
diff visual a ojo y, si solo cambia el grosor del texto, regenerarlas ahí con
`npm run e2e:capturas` — asumiendo que a partir de entonces fallarán en Windows.

**El aviso de «Instala PHSPORT» también es `role="dialog"`.** Una prueba en móvil
que cuente diálogos lo cuenta a él, y parecerá que una hoja no se cierra. Busca la
hoja por algo suyo. Además tapa la parte baja de la pantalla: ciérralo antes de
pulsar lo que quede ahí.

**Una franja vacía de 11 px a la derecha en una captura de iPhone no es que algo
se salga de ancho.** Sale en algunas capturas de WebKit, también en pantallas sin
tocar. Antes de buscar el culpable, mide: `scrollWidth` y quién pasa de 393.

**Para repetir pruebas con la sesión guardada,** sin volver a iniciar sesión:
`PLAYWRIGHT_USER=x PLAYWRIGHT_PASS=x npx playwright test <archivo> --no-deps`. Los
valores solo encienden las pruebas con sesión; quien entra es `e2e/.sesion/usuario.json`.
Con un archivo concreto, no con toda la suite: sin archivo, `sesion` intenta entrar con
esos valores y falla. Y si a media pasada caen a `/login` con `Request rate limit
reached` en el registro, es el límite de Supabase Auth por repetir tanto la misma
sesión, no un fallo de la app: espera y repite solo las que cayeron.

**Una prueba que sirve datos inventados con `page.route` tiene que bloquear el service
worker** (`test.use({ serviceWorkers: 'block' })`). En WebKit, con la PWA instalada, lo
que pide la app no pasa por `page.route` y llega a la base, que es la de producción. Pasó
el 2026-11-10 con un alta de prueba: no se guardó solo porque la categoría inventada no
existe. Por eso, además, los datos inventados usan categorías que no existen e ids que
no son uuid: si algo se escapa, la base lo rechaza. En el Mercado las categorías sí son las
de verdad, porque de ellas sale el nivel de un club; ahí no se escribe en la cartera.

**Lo que pliega un `Accordion` de Mochi sigue en la página**, con `hidden="until-found"`, y en
Safari `:visible` lo da por visible. Para contar solo lo abierto: `:not([hidden] *)`.

**Si muchas pruebas de navegador fallan a la vez en la pantalla de entrada**, no es la app: la
sesión guardada está caducada, cada prueba la renueva por su cuenta y Supabase acaba frenando
(`over_request_rate_limit`, en el registro del servidor). Con `--workers=1` no pasa.

**`test` y `expect` se importan de `./prueba`**, no de Playwright, en toda prueba con
sesión. Deja en pausa la ventana que invita a activar los avisos, que sale sola en Inicio,
Mi semana y Campograma y tapa la pantalla. Una prueba de esa ventana sí importa el de
Playwright.

**Para elegir en un desplegable, `elegir()` de `./desplegable`.** En táctil, el de Mochi es
un `<select>` del sistema: sus opciones están en la página pero no se ven ni se pulsan.

**En tandas largas, WebKit se atasca.** Con Campograma y Mercado enteros, una prueba por proceso acaba
en `page.goto: Test timeout`, cada vez una distinta, y solas pasan. No es la app: ocurre igual sin
cambios (medido el 2026-12-24). Pártela: `--fully-parallel --shard=1/4`, hasta `4/4`.
