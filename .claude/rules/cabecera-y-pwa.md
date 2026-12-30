---
paths:
  - "components/layout/**"
  - "components/ui/page-container.tsx"
  - "components/ui/page-header.tsx"
  - "app/layout.tsx"
  - "app/(dashboard)/layout.tsx"
  - "app/globals.css"
  - "app/manifest.ts"
  - "lib/pwa/**"
---

# Cabecera, tab bar y la app instalada en iOS

**La cabecera solo existe en el móvil** desde el 2026-12-04 (P2.5 de la auditoría
de cierre): en el ordenador (`md:hidden`) la campana y la foto viven en la barra
lateral, y el aviso de «ver como» flota arriba a la derecha, fuera de `MainArea`.
Todo lo de abajo sobre la cabecera habla, por tanto, del móvil.

Nada de esto se reproduce con el WebKit de escritorio de Playwright: solo en un
iPhone con iOS 26. Ante un fallo visual, mira la pantalla antes de teorizar.

**El primer fotograma lo decide el servidor, no un efecto.** El hueco que el
contenido deja a la barra lateral lo anima un muelle de Mochi en línea, y el cliente solo
sabe que es un móvil, o que la barra estaba plegada, después de arrancar. Hasta el
2026-12-08 eso pintaba la barra abierta y la plegaba (F2.9), y en el móvil el
contenido entraba deslizándose desde 248 px (F2.16). Por eso abierta o plegada se lee
de la cookie `phsp-sb` en el layout del panel, y `MainArea` lleva `max-md:!pl-0`. No
vuelvas a leer la cookie en un efecto ni a quitar el `!`.

**Hasta que la app pinta, manda iOS**, y pone un blanco: de 0,6 s a 1,6 s en el iPhone de Mario
(2026-12-23). El esqueleto del servidor no lo tapa, llega después. Lo tapa la imagen de arranque
(`lib/pwa/splash.ts`), y tiene tres trampas, vistas en el simulador con iOS 27:

- **iOS la guarda al añadir el icono y no vuelve a mirar.** Quien ya tenía la app no la ve hasta
  quitar el icono y ponerlo otra vez; y si se cambian los PNG, lo mismo.
- Tiene que medir justo lo que la pantalla. Un iPhone de tamaño nuevo se añade a
  `lib/pwa/splash-sizes.json` y se ejecuta `node scripts/generate-splash.mjs`.
- Guarda una, la del tema que hubiera al instalar, y para todos los puestos: por eso es una silueta
  neutra, sin rótulos ni nada de nadie.

En el simulador, antes de la imagen sale un negro de 1,5 s que no es de la app (negro puro; el del
manifiesto es `#121317`) y que en el iPhone de Mario no aparece.

**La cabecera móvil es `sticky` con margen inferior negativo, no `fixed`.**
`fixed` fue el primer intento y se portó mal en iPhone: la barra cuelga de una
caja animada (`MainArea`), y un ancestro animado puede establecer
*containing block*, con lo que `fixed` deja de referirse al viewport. El fondo
con alpha `0.99` que lleva es una red de seguridad ante Safari 26; está
comentado, no lo «arregles».

**El fundido de la tab bar y el `pb` del contenido van acoplados.** Los dos
valen `6.5rem`: la altura del degradado en `mobile-tab-bar.tsx` y el
`pb-[calc(env(safe-area-inset-bottom)+6.5rem)]` de `page-container.tsx`. Si el
contenido termina **dentro** de la franja del degradado, la última fila se lee
atenuada al llegar al final del scroll. Cambiar uno obliga a cambiar el otro;
está comentado en ambos archivos.

**Safari 26 ya no lee `theme-color`.** Tinta su barra muestreando el fondo de
los elementos fijos o pegajosos cercanos al borde, incluso si tienen
`opacity: 0`. El `themeColor` de `app/layout.tsx` no hace nada en iOS 26. Si
aparece un tinte raro, mirar ahí. **Y si el elemento pegado no tiene fondo**
(la cabecera, transparente arriba del todo), cae al fondo de `html`; sin él,
pinta una **banda blanca** sobre la cabecera, más clara que la página, que
Mario vio el 2026-09-17 tocando el título, la campana y el avatar. Desde ese
día `html` lleva el mismo fondo que `body` (`app/globals.css`): la banda
sigue ahí, pero del color de la página.

**Y en la app instalada, iOS 26 además pinta un velo de cristal** desde la
barra de estado hacia abajo (~24 px, se desvanece) **cuando la cabecera
—el elemento pegado al borde superior— es transparente**; con cualquier
fondo, aunque sea al 2 %, usa borde duro y no hay velo. Por eso la cabecera
lleva `bg-background/[0.02]` arriba del todo (`header.tsx`): invisible, el
título se ve a través, y iOS contento. Lo que NO funcionó, para no
repetirlo: reservar 24 px de hueco (funciona pero cuesta espacio), un scroll
de 1 px al arrancar (no era la causa) y un elemento sticky de 1 px con fondo
antes de la cabecera (iOS mira a la cabecera, no a un hilo). Cómo se midió:
muestrear una captura del iPhone columna a columna (script de Node que
decodifica el PNG) y ver el color del avatar aclararse hacia arriba.
