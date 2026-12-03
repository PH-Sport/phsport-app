# Auditoría de cierre de Mochi

> **Fecha:** 2026-12-02. **Es una foto de ese día:** no se actualiza. Si algo de
> lo que dice deja de ser cierto, se anota en el documento vivo que toque
> ([`estado-y-traspaso.md`](estado-y-traspaso.md) o
> [`mochi-reorganizacion-plan.md`](mochi-reorganizacion-plan.md)), no aquí. Lo
> único que se añade aquí son las capas pendientes, cada una en su apartado.
>
> **Para qué:** terminar de pasar la app a Mochi y renovar la estructura, que es
> de hace un año. Las cinco fases del 2026-12-01 (commit `da22a45`) cambiaron el
> aspecto de toda la app desde las variables de `app/globals.css`, pero por
> dentro casi todo sigue siendo lo de antes con la pintura nueva. Esta auditoría
> dice qué queda y en qué orden hacerlo.
>
> **Alcance de la capa 0:** el código de `app/`, `components/` y `lib/` en la
> rama `preview`, commit `da22a45`, con Mochi 0.4.0 instalado. Solo lectura: sin
> servidores, sin base de datos y sin capturas.
>
> **Cómo se miró:** buscando en el código, no mirando a ojo. Cada cifra lleva la
> búsqueda que la sostiene y se puede repetir desde la raíz del repositorio. Lo
> que una búsqueda de texto no resuelve (radios dentro de algo que se pulsa) va
> con un script corto en el [anexo](#anexo-el-script-de-los-radios-en-lo-que-se-pulsa).
>
> **Lo que no cubre:** cómo se ve y cómo se usa cada pantalla (son las capas 1
> a 4) ni lo que ya está en la auditoría de experiencia de uso del día 1
> ([`auditoria-ux-mochi-2026-12-01.md`](auditoria-ux-mochi-2026-12-01.md)), que
> no se repite. Una búsqueda cuenta lo escrito: no sabe si una clase se pinta de
> verdad o está en una rama del código que nunca se ve.

---

## Índice de capas

| Capa | Qué mira | Estado |
|---|---|---|
| **0 · Inventario** | Piezas antiguas, sistemas duplicados, restos visuales, código sin uso y archivos grandes, en toda la app | **Hecha** el 2026-12-02 (este documento) |
| **1 · Lo más usado** | Diseños (lista, calendario y filtros), ficha de un diseño, Crear diseños, Mi semana e Inicio (mánager y diseñador) | **Hecha** el 2026-12-02 ([apartado](#capa-1--lo-más-usado)): 12 fallos reproducidos (F1.1 a F1.12) y 10 preguntas para Mario |
| **2 · Revisión, Semana y armazón** | Revisión, Semana y página de un diseñador; armazón: cabecera, barra lateral, barra de abajo, perfil, campana, menús y avisos emergentes | **Hecha** el 2026-12-02 ([apartado](#capa-2--revisión-semana-y-armazón)): 15 fallos reproducidos y 12 preguntas para Mario |
| **3 · Ajustes, Ayuda y acceso** | Ajustes (General y Miembros), Ayuda, login, cambiar contraseña, invitación y sin conexión | **Hecha** el 2026-12-02 ([apartado](#capa-3--ajustes-ayuda-y-acceso)): 14 fallos reproducidos y 10 preguntas para Mario |
| **4 · Campograma** | Campograma: campo, lista, barra de arriba y panel lateral | **Hecha** el 2026-12-02 ([apartado](#capa-4--campograma)): 13 fallos reproducidos y 8 preguntas para Mario |
| **Final · Resumen** | Junta lo encontrado y ordena en fases lo que hay que corregir y mejorar | **Hecha** el 2026-12-02: [`auditoria-mochi-cierre-resumen.md`](auditoria-mochi-cierre-resumen.md) |

Cada capa de la 1 a la 4 parte de las tablas de abajo y escribe un apartado por
pantalla con la [plantilla del final](#plantilla-para-las-capas-1-a-4). Así una
capa se puede posponer sin dejar a medias las demás.

---

## Capa 0 · Inventario

### Las cifras, de un vistazo

- **45 piezas antiguas** en `components/ui/`, 3.115 líneas
  (`ls components/ui | wc -l`; `wc -l components/ui/*`).
- **206 imports** de esas piezas desde 74 archivos; 182 de ellos desde fuera de
  `components/ui/`, en 59 archivos (búsqueda de la tabla 1).
- **Mochi lo importan 9 archivos**
  (`grep -rlE "from ['\"]mochi-ui['\"]" app components`), más
  `review-card.tsx`, que solo toma sus muelles de `mochi-ui/tokens`.
- De las 45 piezas: **14** se cambian por una de Mochi que cubre el uso,
  **7** tienen pieza en Mochi que no lo cubre entero, **21** no tienen
  equivalente en Mochi y **3** no las usa nadie (tabla 1).
- **15 cosas se hacen de dos o más maneras** (tabla 2). Las más visibles: los
  botones (tres sistemas; Mi semana importa los dos de pieza a la vez) y la
  pregunta de «Volver a pendiente», que sale en una ventana de Mochi desde la
  ficha y en una antigua desde Mi semana.
- **Restos visuales** (tabla 3): 31 `font-mono`, 12 `tabular-nums`, 28 tintes
  del acento, 4 clases `glass-*`, 49 radios fuera de la escala de Mochi, 90
  `rounded-lg/md/sm` (34 en algo que se pulsa, que en Mochi va en píldora) y 18
  sombras de Tailwind.
- **Código sin uso** (tabla 4): 5 archivos enteros (277 líneas), 7 exportaciones
  sueltas, 5 que solo usan las pruebas, 21 subpiezas de shadcn que vinieron con
  sus archivos y una clase CSS.
- **13 archivos pasan de 300 líneas** (tabla 5); los tres mayores, el panel del
  campograma (654), `globals.css` (564) y la ficha (554).

Las páginas van por su ruta (`/disenos` es `app/(dashboard)/disenos/page.tsx`,
`/invite/[token]` es `app/(auth)/invite/[token]/page.tsx`); los componentes, por
su nombre de archivo, que es único en `components/`.

---

### Tabla 1 · Piezas antiguas y por qué pieza de Mochi se cambian

**Búsqueda.** Una línea por import (206) y el recuento por pieza:

```bash
grep -rnoE "from ['\"]@/components/ui/[a-z-]+['\"]" app components lib
grep -rhoE "from ['\"]@/components/ui/[a-z-]+['\"]" app components lib | sort | uniq -c | sort -rn
```

La API de Mochi se comprobó en `node_modules/mochi-ui/dist/components/*.d.ts`
(0.4.0). **shadcn** quiere decir copiada de shadcn/ui, casi siempre sobre Radix;
**propia**, hecha en la app.

#### 1a · Se cambian por una pieza de Mochi que cubre el uso (14)

| Pieza | Qué es | Importada en (pantalla) | Nº | Mochi | Comprobación de la API |
|---|---|---|---|---|---|
| `dialog` | shadcn sobre Radix, con framer-motion y hoja arrastrable en el móvil | `avatar-upload-dialog` (Ajustes · foto), `detail-panel` (Campograma · panel), `create-design-dialog` (Crear diseños), `create-invitation-dialog` (Miembros · invitar), `notifications-dropdown` (campana, móvil), `user-menu` (perfil, móvil), `confirm-dialog` | 7 | `Dialog` | Centrada o en hoja según la pantalla, hueco de `actions`, `role="alertdialog"`, apila una sobre otra. Sin botones en la cabecera (ya sorteado en la ficha). **Crear diseños se queda en Radix** por decisión (plan, «Queda fuera»): su fecha y su autocompletar no los tiene Mochi. Campana y perfil van a `Popover` (fila de `dropdown-menu`) |
| `confirm-dialog` | Propia sobre `dialog`, con icono o imagen por variante | `/disenos`, `/mi-semana` (Mi semana), `members-panel` (Miembros), `create-design-dialog` (Crear diseños), `notifications-dropdown` (campana), `user-menu` (perfil) | 6 | `Dialog` con `role="alertdialog"` y dos `Button` | Es lo que ya hace la ficha (`design-detail-sheet.tsx`, la pregunta de volver a pendiente). Mochi no tiene hueco para el icono o la imagen de cabecera: el título admite cualquier contenido, si hace falta |
| `dropdown-menu` | shadcn sobre Radix | `notifications-dropdown` (campana), `user-menu` (perfil; además importa Radix directamente) | 2 | `Popover` (y `Menu` donde solo haya acciones) | Los dos desplegables llevan contenido propio (avisos; nombre y foto arriba), que `Menu` no admite y `Popover` sí. `Popover` es hoja en el móvil, así que sobra la ventana aparte que hoy abren en el móvil |
| `sheet` | shadcn sobre Radix (panel desde el borde) | `detail-panel` (Campograma · panel, móvil) | 1 | `Drawer` (o `Dialog` en hoja) | `Drawer` sale por la derecha o la izquierda, con título y acciones. Qué usar es la decisión 5 del plan (panel desde el borde) |
| `tooltip` | shadcn sobre Radix; exporta `Hint` | `app/layout.tsx` (proveedor), `/mi-semana`, `app-sidebar` (barra lateral), `notifications-dropdown`, `view-as-pill` (cabecera), `empty-state`, `urgency-dot`, `week-nav` | 8 | `Tooltip` | `content`, `side`, `delay`, `disabled`. Sin proveedor global: el de `app/layout.tsx` sobra |
| `switch` | shadcn sobre Radix | `notifications-tab` (Ajustes · avisos), `push-device-toggle` (Ajustes · este dispositivo) | 2 | `Switch` | `checked`, `onCheckedChange`, `size`. No trae etiqueta: la fila necesita un `<label>` o `aria-label` |
| `tabs` | shadcn sobre Radix, con indicador deslizante (framer-motion) | `/disenos` (Lista o Calendario), `toolbar` (Campograma · categorías, solo escritorio) | 2 | `SegmentedControl` | Los dos usos son un conmutador sin panel; los `Tabs` de Mochi piden un panel por pestaña, así que va `SegmentedControl`. En el campograma, comprobar que caben todas las categorías |
| `skeleton` | shadcn (bloque que late) | `/disenos`, `loader`, y los nueve esqueletos de carga (`campograma-`, `dashboard-`, `design-detail-`, `designer-detail-`, `designs-`, `help-`, `my-week-`, `settings-`, `team-skeleton`) | 11 | `Skeleton` | Línea, círculo, bloque y varias líneas, con ancho y alto. Revisión ya lo usa |
| `loader` | Propia sobre `skeleton` | `notifications-dropdown` (campana) | 1 | `Skeleton` o `Spinner` | Sustitución directa |
| `collapse` | Propia, framer-motion (plegar animando la altura) | `/mi-semana`, `members-panel`, `coaches` (Campograma), `admin-dashboard` y `designer-dashboard` (Inicio), `design-card-item` (Crear diseños), `design-row` (filas de las listas), `designs-filters` (Diseños), `tip` | 9 | `Presence` con `collapse` (o `AutoHeight`) | Mostrar y ocultar con la altura animada y movimiento reducido incluido. Ojo a la trampa de la sombra recortada (`.claude/rules/componentes-ui.md`): comprobar si Mochi también recorta |
| `textarea` | shadcn | `detail-panel` (Campograma · notas), `design-card-item` (Crear diseños · detalles) | 2 | `TextArea` | Etiqueta, ayuda, error y alto que crece. Revisión ya lo usa |
| `label` | shadcn sobre Radix | `/invite/[token]`, `/login`, `/reset-password`, `account-tab`, `appearance-tab`, `debug-section` (Ajustes), `detail-panel`, `player-form` (Campograma), `design-card-item` (Crear diseños), `create-invitation-dialog` (Miembros) | 10 | Ninguna: desaparece | Los campos de Mochi (`TextField`, `TextArea`, `Select`, `Checkbox`) llevan su propia etiqueta. Solo `Switch` necesita una aparte |
| `badge` | shadcn (cva) | `/invite/[token]` (`outline`), `urgency-badge` (sin uso, tabla 4) | 2 | `Badge` | Mochi: surface, solid, accent, danger. No tiene ámbar (`warning`), pero solo lo usa `urgency-badge`, que no usa nadie |
| `avatar` | shadcn sobre Radix | Solo `user-avatar` (dentro de `components/ui`) | 1 | `Avatar` | Ver `user-avatar` en 1b |

#### 1b · Mochi tiene la pieza, pero no cubre todo el uso (7)

| Pieza | Qué es | Importada en (pantalla) | Nº | Mochi | Qué falta |
|---|---|---|---|---|---|
| `button` | shadcn (cva + Radix Slot); rectangular: `rounded-lg`, y `rounded-md` en `sm` y `lg` | `/invite/[token]`, `/campograma` (layout), `/equipo/[id]` (página de un diseñador), `/equipo` (Semana), `/inicio`, `/mi-semana` (como `AppButton`), `/offline` (`buttonVariants` sobre un `<a>`), `avatar-upload-dialog`, `auth-submit-button` (login, invitación, contraseña), `detail-panel`, `player-form`, `design-card-item`, `designs-filters`, `create-design-button` (Diseños e Inicio), `create-design-dialog`, `help-content` (Ayuda), `create-invitation-dialog`, `notifications-dropdown`, `install-prompt` (aviso de instalar), y dentro de `components/ui`: `calendar`, `confirm-dialog`, `date-picker`, `date-time-picker`, `empty-state`, `error-state` | 25 | `Button`, `LinkButton` | Mochi tiene solid, surface, accent y danger; sm, md y lg; icono, solo icono, cargando y hecho. **No tiene el botón transparente (`ghost`) ni el de texto (`link`)**: habrá que decidir a cuál va cada uno. El botón que es enlace (`asChild`) pasa a `LinkButton` con `as` |
| `input` | shadcn | `/invite/[token]`, `/login`, `account-tab` (Ajustes), `password-input` (login, invitación, contraseña), `player-form`, `toolbar` (Campograma · buscador), `design-card-item`, `suggestion-input` (Crear diseños), `designs-filters` (Diseños · buscador), `help-content` (Ayuda · buscador), `create-invitation-dialog` | 11 | `TextField` | Cubre etiqueta, ayuda, error, icono y el ojo de la contraseña (`showPasswordLabel`, que sustituye a `password-input`). **No cubre el autocompletar** (`suggestion-input`). En los buscadores, la etiqueta de Mochi siempre se ve dentro del campo: cambia el aspecto, no falta función |
| `select` | shadcn sobre Radix | `debug-section` (Ajustes · Debug), `members-panel` (Miembros · rol), `player-form` (Campograma), `design-card-item` (Crear diseños · diseñador y tipo), `designs-filters` (Diseños · diseñador), `create-invitation-dialog` (Miembros · rol), `date-time-picker` (la hora) | 7 | `Select` | Lista plana de `{value, label, disabled}`, etiqueta obligatoria (visible en `md`, solo para lector de pantalla en `sm`) y selector del teléfono en el móvil. **No tiene grupos ni separador**: el filtro de Diseños los usa para «Exmiembros» |
| `popover` | shadcn sobre Radix | `suggestion-input` (Crear diseños · autocompletar), `help-hint`, `date-picker`, `date-time-picker` | 4 | `Popover` | Cubre `help-hint`. **No cubre el autocompletar**: `suggestion-input` ancla el panel al campo (`PopoverAnchor`) y el de Mochi se abre desde un disparador. Tampoco las fechas (Mochi no tiene calendario) |
| `sonner` | Avisos emergentes de la librería sonner | `app/layout.tsx` | 1 | `Toaster` y `toast` | Ver «Avisos emergentes» en la tabla 2: Mochi no distingue error de éxito, no tiene descripción ni id propio y guarda un solo aviso: el nuevo sustituye al anterior |
| `user-avatar` | Propia sobre `avatar` | `/equipo/[id]`, `/equipo`, `account-tab` (Ajustes · foto), `members-panel` (Miembros), `admin-dashboard`, `designer-dashboard` (Inicio), `user-menu` (perfil) | 7 | `Avatar` | Mochi tiene tres tamaños: 32, 40 y 56 px. La app usa seis: 24, 32, 36, 40, 48 y 96 px; solo 3 de sus 10 avatares caen en un tamaño de Mochi (`grep -rnA4 "<UserAvatar" app components \| grep -oE "\bh-[0-9]+\b" \| sort \| uniq -c`) |
| `animations` | Propia: muelles y tiempos de framer-motion (`SPRINGS`, `TWEENS`, `STAGGER`, `TRANSITIONS`) | `/ajustes`, `/equipo`, `/mi-semana`, `members-panel`, `password-input`, `coaches`, `admin-dashboard`, `cards-panel`, `design-card-item`, `design-row`, `help-content`, `app-layout`, `app-sidebar`, `mobile-tab-bar` (barra de abajo), `user-menu`, `install-prompt`, `collapse` | 17 | `springs` (`mochi-ui/tokens`) y su motor (`useSprings`, `Presence`, `PresenceGroup`) | Los muelles, sí. **La entrada en cascada (`STAGGER`) y la transición de página no** tienen pieza en Mochi. Ver «Animación» en la tabla 2 |

#### 1c · Mochi no tiene equivalente (21)

Se quedan. Donde llevan dentro una pieza antigua, esa sí se cambia (columna
«Por dentro»).

| Pieza | Qué es | Importada en (pantalla) | Nº | Por dentro |
|---|---|---|---|---|
| `surface` | Propia: la tarjeta de la app, ya con el radio (32 px), el filo y la sombra de Mochi | `/equipo/[id]`, `/mi-semana`, `/revision`, `coaches`, `player-list` (Campograma · lista), `admin-dashboard`, `designer-dashboard`, `designs-filters`, `designs-list` (Diseños), `help-content`, `section` y seis esqueletos | 17 | Nada: es la tarjeta de referencia |
| `card` | shadcn adaptada: tarjeta `rounded-lg` con filo y sombra opcional | `/equipo/[id]`, `/equipo`, `/inicio`, `/mi-semana`, `designer-detail-skeleton`, `empty-state`, `error-state`, `kpi-card` | 8 | **Duplica `surface`** (tabla 2): se cambia por ella |
| `section` | Propia: bloque de Ajustes con título sobre `surface` | `/ajustes`, `debug-section` | 2 | — |
| `eyebrow` | Propia: rótulo pequeño sobre una lista | `/equipo/[id]`, `designs-list` | 2 | — |
| `row` | Propia: `RowSeparator`, la línea entre filas | `player-list`, `admin-dashboard`, `help-content`, `user-menu` | 4 | — |
| `dashboard-page` | Propia: contenedor, cabecera y transición de cada página | Las nueve páginas del panel (`/ajustes`, `/ayuda`, `/campograma`, `/disenos`, `/equipo/[id]`, `/equipo`, `/inicio`, `/mi-semana`, `/revision`) | 9 | La transición usa framer-motion |
| `page-container` | Propia: márgenes y el hueco inferior acoplado a la barra de abajo (`.claude/rules/cabecera-y-pwa.md`) | Seis esqueletos, y `dashboard-page` por ruta relativa | 6 | — |
| `page-header` | Propia: título de la página | **Solo `dashboard-page`**, por ruta relativa | 0 | — |
| `page-transition` | Propia, framer-motion | `/ajustes`, y `dashboard-page` por ruta relativa | 1 | framer-motion |
| `empty-state` | Propia: «no hay nada» con acción | `/campograma`, `/disenos` | 2 | `card`, `button` y `Hint` → `surface`, `Button` y `Tooltip` |
| `error-state` | Propia: «algo falló» con reintentar | `/campograma` | 1 | `card` y `button` → `surface` y `Button` |
| `week-nav` | Propia: ◀ semana ▶ | `/equipo/[id]`, `/equipo`, `designs-filters` | 3 | `Hint` → `Tooltip`; sus botones, `Button` solo icono |
| `tip` | Propia: consejo plegable del catálogo de ayuda (`lib/help/`) | `/disenos`, `/mi-semana` | 2 | `collapse` → `Presence` |
| `help-hint` | Propia: el «?» que abre un consejo | `/equipo`, `design-card-item` | 2 | `popover` → `Popover` |
| `urgency-dot` | Propia: punto de color por urgencia de la entrega | `admin-dashboard`, `designer-dashboard`, `design-detail-sheet` (ficha), `design-row` | 4 | `Hint` → `Tooltip` |
| `pulse-dot` | Propia: punto que late | `/inicio` | 1 | — (ya se queda quieto con «reducir movimiento», `motion-reduce:hidden`; era el fallo 1.9 del día 1) |
| `scroll-area` | Propia: un `div` con desplazamiento | `notifications-dropdown` | 1 | Sobra si la campana pasa a `Popover` |
| `logout-overlay` | Propia: velo al cerrar sesión, con `glass-panel` | `lib/auth/auth-context.tsx` | 1 | Su indicador podría ser el `Spinner` de Mochi |
| `table` | shadcn | `player-list` (Campograma · lista) | 1 | Mochi no tiene tabla (plan, «Lo que Mochi no tiene») |
| `calendar` | shadcn sobre react-day-picker | **Solo dentro de `components/ui`**: `date-picker` y `date-time-picker` | 2 | Mochi no tiene calendario |
| `date-time-picker` | Propia: calendario + desplegable de hora | `design-card-item` (Crear diseños · entrega) | 1 | `select` de la hora → `Select`; el calendario se queda |

Fuera de `components/ui/` hay otra pieza de terceros sin equivalente: el
calendario de Diseños (`design-calendar.tsx`) usa FullCalendar, con sus estilos
dentro de `app/globals.css` (`.fc …`).

**Piezas que solo se usan entre ellas:** `avatar` (solo `user-avatar`),
`calendar` (solo los dos selectores de fecha) y `page-header` (solo
`dashboard-page`). Las tres caen cuando cae la pieza que las usa.

#### 1d · Sin uso (3)

`date-picker`, `kpi-card` y `progress`: ningún archivo las importa. Están en la
tabla 4 con la búsqueda que lo prueba. Si hiciera falta una barra de progreso,
Mochi tiene `Progress`.

---

### Tabla 2 · Sistemas duplicados

Dónde conviven dos o más formas de hacer lo mismo. «Mochi» cuenta los archivos
que ya usan su pieza (`grep -rnE "<Pieza\b" app components`, quitando
`components/ui/`).

| Qué | Formas que conviven | Dónde | Búsqueda |
|---|---|---|---|
| **Botones** | 1) `button` antiguo, rectangular, 25 archivos. 2) `Button` y `LinkButton` de Mochi, en píldora, 5 archivos (`/mi-semana`, `/revision`, `design-detail-sheet`, `changes-dialog`, `design-review-section`). 3) `<button>` escrito a mano, 26 archivos fuera de `components/ui`, los que más: `members-panel` (8), `toolbar` (5), `notifications-dropdown` (4) y `player-list` (3). Y un enlace con aspecto de botón antiguo en `/offline` | **`/mi-semana` importa los dos de pieza** (`Button as AppButton` y el de Mochi) | `grep -rcE "<button\b" app components --include='*.tsx' \| grep -v ":0$" \| grep -v components/ui/` |
| **Ventanas** | 1) `dialog` antiguo, 6 archivos. 2) `sheet` antiguo (panel desde el borde), 1. 3) **Ventana hecha a mano** con framer-motion, velo `glass-scrim` y `fixed inset-0` en `members-panel.tsx` (la de cada persona, líneas 252-439). 4) `Dialog` de Mochi, 3 archivos (`design-detail-sheet`, `changes-dialog`, `review-zoom-dialog`) | `detail-panel` usa la antigua y el panel a la vez | `grep -rnE "fixed inset-0\|glass-scrim" app components --include='*.tsx'` |
| **Confirmaciones** | 1) `confirm-dialog` antiguo, 6 archivos. 2) `Dialog` de Mochi con `role="alertdialog"`, escrito dentro de la ficha (`design-detail-sheet.tsx`, línea 524). Las dos se alimentan del mismo `useConfirm` (`lib/hooks/use-confirm.ts`) | **La misma pregunta, «¿Volver a pendiente?», sale en Mochi desde la ficha y en la antigua desde Mi semana** | `grep -rn "useConfirm()\|ConfirmDialog\|alertdialog" app components --include='*.tsx'` |
| **Desplegables de opciones** | 1) `select` antiguo, 6 archivos más el de la hora. 2) `Select` de Mochi, en la ficha (diseñador). 3) `<select>` nativo en el campograma móvil (`toolbar.tsx:124`, a propósito: abre la rueda del sistema, que es lo que hace el `Select` de Mochi en el móvil) | El diseñador se elige con Mochi en la ficha y con la antigua en Crear diseños y en el filtro de Diseños | `grep -rnE "<(Select\|select)\b" app components --include='*.tsx'` |
| **Menús** | 1) `dropdown-menu` antiguo (campana y perfil). 2) Radix directo en `user-menu.tsx` (`@radix-ui/react-dropdown-menu`). 3) `Menu` de Mochi, el «⋯» de la ficha | — | `grep -rn "radix-ui/react-dropdown-menu\|<DropdownMenu\b\|<Menu\b" app components --include='*.tsx'` |
| **Pestañas y conmutadores** | 1) `tabs` antiguo: Diseños (Lista o Calendario) y categorías del campograma en escritorio. 2) `SegmentedControl` de Mochi: Ajustes (tema y vista) y filtro de estado de Diseños. 3) **Conmutador hecho a mano** en Ajustes (General o Miembros, `/ajustes`, líneas 82-100). (`ToggleGroup` de Mochi, en los motivos de pedir cambios, es otra cosa: elegir varios) | **Diseños tiene uno antiguo y uno de Mochi en la misma pantalla**; Ajustes, uno a mano y dos de Mochi | `grep -rnE "<(Tabs\|SegmentedControl\|ToggleGroup)\b" app components --include='*.tsx'` |
| **Avisos emergentes** | 1) sonner: 18 archivos importan `toast` (41 `toast.error`, 27 `toast.success`). 2) `Toaster` de Mochi: 0 usos. Lo que Mochi no tiene: tono de error (su icono es éxito, ninguno o uno propio), descripción, `id` propio para no repetir un aviso (Diseños usa `id: 'disenos-revalidacion'`) y más de un aviso a la vez (guarda uno: el nuevo sustituye al anterior). «Deshacer» sí lo tiene (`action`) | — | `grep -rlE "from ['\"]sonner['\"]" app components lib`; `grep -rhoE "toast(\.[a-z]+)?\(" app components lib \| sort \| uniq -c` |
| **Explicaciones al pasar o tocar** | 1) `Hint` (Radix): 7 archivos. 2) `HelpHint` («?» con un consejo, sobre el `popover` antiguo): 2. 3) `Tip` (consejo plegable): 2. 4) `title` nativo del navegador: `detail-panel` y `pitch` (Campograma). 5) `Tooltip` de Mochi: 0 usos | — | `grep -rcE "<(Hint\|HelpHint\|Tip\|Tooltip)\b" app components --include='*.tsx' \| grep -v ":0$"` |
| **Interruptores** | `switch` antiguo, 2 archivos y 3 usos; `Switch` de Mochi, 0 | Ajustes · avisos | `grep -rnE "<Switch\b" app components --include='*.tsx'` |
| **Insignias** | 1) `badge` antiguo: invitación y `urgency-badge` (sin uso). 2) `Badge` de Mochi: ficha y votos de Revisión. 3) **Píldoras a mano** (`rounded-full`, `px-1.5` a `px-2.5`, letra de 10 a 12 px): 16 en 10 archivos, sobre todo `player-list` (3), `/mi-semana`, `weight-chip`, `user-menu` y `view-as-pill` (2 cada uno) | — | `grep -rnoE "rounded-full[^\"\`]*\bpx-(1\.5\|2\|2\.5)\b[^\"\`]*\btext-(xs\|\[1[01]px\])\|text-(xs\|\[1[01]px\])[^\"\`]*\brounded-full[^\"\`]*\bpx-(1\.5\|2\|2\.5)\b" app components --include='*.tsx' \| grep -v components/ui/ \| cut -d: -f1 \| sort \| uniq -c` |
| **Tarjetas** | 1) `Surface` (17 imports) y `Section` encima. 2) `Card` antigua, `rounded-lg` (8 imports; `<Card` en `/equipo/[id]`, `/equipo`, `/inicio`, `/mi-semana` y un esqueleto). 3) Fondos de tarjeta a mano (`bg-card`) en 18 archivos fuera de `components/ui` (algunos son barras o paneles, no tarjetas). Además, Inicio tiene su propia tarjeta de cifra (`KpiPlate`, en `admin-dashboard.tsx`) y en `components/ui` sigue `kpi-card`, sin uso | `/equipo/[id]` y `/mi-semana` usan `Card` y `Surface` a la vez | `grep -rcE "(^\|[^-a-zA-Z0-9_])bg-card([^-a-zA-Z0-9_]\|$)" app components --include='*.tsx' \| grep -v ":0$" \| grep -v components/ui/` |
| **Campos de texto** | 1) `input` y `textarea` antiguos (11 y 2). 2) **Campos a mano** en `members-panel` (nombre, apellidos y alias, líneas 293-316, `rounded-xl`). 3) `TextArea` de Mochi (pedir cambios). 4) `TextField` de Mochi: 0 usos. El zoom de la foto (`avatar-upload-dialog`) es un `<input type="range">` a mano; Mochi tiene `Slider` | — | `grep -rnE "<(input\|textarea\|select)\b" app components --include='*.tsx' \| grep -v components/ui/` |
| **Avatares** | `UserAvatar` (Radix), 7 archivos; `Avatar` de Mochi, en los votos de Revisión | — | Tabla 1, fila `user-avatar` |
| **Esqueletos de carga** | `skeleton` antiguo, 11 archivos; `Skeleton` de Mochi, en Revisión | — | Tabla 1, fila `skeleton` |
| **Animación** | 1) framer-motion: 27 archivos lo importan (21 fuera de `components/ui`). 2) Los muelles y el motor de Mochi: solo `review-card.tsx`. `Collapse` (propia) y `Presence` (Mochi) hacen lo mismo | — | `grep -rlE "from ['\"]framer-motion['\"]" app components lib \| wc -l` |

---

### Tabla 3 · Restos visuales de la etapa anterior

**Qué se cuenta y por qué es un resto:**

- **mono** (`font-mono`) y **tab.** (`tabular-nums`): letra de máquina y cifras
  de ancho fijo para fechas y números, del lenguaje anterior. Mochi usa su letra
  normal (la auditoría del día 1, 1.5, cuenta siete formatos de fecha).
- **tinte**: el acento con transparencia (`bg-primary/10`, `border-primary/30`,
  `text-primary/…`). La regla del dorado del plan reserva el acento para la
  acción principal.
- **glass**: las clases de cristal (`glass-panel`, `glass-scrim`); las ventanas
  de Mochi traen su propio velo.
- **xl+** (`rounded-xl`, `2xl`, `3xl`, también por lados) y **[ ]** (radio a
  medida, `rounded-[…]`): no están en la escala de Mochi (6, 10, 14, 22, 32 px y
  píldora). `rounded-xl` son 12 px y `2xl`, 16.
- **lg/md/sm** (`rounded-lg`, 10 px, coincide con un paso de Mochi; `md`, 8 px;
  `sm`, 6 px): no son un fallo en una caja, pero **en Mochi todo lo que se pulsa
  va en píldora**. La columna **pulsa** cuenta los que están en la etiqueta de
  algo que se pulsa (`<button>`, `<a>`, `Link`, `Button`, disparadores de menú y
  desplegable), con el script del anexo. No cuenta las clases guardadas en una
  variable (como el `chip` del campograma) ni las de dentro de `button.tsx`: ese
  `rounded-lg` lo heredan los 25 archivos que usan el botón antiguo.
- **sombra**: las de Tailwind (`shadow`, `shadow-sm` … `shadow-2xl`, y a medida
  `shadow-[…]`). Las de la app con nombre (`shadow-raised`, `shadow-overlay`,
  `shadow-bubble`) ya son las de Mochi y no cuentan. La búsqueda da 20; se
  restan las 2 de `lib/utils/index.ts`, que son la configuración de
  tailwind-merge y no pintan nada.

**Búsquedas** (desde la raíz; cada una da las apariciones por archivo):

```bash
g() { grep -rnoE --include='*.ts' --include='*.tsx' --exclude='*.test.ts' "$1" app components lib | cut -d: -f1 | sort | uniq -c; }
B='(^|[^a-zA-Z0-9_-])'
g "${B}font-mono"                                                     # 31 en 11 archivos
g "${B}tabular-nums"                                                  # 12 en 7
g "${B}(bg|border|ring|text|from|to|via|outline|fill|stroke|divide|shadow)-primary(-[a-z]+)?/([0-9]+|\[[^]]+\])"   # 28 en 19
g "${B}glass-[a-z]+"                                                  # 4 en 4
g "${B}rounded(-[trblse]{1,2})?-(xl|2xl|3xl)"                         # 42 en 23
g "${B}rounded(-[trblse]{1,2})?-\[[^]]+\]"                            # 7 en 5
g "${B}rounded(-[trblse]{1,2})?-(lg|md|sm)([^a-zA-Z0-9_-]|$)"         # 90 en 41
g "${B}shadow(-(sm|md|lg|xl|2xl|inner|\[[^]]+\]))?([^a-zA-Z0-9_-]|$)" # 20 en 14 (18 en 13 sin lib/utils/index.ts)
```

Se contaron también con un script propio que recorre los archivos (no
versionado) y dieron lo mismo. Aparte de las clases, `review-card.tsx` lleva una
sombra escrita a mano en el estilo (`boxShadow:`), la única así.

Un punto (·) es cero.

| Archivo | Pantalla | mono | tab. | tinte | glass | xl+ | [ ] | lg/md/sm | pulsa | sombra |
|---|---|---|---|---|---|---|---|---|---|---|
| `app/(auth)/layout.tsx` | Login, contraseña, invitación | · | · | 1 | · | · | · | · | · | · |
| `/login` | Login | · | · | 1 | · | · | · | 1 | · | · |
| `/ajustes` | Ajustes | · | · | · | · | 1 | · | 1 | 1 | · |
| `/disenos` | Diseños | · | · | · | · | · | · | 1 | · | · |
| `/equipo/[id]` | Página de un diseñador | 4 | · | 1 | · | · | · | · | · | · |
| `/equipo` | Semana | 2 | · | 1 | · | 1 | · | · | 1 | · |
| `/mi-semana` | Mi semana | 3 | · | · | · | 1 | · | · | 1 | · |
| `/revision` | Revisión | · | · | · | · | 1 | · | · | · | · |
| `account-tab` | Ajustes · cuenta | · | · | 1 | · | · | · | · | · | · |
| `avatar-upload-dialog` | Ajustes · foto | · | · | · | · | 1 | · | · | · | · |
| `members-panel` | Miembros | 2 | · | 1 | 1 | 10 | · | 3 | 8 | · |
| `notifications-tab` | Ajustes · avisos | · | · | · | · | · | · | 1 | · | · |
| `push-device-toggle` | Ajustes · avisos | · | · | 1 | · | · | · | 2 | · | · |
| `auth-error` | Login, contraseña | · | · | · | · | · | · | 1 | · | · |
| `coaches` | Campograma | · | 1 | · | · | · | · | · | · | · |
| `detail-panel` | Campograma · panel | · | 2 | · | · | · | · | 2 | 2 | · |
| `pitch` | Campograma · campo | · | 1 | · | · | · | · | · | · | 1 |
| `player-form` | Campograma · panel | · | · | · | · | · | · | 1 | · | · |
| `player-list` | Campograma · lista | · | 2 | · | · | · | · | 1 | 1 | · |
| `toolbar` | Campograma · barra | · | 4 | · | · | 1 | · | 3 | 2 | · |
| `admin-dashboard` | Inicio · mánager | 6 | · | 3 | · | 1 | · | 1 | 2 | · |
| `designer-dashboard` | Inicio · diseñador | 5 | · | 1 | · | 2 | · | · | 2 | · |
| `design-calendar` | Diseños · calendario | · | · | · | · | · | · | 1 | · | · |
| `card-summary-row` | Crear diseños | 2 | · | · | · | · | · | · | · | · |
| `cards-panel` | Crear diseños | · | · | 1 | · | 1 | · | · | 1 | · |
| `design-card-item` | Crear diseños | 2 | · | · | · | 1 | · | · | · | 2 |
| `suggestion-input` | Crear diseños | · | · | · | · | · | · | 1 | · | · |
| `weight-chip` | Crear diseños | 1 | · | · | · | · | · | · | · | · |
| `design-detail-sheet` | Ficha | · | · | · | · | · | 1 | · | · | · |
| `design-row` | Filas de las listas | · | 1 | · | · | 3 | · | · | 2 | · |
| `create-design-dialog` | Crear diseños | 3 | · | · | · | · | · | 1 | · | · |
| `help-content` | Ayuda | · | · | 1 | · | 1 | · | · | · | · |
| `design-review-section` | Ficha · revisión | · | · | · | · | · | 2 | · | 1 | · |
| `review-card` | Revisión | · | · | · | · | · | 1 | 2 | · | 1 |
| `review-zoom-dialog` | Revisión y ficha · zoom | · | · | · | · | · | 1 | · | · | · |
| `create-invitation-dialog` | Miembros · invitar | 1 | · | · | · | · | · | · | · | · |
| `app-layout` | Armazón | · | · | · | · | · | · | 1 | 1 | 1 |
| `dev-view-switch` | Barra lateral y perfil | · | · | 2 | · | · | · | 1 | 1 | · |
| `notifications-dropdown` | Campana | · | · | 3 | · | · | · | 4 | 4 | 1 |
| `user-menu` | Perfil | · | · | 4 | · | · | · | 2 | · | 1 |
| `install-prompt` | Aviso de instalar | · | · | 1 | · | 2 | · | 1 | 1 | · |
| `dashboard-skeleton` | Carga de Inicio | · | · | · | · | 1 | · | · | · | · |
| `design-detail-skeleton` | Carga de la ficha | · | · | · | · | · | 2 | · | · | · |
| `designer-detail-skeleton` | Carga del diseñador | · | · | · | · | 1 | · | 5 | · | · |
| `designs-skeleton` | Carga de Diseños | · | · | · | · | 1 | · | 4 | · | · |
| `help-skeleton` | Carga de Ayuda | · | · | · | · | · | · | 1 | · | · |
| `my-week-skeleton` | Carga de Mi semana | · | · | · | · | 2 | · | 1 | · | · |
| `settings-skeleton` | Carga de Ajustes | · | · | · | · | 1 | · | 8 | · | · |
| `team-skeleton` | Carga de Semana | · | · | · | · | 2 | · | 3 | · | · |
| `ui/button` | Todos los botones antiguos | · | · | 1 | · | · | · | 3 | · | 4 |
| `ui/calendar` | Crear diseños · fecha | · | · | · | · | · | · | 11 | 2 | · |
| `ui/card` | Tarjetas antiguas | · | · | · | · | · | · | 1 | · | · |
| `ui/dialog` | Ventanas antiguas | · | · | · | 1 | 2 | · | 1 | · | · |
| `ui/dropdown-menu` | Campana y perfil | · | · | · | · | · | · | 6 | · | 2 |
| `ui/input` | Campos antiguos | · | · | · | · | · | · | 1 | · | · |
| `ui/logout-overlay` | Cerrar sesión | · | · | · | 1 | · | · | · | · | · |
| `ui/popover` | Paneles antiguos | · | · | · | · | · | · | 1 | · | 1 |
| `ui/select` | Desplegables antiguos | · | · | · | · | · | · | 3 | · | 1 |
| `ui/sheet` | Campograma · panel | · | · | · | 1 | 4 | · | 1 | · | · |
| `ui/skeleton` | Cargas | · | · | · | · | · | · | 1 | · | · |
| `ui/sonner` | Avisos emergentes | · | · | · | · | 1 | · | · | · | 1 |
| `ui/switch` | Interruptores | · | · | · | · | · | · | · | · | 1 |
| `ui/tabs` | Pestañas antiguas | · | · | · | · | · | · | 4 | · | · |
| `ui/textarea` | Campos antiguos | · | · | · | · | · | · | 1 | · | · |
| `ui/tip` | Consejos | · | · | 2 | · | · | · | 1 | 1 | · |
| `ui/tooltip` | Explicaciones | · | · | · | · | · | · | 1 | · | 1 |
| `ui/user-avatar` | Avatares | · | · | 1 | · | · | · | · | · | · |
| `ui/week-nav` | ◀ semana ▶ | · | 1 | · | · | · | · | · | · | · |
| `lib/utils/access.ts` | Color por vista (mánager, diseñador, agente) | · | · | 1 | · | · | · | · | · | · |
| **Total** | | **31** | **12** | **28** | **4** | **42** | **7** | **90** | **34** | **18** |

Fuera de estas búsquedas, en `app/globals.css`: la barra de desplazamiento se
pinta con el acento (`hsl(var(--primary) / 0.4)`) y la clase `glass-sidebar` no
la usa nadie (tabla 4).

---

### Tabla 4 · Código que nadie usa

No se ha borrado nada. **Prueba:** cada nombre se busca como palabra entera en
todo el código y solo aparece en su propio archivo (o, donde se dice, también en
sus pruebas):

```bash
for n in UrgencyBadge DatePicker KpiCard Progress useDashboardKPIs getStaticGreeting \
  formatDate formatDateTime formatDateTimeLocal DEFAULT_THEME_MODE DESIGN_STATUS_ORDER STATUS_FLOW \
  reviewStatusLabel tallyVotes SURFACE_RADIUS_PX SURFACE_PADDING_PX concentricRadius glass-sidebar; do
  echo "$n: $(grep -rlw -- "$n" app components lib e2e middleware.ts | tr '\n' ' ')"; done
```

Y para los archivos enteros, que nadie los importa:

```bash
grep -rlE "(ui/date-picker|ui/kpi-card|ui/progress|designs/urgency-badge|hooks/use-dashboard-kpis)['\"]" app components lib e2e   # sin resultados
```

**Archivos enteros sin importador (5, 277 líneas)** (`wc -l`)

| Archivo | Líneas | Qué es |
|---|---|---|
| `components/ui/date-picker.tsx` | 84 | Selector de fecha sin hora; Crear diseños usa `date-time-picker` |
| `components/ui/kpi-card.tsx` | 71 | Tarjeta de cifra; Inicio usa su `KpiPlate` |
| `lib/hooks/use-dashboard-kpis.ts` | 58 | Cifras de Inicio. Ya salía como huérfano en `inventario-estado-actual.md` |
| `components/features/designs/urgency-badge.tsx` | 35 | Insignia «Atrasado / vence pronto»; hoy la urgencia se marca con `urgency-dot` |
| `components/ui/progress.tsx` | 29 | Barra de progreso (Mochi tiene `Progress`) |

**Exportaciones sueltas sin uso (7)**

| Dónde | Qué |
|---|---|
| `lib/utils/index.ts` | `formatDate`, `formatDateTime`, `formatDateTimeLocal` |
| `lib/types/design.ts` | `DESIGN_STATUS_ORDER`, `STATUS_FLOW` |
| `lib/utils/greeting.ts` | `getStaticGreeting` |
| `lib/theme/theme-modes.ts` | `DEFAULT_THEME_MODE` |

**Solo las usan las pruebas (5).** Lógica que se prueba pero que la app no
llama: `reviewStatusLabel` y `tallyVotes` (`lib/utils/review.ts`), y
`SURFACE_RADIUS_PX`, `SURFACE_PADDING_PX` y `concentricRadius`
(`lib/ui/surface-variants.ts`; la tarjeta escribe su radio como clase, no lo
calcula).

**Subpiezas de shadcn que vinieron con su archivo (21).** No las importa nadie;
caen solas cuando caiga la pieza:
`card` (`CardHeader`, `CardFooter`, `CardTitle`, `CardDescription`), `dialog`
(`DialogClose`), `tabs` (`TabsContent`), `sheet` (`SheetTrigger`, `SheetClose`,
`SheetHeader`, `SheetFooter`, `SheetTitle`, `SheetDescription`) y
`dropdown-menu` (`DropdownMenuCheckboxItem`, `DropdownMenuRadioItem`,
`DropdownMenuShortcut`, `DropdownMenuGroup`, `DropdownMenuPortal`,
`DropdownMenuSub`, `DropdownMenuSubContent`, `DropdownMenuSubTrigger`,
`DropdownMenuRadioGroup`).

**CSS:** `.glass-sidebar` en `app/globals.css` (ninguna clase la usa).

Hay además exportaciones que solo se usan dentro de su archivo (exportadas de
más, no muertas), como `isItemActive` (`app-sidebar.tsx`) o `getInitials`
(`user-avatar.tsx`). No estorban y no se listan.

---

### Tabla 5 · Archivos de más de 300 líneas

**Búsqueda:**

```bash
find app components lib -type f \( -name '*.ts' -o -name '*.tsx' -o -name '*.css' \) -exec wc -l {} + | awk '$1>300 && $2!="total"' | sort -rn
```

| Archivo | Líneas | Qué mezcla |
|---|---|---|
| `components/features/campograma/detail-panel.tsx` | 654 | El panel lateral entero: cabecera, lista de jugadores, ficha del jugador, historial, tarjeta del entrenador y formulario de baja, con sus llamadas a la base y la elección de hoja o ventana según el móvil. Usa a la vez la ventana y el panel antiguos |
| `app/globals.css` | 564 | Colores y tema, barras de desplazamiento, cristal (una clase sin uso), los estilos de FullCalendar y los parches para que Mochi se vea sobre blanco. La base de Mochi y restos de antes en el mismo archivo |
| `components/features/designs/design-detail-sheet.tsx` | 554 | La ficha: estado y entrega, imagen, diseñador, revisión, «⋯», acción principal, avisos con «Deshacer», la pregunta de volver a pendiente y el paso a Editar. Ya es de Mochi; mezcla la pantalla con la lógica de cada acción |
| `components/features/account/members-panel.tsx` | 470 | La lista de miembros, la ventana de cada persona hecha a mano (velo, animación y tres campos a mano), cambiar el rol y eliminar a la persona (cada uno con su pregunta) y la invitación, con las llamadas a la API dentro |
| `lib/utils/campograma.ts` | 448 | Lógica pura del campograma: posiciones y campo, búsqueda y señales, orden, formulario del jugador, duplicados, historial y mensajes de error. Probada; se podría partir por tema, no urge |
| `lib/utils/access.test.ts` | 444 | Pruebas de permisos. Largo porque cubre muchos casos: no es un problema |
| `lib/utils/campograma.test.ts` | 405 | Pruebas del campograma. Igual |
| `components/features/dashboard/admin-dashboard.tsx` | 387 | Inicio del mánager: cifras, avisos, carga por persona y próximas entregas, con los cálculos dentro del componente y su propia tarjeta de cifra (`KpiPlate`) |
| `components/layout/app-sidebar.tsx` | 383 | El estado de la barra (contexto y cookie), la lista de secciones, la marca, cada fila y el botón de plegar |
| `components/features/designs/dialogs/create-design-dialog.tsx` | 348 | La ventana de Crear diseños (antigua, a propósito) con el borrador, el envío y dos preguntas de confirmación |
| `lib/utils/access.ts` | 346 | Permisos. Un solo sitio a propósito (`.claude/rules/permisos.md`): no partir sin leer esa regla |
| `components/layout/user-menu.tsx` | 318 | El menú de perfil dos veces (desplegable en escritorio, ventana en el móvil), con el cambio de vista, cerrar sesión con pregunta y Radix usado directamente además del envoltorio |
| `app/(dashboard)/mi-semana/page.tsx` | 318 | La página entera: datos, entregar con «Deshacer», volver a pendiente con pregunta, plegado y dos sistemas de botón |

---

## Capa 1 · Lo más usado

> **Hecha el 2026-12-02**, sobre el commit `da22a45` de `preview`. Seis
> pantallas: Diseños (lista y filtros), su calendario, la ficha de un diseño,
> Crear y editar, Mi semana e Inicio (mánager y diseñador).
>
> **Cómo se miró.** Leyendo el código entero de las seis y cargando la app de
> verdad: copia de producción en local (`npm run build`, que pasó tipos y lint,
> y `next start` en el puerto 3100), con la sesión guardada de las pruebas de
> navegador, en 390×844 y 1440×900, en claro y en oscuro, con el motor de
> Chrome. **Sin escribir en la base:** toda petición que no fuera una lectura se
> cortaba antes de salir del navegador, y no llegó a intentarse ninguna.
> - Mi semana y el Inicio del diseñador se vieron con «Ver la app como una
>   persona» (Ajustes → Debug). Antes se confirmó en el código que solo cambia
>   la pantalla: `lib/auth/view-as-context.tsx` guarda la elección en el
>   navegador y disfraza la sesión en el cliente; no llama a la base. «Probar
>   como rol» no se tocó.
> - Tres fallos de Inicio (F1.4, F1.5 y F1.6) se reprodujeron con **datos inventados**
>   servidos al navegador (`page.route`, con el service worker bloqueado e ids
>   que no son uuid, como pide `.claude/rules/pruebas-navegador.md`). La base no
>   los vio.
> - Las capturas (unas 90) no están en el repositorio.
>
> **Lo que no se pudo comprobar:** un iPhone de verdad y el motor de Safari;
> entregar, subir, reasignar, crear, editar y eliminar de verdad (escriben y
> avisan al equipo); y la ficha «en revisión» y con «cambios pedidos»: no hay
> ningún diseño así en la base. La ficha con imagen, versión y votos sí se vio,
> en un diseño de prueba ya aprobado.
>
> **No repite** la auditoría de experiencia de uso del día 1
> ([`auditoria-ux-mochi-2026-12-01.md`](auditoria-ux-mochi-2026-12-01.md)):
> cada ficha enlaza su apartado y dice qué quedó hecho con las cinco fases y qué
> sigue abierto.

Las tablas de la capa 0 se citan así: [tabla 1][t1] (piezas), [tabla 2][t2]
(duplicados), [tabla 3][t3] (restos visuales), [tabla 4][t4] (sin uso) y
[tabla 5][t5] (archivos grandes).

[t1]: #tabla-1--piezas-antiguas-y-por-qué-pieza-de-mochi-se-cambian
[t2]: #tabla-2--sistemas-duplicados
[t3]: #tabla-3--restos-visuales-de-la-etapa-anterior
[t4]: #tabla-4--código-que-nadie-usa
[t5]: #tabla-5--archivos-de-más-de-300-líneas

### Cuánto Mochi hay hoy en estas pantallas

La misma cuenta que hizo el día 1 (controles que se pulsan o se rellenan dentro
de la página, en escritorio; son de Mochi los que llevan una clase `mochi-…`):

| Pantalla | Día 1 | Hoy | Cuáles |
|---|---|---|---|
| Diseños (lista) | 0 de 48 | 3 de 58 | El control de estado (Todos, Pendientes, Entregados) |
| Inicio · mánager | 0 de 20 | 0 de 5 | — |
| Inicio · diseñador | — | 0 de 6 | — |
| Mi semana | — | 6 de 30 | Los seis botones «Entregar» |
| Ficha abierta | 3 | Toda la ventana | Ventana, «⋯», cerrar, etiqueta, diseñador y acciones |

Las cinco fases cambiaron la base (fondo, tarjetas, radios, fila única) y la
ficha. Lo que se pulsa en Diseños, Inicio y Crear sigue siendo de antes.

### Fallos reproducidos

Solo los que se pudieron describir con entrada, resultado esperado y resultado
real. «Dónde» es la línea que lo causa.

| # | Pantalla | Entrada | Esperado | Real | Dónde |
|---|---|---|---|---|---|
| **F1.1** | Diseños | Entrar por un enlace a un diseño (`/disenos?open=<id>`, el de los avisos de asignación), cerrar la ficha y pulsar «Calendario» | Cambia la vista | La ficha del mismo diseño se abre otra vez. El `open` se queda en la dirección (`/disenos?open=<id>&view=calendar`), así que recargar también la reabre | `/disenos`, líneas 64-70 (el efecto depende de toda la dirección) y 88-98 (cambiar de vista la reescribe con el `open` dentro) |
| **F1.2** | Calendario | a) En Calendario, pulsar dos veces «Semana anterior». b) Pulsar la flecha ‹ del propio calendario. c) Buscar «copa» | a) Se ven los diseños de esa semana. b) Se ve noviembre. c) Se ven los resultados | a) El calendario sigue en diciembre y sin un solo evento. b) Noviembre sale vacío del 1 al 29, y la base tiene 277 diseños en esos días. c) Dice «Buscando en todas las fechas», hay 60 resultados y pinta 21, los del mes a la vista | `design-calendar.tsx`: no recibe la semana ni el buscador, y sus flechas no piden datos. Desde la fase D los datos son siempre una semana |
| **F1.3** | Calendario | Abrir el calendario en el móvil (agenda) | Cada fila dice de qué jugador es | Cada fila dice la competición: el martes 1 hay once seguidas que dicen «COPA DEL REY». Las listas ya ponen el jugador (fase D); el calendario, no | `design-calendar.tsx:43` (`title: item.title`) |
| **F1.4** | Inicio · mánager | Datos inventados. a) Ocho pendientes que vencen en las próximas 9 horas. b) Cinco atrasados y tres que vencen en menos de 24 h | a) «8 diseños vencen en menos de 24 h». b) «3 diseños vencen en menos de 24 h» | a) «5 diseños vencen en menos de 24 h». b) El aviso no sale | `admin-dashboard.tsx:120-131`: cuenta sobre la lista de vencimientos ya recortada a cinco |
| **F1.5** | Inicio · mánager | Datos inventados: un diseño entregado sin diseñador (el de alguien que ya no está en el equipo) y nada pendiente sin asignar | Sin aviso | «1 diseño sin asignar» y el botón «Repartir sin asignar». Por el código de la ruta, pulsarlo contesta «No hay diseños sin asignar» y el aviso se queda toda la semana | `admin-dashboard.tsx:95`: cuenta todo lo que no tiene diseñador, entregado o no; `api/designs/assign` solo reparte pendientes |
| **F1.6** | Inicio · diseñador | Datos inventados: un diseño atrasado y otro que vence en 3 horas | El bloque rojo «Entrega más próxima» con el que vence en 3 h | No sale ningún bloque. Con solo el de 3 h, sí sale (y con la sombra cortada por abajo: es la trampa de `Collapse` de `.claude/rules/componentes-ui.md`, que el panel del mánager ya sortea y este no) | `designer-dashboard.tsx:74-78`: solo mira el primero de la cola, y si está atrasado no cuenta |
| **F1.7** | Mi semana | Abrirla en el móvil (390) con seis pendientes | Se lee el jugador de cada fila | Las seis filas cortan el nombre: le quedan 57 px. La fecha y el botón «Entregar» (108×36) se llevan el resto. En Diseños, sin botón, el nombre tiene 193 px y se corta 1 de 45 | `design-row.tsx` (fecha y acción no se encogen) con la acción de `/mi-semana` |
| **F1.8** | Diseños | Ir a una semana sin diseños | «No hay diseños esta semana» y la frase de ayuda | Solo sale «Crea uno o mira otra semana.». El título no se pinta nunca; con un error de carga se pierde igual «Error al cargar diseños» | `ui/empty-state.tsx:31` (`description \|\| title`) |
| **F1.9** | Ficha, Diseños, Mi semana, Editar | Abrir la ficha de un diseño con jugador y pulsar «⋯» → Eliminar (o Volver a pendiente, o guardar una edición) | La pregunta nombra al jugador, que es el título de la ficha | Nombra la competición: «¿…eliminar "OCTAVOS MUNDIAL U17"?». Esta semana hay 19 diseños que se llaman «COPA DEL REY»: la pregunta no dice cuál se borra | `/disenos:277`, `design-detail-sheet.tsx:208`, `/mi-semana:78`, `create-design-dialog.tsx:93` (todas usan `design.title`) |
| **F1.10** | Crear | Abrir Crear diseños a 1440 | Tipo, Jugador y Entrega en la misma línea | El campo Tipo queda 8 px más alto que los otros dos | `design-card-item.tsx:114-117`: el «?» junto a la etiqueta la hace más alta |
| **F1.11** | Ficha | Abrir un pendiente que vence mañana | «Entrega mañana, 17:00» | «Entrega Mañana, 17:00» (y «Atrasado · Ayer, …») | `lib/utils/deadline.ts:12-14` devuelve la palabra con mayúscula, pensada para ir sola; `design-detail-sheet.tsx:486` la pone detrás de otra |
| **F1.12** | Inicio · diseñador y Mi semana | Ver las dos pantallas como la misma persona | «Pendientes» dice lo mismo en las dos | Inicio: Pendientes 4, Entregados 8. Mi semana: Pendientes 6, Entregadas 15. Inicio cuenta de lunes a domingo; Mi semana, de hace 7 días a dentro de 21 | `use-dashboard.ts` frente a `getDefaultWeekRange` (`lib/utils/index.ts:51`) |

**Visto en el código y no reproducido** (no cuentan como fallo hasta verlos):
- La semana se corta con la hora del servidor (`app/api/designs/route.ts:46-49`).
  En Vercel el servidor va en hora universal, así que la semana empezaría a la
  01:00 o a las 02:00 de España: un diseño que entrega un lunes a las 00:30
  caería en la semana anterior. Hace falta el servidor desplegado y un diseño a
  esa hora para verlo.
- El selector de hora de Crear solo tiene cuartos (`ui/date-time-picker.tsx:50`).
  Al editar un diseño con otros minutos, tocar la hora los redondearía hacia
  abajo sin avisar. Hoy no hay ningún diseño así en 473 mirados.
- En Mi semana, el grupo más antiguo de «Entregadas» es una semana a medias: hoy
  la lista empieza el 25 de noviembre y el rótulo dice «23 de nov - 29 de nov».
  Con los datos de hoy no falta ninguno (7 de 7).

### Lo que es de las seis a la vez

No es de ninguna pantalla y conviene hacerlo una vez, antes de ir una por una:

- **El estado de la ficha está copiado en cinco páginas** (`/disenos`, `/inicio`,
  `/mi-semana`, `/equipo`, `/equipo/[id]`): dos estados (qué diseño y si está
  abierta) y, en cuatro de ellas, un `setTimeout` de 300 ms para soltar el
  diseño al cerrar; Diseños no lo suelta. Un solo gancho, `useDesignSheet()`,
  que además lea `?open=` una vez y lo quite de la dirección al cerrar: arregla
  F1.1.
  (`grep -rln "selectedDesignId" app components`)
- **Entregar, volver a pendiente y «Deshacer» están escritos dos veces**, en la
  ficha y en Mi semana, cada uno con su llamada, su pregunta y sus textos
  («Entregado» y «Entregada», «Vuelve a pendiente» y «Vuelve a pendientes» o
  «Devuelta a pendientes», «Sí, cambiar» y «Volver atrás»). Un solo sitio
  (`lib/hooks/use-design-actions.ts`).
- **Cuatro maneras de escribir una fecha de entrega** solo en estas pantallas:
  `formatDeadline` («Mañana, 17:00», con prueba; fila y ficha),
  `getDeadlineLabel` de `admin-dashboard.tsx` («3 dic a las 17:00»), la de
  `designer-dashboard.tsx` («5 dic · 18:00») y la de `card-summary-row.tsx`
  («03 dic 17:00»). Es el punto 1.5 del día 1, a medio hacer: queda una sola.
- **La urgencia se decide dentro de un componente.** `getUrgency` vive en
  `components/ui/urgency-dot.tsx`, lee la hora del sistema sin dejar pasarla y
  no tiene prueba; la usan la fila, la ficha y los dos Inicios. Va a
  `lib/utils/deadline.ts`, con la hora como parámetro y su prueba.
- **Qué estado enseñar se decide en dos sitios:** `rowState` (`design-row.tsx`,
  sin prueba) para la fila y `designStateBadge` (`lib/utils/review.ts`, con
  prueba) para la ficha. Una función con las dos salidas.
- **Los textos nombran el diseño por `title`** (la competición) cuando la
  pantalla ya lo nombra por el jugador (F1.9). Una función `designName(design)`
  y usarla en títulos, preguntas y avisos.

---

### Diseños · lista y filtros (capa 1)

**Archivos:** `/disenos` (285 líneas), `designs-list.tsx` (84),
`design-row.tsx` (129), `designs-filters.tsx` (199), `designs-skeleton.tsx`
(126); `use-designs.ts`, `use-designs-filters.ts`; `lib/utils/design-list.ts` y
`deadline.ts` (con prueba), `designer-display.ts` (sin prueba);
`ui/week-nav.tsx`, `ui/empty-state.tsx`, `ui/urgency-dot.tsx`.

**Piezas viejas.**
- [Tabla 1][t1]: `tabs` → `SegmentedControl` (Lista o Calendario); `skeleton` →
  `Skeleton`; `confirm-dialog` → `Dialog` con `role="alertdialog"` (eliminar);
  `collapse` → `Presence` (los entregados plegados y el filtro del móvil);
  `button` → `Button` («Crear Diseños» y «Limpiar», que es transparente:
  variante que Mochi no tiene, iría como `surface` pequeño); `input` →
  `TextField` (el buscador; la etiqueta de Mochi se ve dentro del campo);
  `select` → `Select` (el diseñador); `Hint` → `Tooltip` (dentro de `week-nav`
  y `urgency-dot`). Mochi no las tiene (1c) y se quedan: `surface`, `eyebrow`,
  `dashboard-page`, `tip`, `week-nav` y `empty-state`, esta última cambiando su
  `card` y su `button`.
- [Tabla 2][t2]: pestañas (uno antiguo y uno de Mochi en la misma pantalla: se
  queda `SegmentedControl`); botones (tres antiguos, contando el de la lista
  vacía, y seis a mano: el filtro del móvil, la fila, el plegado y los tres de
  la semana); confirmaciones (eliminar
  sale por la antigua, justo después de cerrarse la ficha, que es de Mochi);
  desplegables (el diseñador es de Mochi en la ficha y antiguo aquí); tarjetas
  (el «no hay nada» usa la `Card` antigua, de esquinas de 10 px, pegada a las
  de 32: se ve en la captura de la semana vacía); avisos emergentes (sonner);
  animación (framer-motion en la fila).
- [Tabla 3][t3]: `/disenos` lg 1; `design-row` tab. 1, xl+ 3, pulsa 2;
  `designs-skeleton` xl+ 1, lg 4. El resto, cero.
- [Tabla 4][t4]: `components/features/designs/urgency-badge.tsx`, y
  `DESIGN_STATUS_ORDER` y `STATUS_FLOW` de `lib/types/design.ts`.
- Lo que Mochi no cubre: su `Select` no tiene grupos, y el filtro separa
  «Exmiembros». Rodeo sin pedir nada: lista plana con los exmiembros al final,
  que ya llevan «(exmiembro)» en el texto. La fila de la lista sigue siendo de
  la app (Mochi no tiene lista de datos).

**Estructura.** No hay archivo de más de 300 líneas, pero la página hace cinco
cosas. Qué rehacer:
- **La ficha y el `?open=`**, al gancho común (arriba). Arregla F1.1.
- **Eliminar** son cuatro estados y una llamada a la API dentro de la página,
  para una acción que se lanza desde el «⋯» de la ficha. Va con la ficha: su
  pregunta en Mochi, encima, y sin que la página tenga que pasar
  `onRequestDelete`.
- **La vista** (Lista o Calendario) son un estado, un efecto con una marca para
  correr una vez, la preferencia guardada y la dirección. Se puede leer de la
  dirección, con la preferencia como valor de partida, sin efecto.
- **`DesignsFilters` recibe 16 propiedades** sueltas que la página saca una a
  una de `useDesignsFilters` y vuelve a pasar. Se le pasa el objeto entero.
- **Lógica pura sin prueba:** `meta()` de `designs-list.tsx` (qué pone la
  segunda línea), `resolveDesigner` y `rowState`.
- **Está bien aunque sea de antes:** `use-designs.ts` (una clave, sin efectos),
  `use-designs-filters.ts` (pequeño y sin efectos), `design-list.ts` con su
  prueba, y el aviso de error con id fijo para que no se apile.

**Experiencia de uso.** De [§3.6 del día 1](auditoria-ux-mochi-2026-12-01.md#36-diseños--lista-filtros-y-buscador)
la fase D hizo casi todo: lo pendiente primero, la fila entera abre la ficha,
el buscador mira todas las fechas, sin «⋯» por fila ni paginación. Sigue
abierto el buscador global (⌘K) y que el buscador cuente las tildes. Nuevo:
- F1.1, F1.8 y F1.9.
- **Con la semana vacía hay dos botones dorados de crear** a la vez: «Crear
  Diseños» arriba y «Crear diseño» en el centro (criterio 3, cada cosa en un
  solo sitio).
- **«Limpiar» sale solo por cambiar de semana**, cuando tocar la etiqueta de la
  semana ya vuelve a la actual: dos maneras de lo mismo, una al lado de la otra.
- **En el ordenador la fila mide 1.094 px**: el nombre a la izquierda y la
  fecha a la derecha, con toda la pantalla en blanco en medio. Cuesta seguir la
  línea con la vista. Un ancho máximo para la lista, o la fecha junto al nombre.
- **Hay diseños de prueba con fecha de junio de 2027** en la base. Como la
  búsqueda ordena de la fecha más lejana a la más cercana, salen los primeros:
  buscar «a» empieza por tres que se llaman «Prueba». Es un dato, no código
  (pregunta 7).
- «Aprobado» va en dorado como texto en la fila (pregunta 8).

**Prioridad.** Alta. Es la pantalla de consulta de todos, tiene tres fallos
reproducidos y casi todo el cambio es mecánico (seis piezas con sustituta
directa).

**Hecho cuando:**
- [ ] `grep -nE "from ['\"]@/components/ui/(tabs|skeleton|confirm-dialog|collapse|button|input|select|tooltip)['\"]" "app/(dashboard)/disenos/page.tsx" components/features/designs/designs-*.tsx components/features/designs/design-row.tsx components/skeletons/designs-skeleton.tsx components/ui/week-nav.tsx components/ui/empty-state.tsx components/ui/urgency-dot.tsx` no da nada.
- [ ] Sus filas de la tabla 3 a cero.
- [ ] Un solo conmutador, un solo botón y una sola confirmación en la pantalla.
- [ ] `urgency-badge.tsx`, `DESIGN_STATUS_ORDER` y `STATUS_FLOW`, borrados.
- [ ] F1.1, F1.8 y F1.9 con su prueba (la del `?open=`, de navegador).
- [ ] Tipos, lint, pruebas y build pasan.
- [ ] Capturas en 390×844 y 1440×900, en claro y en oscuro, sin escribir en la base.
- [ ] De §3.6: ⌘K y las tildes, hechos o anotados como decisión.

---

### Diseños · calendario (capa 1)

**Archivos:** `calendar/design-calendar.tsx` (98 líneas); cinco paquetes de
FullCalendar (`react`, `daygrid`, `timegrid`, `list`, `interaction`); sus
estilos en `app/globals.css` (el bloque `.fc`, unas 160 líneas);
`STATUS_COLORS` en `lib/types/design.ts`; el esqueleto de carga está en
`/disenos:30`.

**Piezas viejas.**
- [Tabla 1][t1]: FullCalendar no tiene equivalente en Mochi (nota de 1c). El
  esqueleto es el `skeleton` antiguo.
- [Tabla 2][t2]: tarjetas (el contenedor es un `bg-card` a mano con
  `rounded-lg`, no `Surface`); explicaciones (pone un `title` nativo a cada
  evento al pasar el ratón); y mide si es móvil con su propio `matchMedia`,
  cuando existe `lib/hooks/use-is-mobile.ts`.
- [Tabla 3][t3]: lg 1. Fuera de la tabla, en `globals.css`: el título del mes y
  los días de la semana van en letra de máquina y en mayúsculas espaciadas.
- [Tabla 4][t4]: `timegrid` e `interaction` se cargan y no se usan (solo hay
  vista de mes y de agenda, y no se arrastra ni se pulsa un día); la referencia
  `calendarRef` tampoco.
- Lo que Mochi no cubre: el calendario entero.

**Estructura.** El archivo es pequeño y el problema no está dentro: está en que
**el calendario y los filtros no se hablan** (F1.2). Tiene sus propias flechas,
que no piden datos, y los filtros le pasan siempre una semana. Antes de la fase
D se podía poner «Desde» y «Hasta» a un mes entero; ahora no hay forma, así que
la rejilla de mes ya no puede llenarse nunca: una fila con datos y cuatro
vacías.

**Experiencia de uso.** [§3.7 del día 1](auditoria-ux-mochi-2026-12-01.md#37-diseños--calendario)
ya decía que el mes sale casi vacío y pedía decidir entre vista de semana o
quitarlo (su decisión 5). Sigue sin decidir. Nuevo: F1.2 (ahora el vacío es
seguro y no tiene arreglo desde la pantalla) y F1.3 (los eventos siguen
llamándose por la competición).

**Recomendación:** quitarlo. La lista con ◀ ▶ ya enseña la semana ordenada por
hora, que es lo que hace la agenda del móvil. Con él se van cinco dependencias,
el bloque `.fc` de `globals.css`, `STATUS_COLORS`, el conmutador de la cabecera
y la preferencia «Vista predeterminada» de Ajustes. Si se queda, que sea vista
de semana movida por el ◀ ▶ de los filtros y sin flechas propias.

**Prioridad.** Media. Se usa poco, pero hoy enseña semanas vacías que no lo
están, y la decisión cuesta una frase.

**Hecho cuando:**
- [ ] Decisión tomada (pregunta 1).
- [ ] Si se quita: `grep -rn "fullcalendar\|DesignCalendar\|STATUS_COLORS\|defaultView" app components lib package.json` no da nada, y `grep -c "^\.fc" app/globals.css` da 0.
- [ ] Si se queda: F1.2 y F1.3 con su prueba; sin `rounded-lg` ni letra de máquina; `timegrid` e `interaction`, fuera.
- [ ] Tipos, lint, pruebas y build pasan; capturas en los dos tamaños y los dos temas.

---

### La ficha de un diseño (capa 1)

**Archivos:** `design-detail-sheet.tsx` (554 líneas),
`review/design-review-section.tsx` (161), `review-zoom-dialog.tsx` (56),
`vote-list.tsx` (47), `review-image.tsx` (22), `design-detail-skeleton.tsx`
(27); `use-design.ts`, `use-design-review.ts`, `review-actions.ts`,
`use-confirm.ts`; `lib/utils/review.ts` y `deadline.ts` (con prueba).

**Piezas viejas.** Es la única de las seis que ya es de Mochi por fuera.
- [Tabla 1][t1]: `skeleton` → `Skeleton` (su esqueleto de carga); `Hint` →
  `Tooltip` (dentro de `urgency-dot`). La revisión, mientras carga, pinta un
  icono girando a mano: iría el `Spinner` de Mochi.
- [Tabla 2][t2]: avisos emergentes (sonner, con «Deshacer»); confirmaciones (la
  suya es de Mochi, pero Eliminar sale por la antigua de la página); ventanas
  (Editar abre la antigua, a propósito: aparta la ficha y la devuelve).
- [Tabla 3][t3]: `[ ]` 1 en la ficha, 2 en la revisión y 2 en el esqueleto: es
  `rounded-[24px]`, cinco veces. 24 px no está en la escala de Mochi (22 o 32).
  Fuera de la tabla: el botón de ampliar la imagen lleva dos colores fijos
  (`bg-white/90` y `#0D0D0E`).
- [Tabla 4][t4]: nada.
- Lo que Mochi no cubre y obliga a rodeos, los tres ya pedidos a Mochi: botones
  en la cabecera de la ventana (el «⋯» y cerrar van colgados encima, con un
  hueco reservado en el título); medir la pantalla al montarse (la ficha le
  manda un `resize` al abrirse); y los avisos, que no tienen tono de error ni
  más de uno a la vez, así que sonner se queda.

**Estructura.** [Tabla 5][t5]: 554 líneas que mezclan cuatro cosas. Cómo
partirla, sin tocar lo que se ve:
- **Qué enseñar** (unas 120 líneas: acción principal, «Entregar sin subir» al
  lado o en el menú, las entradas del «⋯», las opciones de diseñador, título y
  subtítulo) → una función pura en `lib/utils/design-sheet.ts`, con prueba.
  `primaryReviewAction` y `designStateBadge` ya son así y están probadas: es
  seguir ese patrón con lo que quedó dentro del componente.
- **Las acciones** (unas 110 líneas, de la 142 a la 251: entregar, volver a
  pendiente, reasignar y «Deshacer») → el gancho común con Mi semana.
- **`useDesignReviewActions` es un gancho escrito en un archivo de componente**
  y devuelve un trozo de pantalla (el campo de archivo oculto). Va a
  `lib/hooks/` y el campo lo pinta el componente.
- **Dos efectos para recordar el último valor mientras la ventana se cierra**
  (`lastDesign` y `shownOptions`). Se entiende por qué, pero es el mismo truco
  dos veces: un gancho pequeño, `useLastValue`.
- **La ventana de editar se monta siempre** que hay diseño, aunque no se edite,
  con su borrador y sus efectos. Montarla solo al editar.
- **Está bien:** los datos con `useDesign`, guardar al momento con vuelta atrás
  si falla, las reglas de revisión fuera y probadas, y la pregunta de Mochi
  apilada encima.

**Experiencia de uso.** De [§3.9 del día 1](auditoria-ux-mochi-2026-12-01.md#39-ficha-de-un-diseño--repensar-desde-cero)
la fase C hizo lo principal: el jugador es el título, una línea de estado, el
«⋯» y cerrar arriba, la imagen en grande. Nuevo:
- F1.9 y F1.11.
- **Un diseño ya entregado y sin imagen ofrece «Subir a revisión»** como única
  acción, en dorado y a todo el ancho. Hoy son todos los entregados (no hay
  ninguno con revisión en seis semanas). La acción principal debería ser lo que
  toca, y a un diseño entregado hace tres semanas no le toca nada (pregunta 2).
- **De un entregado dice cuándo vencía, no cuándo se entregó** («Entrega mié
  11 nov»), aunque la base guarda la hora de entrega.
- **Eliminar cierra la ficha y abre otra ventana, de otro aspecto.** Si se
  cancela, se queda uno en la lista con la ficha cerrada. Y solo existe
  entrando desde Diseños (pregunta 6).
- **No se puede dejar un diseño sin asignar:** el desplegable no tiene esa
  opción, aunque la API la admite (pregunta 10).
- **Con un solo revisor, la tarjeta de revisión lo dice dos veces:** «Aprobado
  por…» y, debajo, la misma persona con «Visto bueno». Y en un aprobado hay dos
  etiquetas doradas (la de estado y la del voto) sin ninguna acción (pregunta 8).
- La ficha con imagen se vio bien en los dos tamaños y los dos temas: la imagen
  entera, sin recortar, y el cuerpo se desplaza dentro de la ventana. «En
  revisión» y «cambios pedidos» no se vieron en pantalla (no hay datos).

**Prioridad.** Alta. Se abre desde cinco pantallas, y partirla es barato y no
cambia nada a la vista: es el mejor sitio para empezar a renovar la estructura.

**Hecho cuando:**
- [ ] `grep -nE "from ['\"]@/components/ui/(skeleton|tooltip)['\"]" components/features/designs/design-detail-sheet.tsx components/features/review/*.tsx components/skeletons/design-detail-skeleton.tsx components/ui/urgency-dot.tsx` no da nada.
- [ ] `grep -c "rounded-\[24px\]"` a cero en sus archivos; sin colores fijos.
- [ ] `design-detail-sheet.tsx` por debajo de 300 líneas; la lógica de «qué enseñar», en `lib/utils/` con prueba.
- [ ] Entregar, volver a pendiente y reasignar, en un solo sitio para la ficha y Mi semana.
- [ ] F1.9 y F1.11 con su prueba.
- [ ] Tipos, lint, pruebas y build pasan; capturas en los dos tamaños y los dos temas, con un diseño en cada estado de revisión («en revisión» y «cambios pedidos» hoy no existen en la base: con datos inventados).
- [ ] Los tres rodeos, quitados cuando Mochi los resuelva, o anotados.

---

### Crear y editar diseños (capa 1)

**Archivos:** `dialogs/create-design-dialog.tsx` (348 líneas),
`create-design-button.tsx` (58), `cards/cards-panel.tsx` (75),
`design-card-item.tsx` (292), `card-summary-row.tsx` (61),
`suggestion-input.tsx` (137), `player-input.tsx` (44), `team-input.tsx` (39),
`weight-chip.tsx` (47), `ui/date-time-picker.tsx` (148), `ui/calendar.tsx`
(212); `use-design-draft.ts` (124), `use-design-submit.ts` (116);
`lib/utils/design-cards.ts` y `design-draft.ts` (con prueba), `design-form.ts`
(sin prueba).

**Piezas viejas: qué se puede pasar ya y qué espera.** La ventana se queda en
Radix (plan, «Queda fuera»). La regla que decide el resto es el criterio 6: no
mezclar capas. Lo que **no abre nada encima** puede pasar ya; lo que **abre una
capa** (un desplegable, un panel) tiene que esperar a que pase la ventana,
porque una ventana de Radix bloquea lo que se abre fuera de ella (por cómo
funciona Radix; no se ha probado aquí).

| Pieza | Dónde | ¿Ya? |
|---|---|---|
| `button` → `Button` | Crear, Cancelar, Guardar, «Añadir diseño», Quitar, Drive, Título, «Empezar de cero» | **Ya.** Cuatro son transparentes (`ghost`), variante que Mochi no tiene: irían como `surface` pequeño o solo icono |
| `textarea` → `TextArea` | Detalles | **Ya** |
| `input` → `TextField` | Carpeta de Drive y Título | **Ya** |
| `label` | Siete etiquetas | Se va sola con los campos de Mochi |
| `collapse` → `Presence` | La tarjeta, Drive y Título | **Ya** |
| El peso: `weight-chip`, «peso N», el punto de color y el número de cada tipo, y su «?» | Tarjeta y pie | **Se borra**, no se pasa (pendiente 17 del estado, decidido el 2026-11-17). Espera la decisión sobre los tipos (pregunta 9) |
| `select` → `Select` | Tipo y Diseñador | **Espera.** En el ordenador abre su propia capa |
| `dialog` y `confirm-dialog` | La ventana y sus tres preguntas | **Esperan** a la fecha y a las sugerencias |
| `date-time-picker`, `calendar` | Entrega | **Espera a Mochi** (no tiene fechas) |
| `suggestion-input` (sobre `popover`) | Jugador, Local y Visitante | **Espera a Mochi** (no tiene campo con sugerencias) |
| `help-hint` (sobre `popover`) | El «?» de Tipo | Se va con el peso |

- [Tabla 2][t2]: botones, ventanas, confirmaciones, desplegables, campos,
  insignias (tres píldoras a mano: el peso, «Sin tipo» y «Fuera de semana») y
  animación (framer-motion en dos archivos).
- [Tabla 3][t3]: `create-design-dialog` mono 3, lg 1; `cards-panel` tinte 1,
  xl+ 1, pulsa 1; `design-card-item` mono 2, xl+ 1, sombra 2;
  `card-summary-row` mono 2; `suggestion-input` lg 1; `weight-chip` mono 1;
  `ui/calendar` lg 11, pulsa 2.
- [Tabla 4][t4]: `ui/date-picker.tsx` (sin uso; su hermana con hora es la que
  se usa) y `formatDateTimeLocal`.

**Estructura.** [Tabla 5][t5]: 348 líneas. Lo que merece rehacerse:
- **Son dos pantallas en un archivo.** Crear es un taller a pantalla completa
  con varias tarjetas y un borrador; editar es un formulario de un diseño en
  una ventana pequeña. `isEditMode` bifurca el archivo once veces. Separar
  `EditDesignDialog`. Hoy editar arrastra lo que es de crear: la fila resumen
  que repite los campos de debajo, el número «01», poder plegar la única
  tarjeta y un «Quitar» apagado (el plan decía que no saliera al editar).
- **La validación está dentro del gancho de enviar** (`use-design-submit.ts`:
  qué falta, la fecha de hace más de una hora y sus mensajes). Va a
  `design-cards.ts` como función pura con prueba, junto a `isCardValid`.
- **La ventana de crear está montada hasta cuatro veces a la vez** en Diseños:
  la de la página (para la lista vacía), la del botón de la cabecera, la del
  «+» de la barra de abajo y la de editar dentro de la ficha. Cada una lleva su
  copia del borrador. Funciona porque lo releen al abrirse, pero es frágil. Una
  sola, en el armazón, que se abre desde donde haga falta.
- **Tres formatos de fecha en la misma ventana:** «03 dic 17:00» en letra de
  máquina (resumen), «3 dic 2026, 17:00» (campo) y «30 nov – 06 dic» (aviso).
- `isOutsideWeek` no tiene prueba; la cabecera de cada tarjeta es un `div` que
  hace de botón.
- **Está bien:** `design-cards.ts` (título automático, cuándo vale una tarjeta,
  qué se envía) y `design-draft.ts`, puros y probados; el campo con sugerencias,
  que se anuncia bien al lector de pantalla.

**Experiencia de uso.** De [§3.8 del día 1](auditoria-ux-mochi-2026-12-01.md#38-diseños--crear):
hecho que la tarjeta nazca abierta. Siguen abiertos heredar de la tarjeta
anterior y «Duplicar», «peso 0», el «Quitar» con una sola tarjeta (ahora
apagado, pero a la vista) y la confirmación al guardar una edición (su tabla de
la sección 2). Las mayúsculas a la inglesa («Crear Diseños», «Editar Diseño»,
«Guardar Cambios», su 1.10) siguen. Nuevo:
- F1.9 y F1.10.
- **El «+» y el lápiz junto al título van en dorado**, sin ser una acción.

**Prioridad.** Media. La usa sobre todo el mánager y lo gordo espera a Mochi,
pero lo que se puede pasar ya (botones, dos campos, el área de texto y el
plegado) es mecánico, y separar editar quita la mitad de las bifurcaciones.

**Hecho cuando:**
- [ ] `grep -nE "from ['\"]@/components/ui/(button|textarea|input|label|collapse)['\"]" components/features/designs/dialogs/*.tsx components/features/designs/cards/*.tsx` solo da `input` en `suggestion-input.tsx`.
- [ ] Escrito qué queda en Radix y por qué (`dialog`, `confirm-dialog`, `select`, `popover`, fecha), con la pieza de Mochi que lo desbloquea.
- [ ] Sus filas de la tabla 3 a cero en mono, tinte, xl+ y sombra, salvo `ui/calendar`.
- [ ] Editar, en su propio archivo; la validación, en `lib/utils/` con prueba; una sola ventana de crear montada.
- [ ] El peso, quitado (o anotada la decisión de los tipos); `date-picker.tsx`, borrado.
- [ ] F1.10 arreglado; tipos, lint, pruebas y build pasan; capturas en los dos tamaños y los dos temas.

---

### Mi semana (capa 1)

**Archivos:** `/mi-semana` (318 líneas) y su `loading.tsx`,
`my-week-skeleton.tsx` (61); `use-my-week.ts` (38), `use-my-week-data.ts` (60);
`getDefaultWeekRange` en `lib/utils/index.ts`. Comparte `design-row.tsx` y la
ficha.

**Piezas viejas.**
- [Tabla 1][t1]: `button` → `LinkButton` (el enlace de la lista vacía); `card`
  → `surface`; `collapse` → `Presence`; `confirm-dialog` → `Dialog` con
  `role="alertdialog"`; `Hint` → `Tooltip`; `skeleton` → `Skeleton`;
  `animations` → los muelles de Mochi (la entrada en cascada no tiene pieza).
  Se quedan `surface`, `dashboard-page` y `tip`.
- [Tabla 2][t2]: botones (es la pantalla que importa los dos de pieza, y además
  tiene dos a mano: volver a pendiente y el plegado de cada semana);
  confirmaciones (la pregunta de volver a pendiente, que en la ficha es de
  Mochi); tarjetas (`Card` y `Surface` a la vez); insignias (los dos
  contadores, a mano); avisos emergentes; animación.
- [Tabla 3][t3]: mono 3, xl+ 1, pulsa 1; el esqueleto, xl+ 2 y lg 1. Además
  usa tres veces la clase `tabular`, propia de la app, que la tabla 3 no
  cuenta.
- [Tabla 4][t4]: nada.
- Lo que Mochi no cubre: nada bloquea. Es la pantalla más fácil de cerrar.

**Estructura.** [Tabla 5][t5]: 318 líneas.
- **Las acciones**, al gancho común con la ficha (arriba). Con eso salen de la
  página unas 55 líneas y la pregunta deja de estar duplicada.
- **`use-my-week-data.ts` es lógica pura metida en un gancho**, sin prueba:
  separar pendientes de entregados y agrupar los entregados por semana.
  `splitByDelivery` (`design-list.ts`, con prueba) ya hace la primera mitad.
  La segunda va al lado, como `groupDeliveredByWeek`, con su prueba, y el
  gancho sobra.
- **El tramo de fechas no es una semana.** La página se llama «Mi semana» y
  pide de hace 7 días a dentro de 21. De ahí salen F1.12, el grupo a medias de
  las entregadas y que el consejo de la lista vacía (`rango-de-fechas`) diga
  «cambia de semana con las flechas», que aquí no hay (pregunta 5).
- **Un efecto para abrir por defecto la semana más reciente** de entregadas, y
  un solo «cargando» para toda la lista: al entregar dos seguidas, la segunda
  le quita el indicador a la primera.
- **Al mánager se le manda a Semana desde un efecto**, con la página ya montada
  y sus datos pedidos. Eso se decide antes, en el servidor (capa 2).
- **Está bien:** usa la fila común y `DashboardPage`; entregar es un toque.

**Experiencia de uso.** De [§3.3](auditoria-ux-mochi-2026-12-01.md#33-inicio--diseñador-y-mi-semana)
y §1.8 del día 1: hecho entregar en un toque con «Deshacer» y los botones
siempre a la vista. Sigue abierta su decisión 4 (una pantalla o dos con el
Inicio del diseñador). Nuevo:
- **F1.7, lo más grave para un diseñador:** en el móvil no se lee de quién es
  cada pieza. Sale de poner el botón con su palabra dentro de la fila. Con el
  botón solo con icono, o debajo, o deslizando la fila, cabe el nombre.
- F1.9 y F1.12.
- **«Entregar» mide 108×36 px en el móvil**, por debajo de los 44 del resto de
  la app, y es lo que más se pulsa.
- **La pregunta de volver a pendiente tiene un botón que dice «Volver atrás»**,
  que se lee como cancelar. En la ficha, la misma pregunta dice «Sí, cambiar».
- **Entregar desde aquí se salta la revisión.** Con el feed ya hecho, la fila
  sigue marcando entregado sin subir nada (pregunta 3).
- La lista vacía dice «Ver el backlog del equipo»: inglés.

**Prioridad.** Alta. Es la pantalla del diseñador, tiene el fallo que más
molesta en el móvil y nada espera a Mochi.

**Hecho cuando:**
- [ ] `grep -nE "from ['\"]@/components/ui/(button|card|collapse|confirm-dialog|tooltip|skeleton|animations)['\"]" "app/(dashboard)/mi-semana/page.tsx" components/skeletons/my-week-skeleton.tsx` no da nada (o solo `animations`, con el porqué).
- [ ] Sus filas de la tabla 3 a cero, y sin la clase `tabular`.
- [ ] Un solo botón de pieza; la pregunta, la misma ventana y el mismo texto que en la ficha.
- [ ] `use-my-week-data.ts`, sustituido por una función con prueba.
- [ ] F1.7 comprobado a 390 con nombres largos; F1.12 resuelto o anotado como decisión.
- [ ] Tipos, lint, pruebas y build pasan; capturas en los dos tamaños y los dos temas.
- [ ] De §3.3, la decisión 4, tomada.

---

### Inicio · mánager y diseñador (capa 1)

**Archivos:** `/inicio` (209 líneas) y su `loading.tsx`, `admin-dashboard.tsx`
(387), `designer-dashboard.tsx` (240), `dashboard-skeleton.tsx` (125);
`use-dashboard.ts`, `use-upcoming-work.ts`; `lib/utils/upcoming-work.ts`,
`greeting.ts` y `workload.ts` (con prueba).

**Piezas viejas.**
- [Tabla 1][t1]: `button` → `Button` («Crear Diseños» y «Reintentar»); `card`
  → `surface` (el aviso de error); `collapse` → `Presence`; `user-avatar` →
  `Avatar` (usa 32 px, que Mochi tiene, y 24, que no); `Hint` → `Tooltip`;
  `skeleton` → `Skeleton`; `animations` → muelles de Mochi. Se quedan `surface`,
  `row`, `pulse-dot` y `dashboard-page`.
- [Tabla 2][t2]: botones (el antiguo, y dos dorados escritos a mano: «Repartir
  sin asignar», que es un `<button>`, y «Ver mi semana», que es un enlace de
  esquinas de 12 px; más las filas); tarjetas (`Card`, `Surface`, y **dos
  `KpiPlate` casi iguales**, uno en cada panel, además del `kpi-card` sin uso);
  avatares; avisos emergentes; animación.
- [Tabla 3][t3]: `admin-dashboard` mono 6, tinte 3, xl+ 1, lg 1, pulsa 2;
  `designer-dashboard` mono 5, tinte 1, xl+ 2, pulsa 2; el esqueleto, xl+ 1.
  Y siete veces la clase `tabular`.
- [Tabla 4][t4]: `lib/hooks/use-dashboard-kpis.ts`, `ui/kpi-card.tsx` y
  `getStaticGreeting`.
- Lo que Mochi no cubre: la tarjeta de cifra (se queda una sola, de la app) y
  el avatar de 24 px.

**Estructura.** [Tabla 5][t5]: `admin-dashboard.tsx`, 387 líneas.
- **Las cuentas están dentro de los componentes**, sin prueba: en el del mánager
  unas 65 líneas (de la 83 a la 147: en riesgo, atrasados, sin asignar,
  entregados, carga por persona, próximos, críticos y si hay avisos); en el del
  diseñador, otras 35. Van a `lib/utils/dashboard.ts` como dos funciones puras
  que reciben los diseños, el equipo y la hora. **F1.4, F1.5 y F1.6 son tres casos de
  prueba que hoy fallarían**: es justo el patrón del proyecto, y el sitio donde
  más se nota que falta.
- **Un `useMemo` que no memoriza:** la lista de vencimientos depende de la hora
  actual, que cambia en cada pintado.
- **Las dos listas (vencimientos y «Tu cola») son dos filas más hechas a mano**,
  con el título arriba y el jugador debajo, al revés que la fila común, y su
  propia fecha en letra de máquina. Pasan a `DesignRow` (el plan lo dejó en
  «Queda fuera»). Con eso se van casi todos sus restos de la tabla 3.
- **`KpiPlate`, una sola**, fuera de los dos archivos.
- **El reparto** es una llamada a la API escrita en la página y bajada como
  propiedad al panel. Va con las demás acciones.
- **Está bien:** el saludo (largo, pero explicado, con su lógica pura probada),
  `upcoming-work.ts` y `workload.ts` con sus pruebas, y pedir los diseñadores
  desde la página para adelantar la carga (está medido y comentado).

**Experiencia de uso.** De [§3.2](auditoria-ux-mochi-2026-12-01.md#32-inicio--gestor)
la fase E hizo las dos cifras, los avisos sin el número grande y el botón
único. Siguen abiertas las cifras que no se pulsan y las filas de carga que no
llevan a la persona. De [§3.3](auditoria-ux-mochi-2026-12-01.md#33-inicio--diseñador-y-mi-semana),
el Inicio del diseñador está entero como estaba: sin «Entregar» en las filas y
con dos «Ver mi semana». Nuevo:
- F1.4, F1.5 y F1.6: los avisos del mánager cuentan mal en tres casos, y al diseñador
  le desaparece el aviso de urgencia justo cuando además va atrasado.
- F1.12.
- **La misma persona sale con dos pares de iniciales en la misma pantalla:** en
  los vencimientos salen del alias y en la carga, del nombre completo. Es el
  1.6 del día 1, que sigue.
- **El dorado está repartido**, contra la regla del plan: las cifras
  «Pendientes» y «Completado» del diseñador, las barras de carga y las
  iniciales del equipo (pregunta 8).
- **«Crear Diseños» es blanco en Inicio y dorado en Diseños:** la misma acción
  con dos aspectos.
- **En la carga, el número y la barra miden cosas distintas** (diseños activos
  y peso sobre capacidad): una persona con 10 tiene la barra llena y otra con
  29 también. Se va con el pendiente 17.
- **La carga enseña cinco personas como mucho**, sin decir que hay más.

**Prioridad.** Alta para el mánager: tres fallos en lo que la pantalla tiene
que hacer bien, que es avisar, y se arreglan con una función y su prueba. El
del diseñador espera a la decisión 4 del día 1 (pregunta 4).

**Hecho cuando:**
- [ ] `grep -nE "from ['\"]@/components/ui/(button|card|collapse|user-avatar|tooltip|skeleton|animations)['\"]" "app/(dashboard)/inicio/page.tsx" components/features/dashboard/*.tsx components/skeletons/dashboard-skeleton.tsx` no da nada.
- [ ] Sus filas de la tabla 3 a cero, y sin `tabular`.
- [ ] Las cuentas, en `lib/utils/dashboard.ts`, con F1.4, F1.5 y F1.6 entre sus pruebas.
- [ ] Las dos listas, con `DesignRow`; una sola tarjeta de cifra.
- [ ] `use-dashboard-kpis.ts`, `kpi-card.tsx` y `getStaticGreeting`, borrados.
- [ ] Tipos, lint, pruebas y build pasan; capturas en los dos tamaños y los dos temas, como mánager y como diseñador.
- [ ] De §3.2 y §3.3, lo que sigue abierto, hecho o anotado como decisión.

---

### Preguntas para Mario (capa 1)

1. **P1.1 · El calendario de Diseños:** ¿se quita, o pasa a vista de semana movida por
   el ◀ ▶ de los filtros? Recomendado: quitarlo (F1.2 y F1.3).
2. **P1.2 · Un diseño ya entregado y sin imagen:** ¿la ficha le sigue ofreciendo
   «Subir a revisión» como acción principal, o no ofrece ninguna?
3. **P1.3 · Mi semana, con el feed hecho:** ¿el botón de la fila sigue siendo
   «Entregar» (sin pasar por revisión) o pasa a ser «Subir»?
4. **P1.4 · Inicio del diseñador y Mi semana:** ¿una pantalla o dos? Es la decisión 4
   del día 1 y de ella cuelga todo el Inicio del diseñador.
5. **P1.5 · «Mi semana» enseña cuatro semanas** (una atrás y tres adelante). ¿Es lo
   que se quiere, o una semana con ◀ ▶ como las demás pantallas?
6. **P1.6 · Eliminar un diseño:** ¿solo entrando desde Diseños, como hoy, o desde la
   ficha en cualquier pantalla?
7. **P1.7 · Diseños de prueba con fecha de junio de 2027** que encabezan las
   búsquedas: ¿se borran? Es escribir en la base.
8. **P1.8 · El dorado:** ¿la regla «solo la acción principal» incluye el «Aprobado» de
   las filas y de la ficha, el «Visto bueno» de los votos, las cifras del
   diseñador, las barras de carga y las iniciales?
9. **P1.9 · El peso (pendiente 17):** sigue esperando si se quitan los tipos. Bloquea
   limpiar Crear y la tarjeta de carga de Inicio.
10. **P1.10 · Dejar un diseño sin asignar desde la ficha:** ¿hace falta?

### Notas para las capas 2 a 4

Lo que le ha faltado o sobrado a la plantilla, para quien siga:

- **Falta un sitio para los fallos.** Aquí van en una tabla al principio de la
  capa, numerados (F1.1…), y cada ficha los cita. Conviene hacerlo igual: la capa
  Final los querrá juntos.
- **Faltan las preguntas para Mario**, por capa y numeradas.
- **Falta «lo que es de varias pantallas a la vez».** Lo más rentable de esta
  capa no era de ninguna pantalla (el estado de la ficha en cinco páginas, las
  acciones duplicadas, las fechas). Un apartado «común» por capa evita que se
  pierda o se cuente seis veces.
- **En «Estructura» conviene decir también qué está bien** aunque sea de antes,
  para que nadie lo rehaga por inercia.
- **La tabla 3 no cuenta todo:** se le escapan la clase `tabular`, propia de la
  app (10 usos en esta capa; la búsqueda es de `tabular-nums`), los colores
  fijos en el código (`#0D0D0E`, `bg-white/90`) y la letra de máquina puesta
  desde `globals.css` (el calendario).
- **«Ver la app como una persona» sirve y no escribe:** vale para la página de
  un diseñador y para Semana en la capa 2.
- **Las capturas de página entera engañan en el ordenador:** en la del
  calendario el contenido salía metido bajo la barra lateral. Medido en la
  ventana normal, no pasa. Mejor capturar la ventana y desplazar.
- **Contar los controles de Mochi** (los que llevan una clase `mochi-…`) da una
  cifra de avance que se puede repetir tras cada fase.
- **Vistas de paso, para la capa 2:** la píldora «Viendo como…» de la cabecera
  tapa el título de la página en el móvil; y al mánager se le saca de Mi semana
  desde el navegador, con la página ya cargada.

---

## Capa 2 · Revisión, Semana y armazón

> **Hecha el 2026-12-02**, sobre el commit `da22a45` de `preview`. Es una foto
> de ese día y forma parte de la auditoría de cierre de Mochi
> ([`auditoria-mochi-cierre-2026-12-02.md`](auditoria-mochi-cierre-2026-12-02.md)):
> este archivo existe aparte solo porque las capas 2, 3 y 4 se escribieron a la
> vez. Cuatro zonas: Revisión, Semana del equipo, la página de un diseñador y el
> armazón (cabecera, barra lateral, barra de abajo, perfil, campana, «Viendo
> como…», aviso de instalar, avisos emergentes y el `layout` del panel).
>
> **Cómo se miró.** Leyendo el código entero de las cuatro y cargando la copia
> de producción que ya estaba en marcha en el puerto 3100 (no se compiló ni se
> paró nada), con la sesión guardada de las pruebas de navegador, en 390×844 y
> 1440×900, en claro y en oscuro, con el motor de Chrome. **Sin escribir en la
> base:** toda petición que no fuera una lectura se cortaba antes de salir del
> navegador. Solo llegó a intentarse una, a propósito, sobre un aviso inventado
> (F2.11), y se cortó.
> - **Revisión** se probó entera en su demostración (`/revision?demo=1`). Antes
>   se confirmó en el código que no escribe: con `demo`, `send()` no llama a la
>   API ni a la base, decide con la misma regla (`decideReview`) y devuelve el
>   ejemplo al final de la fila (`revision/page.tsx:122-128`,
>   `lib/utils/review-demo.ts`).
> - **La campana** se vio con tres avisos inventados servidos al navegador
>   (`page.route`, service worker bloqueado e ids que no son uuid, como pide
>   `.claude/rules/pruebas-navegador.md`). No se abrió ni se tocó ningún aviso
>   de verdad.
> - **La vista de diseñador** («Viendo como…») se vio con «Ver la app como una
>   persona», que solo cambia la pantalla. «Probar como rol» no se tocó.
> - **El aviso de instalar** se vio haciendo pasar el navegador por un iPhone
>   en Safari sin la app instalada.
> - Las capturas (49) no están en el repositorio.
>
> **Lo que no se pudo comprobar:** un iPhone de verdad y el motor de Safari
> (todo lo de `.claude/rules/cabecera-y-pwa.md`: zonas seguras, el velo de
> cristal de iOS 26, la banda de la cabecera); aprobar o pedir cambios de
> verdad, marcar o borrar avisos reales y cerrar sesión (escriben o avisan); el
> feed con diseños reales (no hay ninguno en revisión: sale «Nada por
> revisar»); y un lector de pantalla de verdad.
>
> **No repite** la auditoría del día 1
> ([`auditoria-ux-mochi-2026-12-01.md`](auditoria-ux-mochi-2026-12-01.md)):
> cada ficha enlaza su apartado y dice qué quedó hecho y qué sigue abierto.

Las tablas de la capa 0 se citan así: [tabla 1][t1] (piezas), [tabla 2][t2]
(duplicados), [tabla 3][t3] (restos visuales), [tabla 4][t4] (sin uso) y
[tabla 5][t5] (archivos grandes). Los fallos de la capa 1 se citan como «F1.9 de
la capa 1».


### Cuánto Mochi hay hoy en estas pantallas

La misma cuenta que la capa 1 (controles que se pulsan o se rellenan; son de
Mochi los que llevan una clase `mochi-…`), en escritorio:

| Zona | Día 1 | Hoy | Cuáles |
|---|---|---|---|
| Revisión (la página, con un diseño delante) | 3 de 17, contando el armazón | 2 de 4 en la página; 2 de 17 con el armazón | «Pedir cambios» y «Aprobar». La ventana de pedir cambios y el zoom son de Mochi enteras |
| Semana del equipo | 0 de 97 | 0 de 60 | — |
| Página de un diseñador | — | 0 de 34 | — |
| Armazón (barra lateral, cabecera) | 0 | 0 de 13 | — |
| Barra de abajo y cabecera, en el móvil | 0 | 0 de 8 | — |
| Campana abierta | 0 | 0 de 10 (0 de 11 en el móvil) | — |

Ningún archivo de `components/layout/` ni de `components/pwa/` importa Mochi
(`grep -rlE "from ['\"]mochi-ui" components/layout components/pwa app/layout.tsx`
no da nada). El armazón tiene el aspecto nuevo (fase B) y ni una pieza de Mochi:
es lo que se ve en todas las pantallas.

### Fallos reproducidos

Solo los que se pudieron describir con entrada, resultado esperado y resultado
real. «Dónde» es la línea que lo causa.

| # | Pantalla | Entrada | Esperado | Real | Dónde |
|---|---|---|---|---|---|
| **F2.1** | Revisión | Abrir `/revision` sin sesión (una petición sin cookies al servidor) | Redirección a `/login`, como `/inicio`, `/equipo`, `/mi-semana` y `/disenos` (las cuatro contestan 307) | Contesta 200: el servidor sirve la página y es el navegador quien, ya cargado, manda a `/login`. Revisión es la única pantalla del panel que no pasa por el control de sesión del servidor | `middleware.ts:8-21`: la lista de rutas no tiene `/revision`. Es el mismo olvido que tuvo el campograma (commit `83bd445`) |
| **F2.2** | Revisión | En la demostración, a 1440: a) abrir la campana y pulsar →; b) abrir el menú de perfil y pulsar ←; c) pulsar Alt+→ (el «adelante» del navegador en Windows) | Nada: la flecha es del menú abierto, o del navegador | a) «Aprobado». b) Se abre «Pedir cambios» encima del menú. c) «Aprobado». Fuera de la demostración, aprobar guarda y avisa al diseñador | `revision/page.tsx:176-184`: las flechas se escuchan en toda la ventana y solo se apartan ante su ventana de cambios, el zoom y los campos de texto. No miran si hay otra cosa abierta ni si va una tecla modificadora |
| **F2.3** | Revisión | En la demostración, mantener → pulsada 3 segundos | Un diseño aprobado por pulsación | 9 aprobados en 3 segundos: la repetición de la tecla aprueba el siguiente en cuanto termina el anterior | Las mismas líneas: no se descarta la repetición (`e.repeat`) |
| **F2.4** | Revisión, en el móvil | Navegador que se presenta como un iPhone en Safari sin la app instalada, 390×844, `/revision?demo=1` | «Pedir cambios» y «Aprobar» se pueden tocar | El aviso «Instala PHSPORT» (de 687 a 764 px) los tapa enteros (de 703 a 747): el toque cae en el aviso. Hay que cerrarlo antes, con una X de 24×24 px | `install-prompt.tsx:105` (a 5 rem del borde, por encima de todo) frente a `revision/page.tsx:250` (botones a 5,25 rem) |
| **F2.5** | Semana | Un diseño real con entrega el lunes 12 de octubre a la 01:30 (hora de España). Abrir Semana en «12 de oct - 18 de oct» y en «5 de oct - 11 de oct» | Sale en la del 12 al 18 | No sale en la suya. Sale en la del 5 al 11, con la fecha «lun 12 oct, 01:30» bajo un rótulo que acaba el 11. Diseños, en local, sí lo pone en la del 12 al 18 | `use-team-data.ts:44-45`: la semana se pide con fechas sin zona y la base las lee en hora universal. Le pasa a toda entrega de lunes entre las 00:00 y las 00:59 (hasta la 01:59 en verano). Hoy, 1 diseño de 619 mirados |
| **F2.6** | Semana y página de un diseñador | En Semana, avanzar hasta «21 de dic - 27 de dic», abrir una persona y pulsar «← Equipo» | Semana sigue en la del 21 al 27 | Vuelve a la semana actual (30 de nov - 6 de dic). La página de la persona sí conservó la semana | `equipo/page.tsx:122` (la semana es un estado de la página, no va en la dirección) y `equipo/[id]/page.tsx:108` (el enlace es `/equipo` a secas) |
| **F2.7** | Página de un diseñador | Abrir la página de una persona sin foto | Las iniciales, pequeñas y dentro del círculo (en Semana van a 12 px) | Van a 30 px y en negrita, como el título: ocupan 36×39 px de un círculo de 40×40 y se leen como parte del nombre | `equipo/[id]/page.tsx:92-97`: el avatar va dentro del `<h1>` y no fija el tamaño de su letra, así que hereda el del título. El día 1 (§3.5) ya avisaba de que el lector de pantalla las lee como parte del nombre |
| **F2.8** | Revisión | Ver una tarjeta del feed, pulsar «Pedir cambios» y abrir el zoom | El jugador es el título, como en la ficha y en todas las listas (fases C y D) | El título es la competición o la pieza («Matchday jornada 14») y el jugador va debajo, en gris. La ventana dice «"Fichaje de verano" vuelve a su diseñador» y el zoom se titula igual | `review-card.tsx:128`, `revision/page.tsx:278` y `291`. Es F1.9 de la capa 1 en la única pantalla que le faltaba |
| **F2.9** | Barra lateral | Plegar la barra lateral y recargar cualquier página | Aparece plegada | Aparece desplegada (224 px) y se pliega sola hasta 64 px en medio segundo; el contenido se desplaza 160 px hacia la izquierda mientras tanto. En cada carga | `app-sidebar.tsx:93-103`: la preferencia se lee de la cookie después de pintar. `defaultExpanded` existe y nadie se lo pasa |
| **F2.10** | Campana | Con el teclado: foco en la campana, Enter, y después Tab (tres veces) o ↓ (dos) | Se llega a «Leído», «Borrar», el filtro y cada aviso | El foco se queda en el panel y no entra en nada. Con teclado, la campana no se puede usar en el ordenador | `notifications-dropdown.tsx:231-246`: el contenido son botones sueltos metidos en un menú de Radix, que bloquea Tab y solo mueve las flechas entre elementos de menú, y aquí no hay ninguno |
| **F2.11** | Campana | Con un aviso inventado y la petición de borrado cortada (como sin conexión), pulsar su papelera | El aviso sigue ahí, o vuelve, y se dice que no se pudo borrar | Desaparece sin decir nada. Volvería al recargar | `use-notifications.ts:92-157`: las cuatro acciones (leer, leer todas, borrar, borrar todas) envuelven en `try/catch` una llamada que no lanza errores, los devuelve; el fallo no se mira nunca |
| **F2.12** | Avisos emergentes, en el móvil | A 390, aprobar un diseño en la demostración | La campana y el perfil siguen a mano | El aviso (358×73 px, a 16 px del borde) cae encima del título, la campana y el avatar durante 5 segundos; el toque en la campana cae en el aviso | `ui/sonner.tsx:25` (arriba y centrado, para esquivar la barra de abajo) |
| **F2.13** | «Viendo como…», en el móvil | Viendo la app como una persona, a 390, abrir Inicio o Mi semana | El título de la página se lee entero | La píldora (de 130 a 274 px) se monta sobre el título: 40 px en Inicio y 8 en Mi semana. Solo le pasa a la cuenta de desarrollador | `page-header.tsx:65`: el título reserva 96 px para la campana y el avatar y no cuenta con la píldora |
| **F2.14** | Campana | Con «reducir movimiento» activado y avisos sin leer | El punto de la campana, quieto | Sigue latiendo sin parar (animación `ping`, 1 s, infinita) | `notifications-dropdown.tsx:120`. Es el 1.9 del día 1, que se arregló en los puntos de urgencia y no aquí |
| **F2.15** | Aviso de instalar | Ver el aviso | El icono, sobre un cuadro con un tinte del acento | El cuadro no tiene fondo (medido: transparente) | `install-prompt.tsx:112`: `bg-primary/12` no existe en Tailwind 3, cuya escala va de 5 en 5 |

**Visto en el código o medido a medias, sin reproducir** (no cuentan como fallo
hasta verlos):
- **Entrar por Revisión con la sesión caducada.** Consecuencia de F2.1: el
  control del servidor es también quien renueva la sesión. El aviso «te toca
  revisar» lleva justo a `/revision`, así que quien lo abra pasada una hora
  entra por la única puerta donde la sesión no se renueva en el servidor. Puede
  que el navegador lo resuelva solo; no se pudo provocar sin esperar a que
  caduque.
- **El color de la barra del navegador sigue siendo el crema de antes.**
  Medido: `theme-color` vale `#f9f8f5` y el fondo real es blanco desde la fase
  A (`app/layout.tsx:37-40`). En iOS 26 no se lee (lo dice la regla de la
  cabecera); en un Android pintaría una franja crema sobre la página blanca. No
  se vio en un Android. El manifiesto, además, pone el arranque en carbón «porque
  la app arranca en oscuro» (`app/manifest.ts:10-11`), y la app arranca con el
  tema del sistema.
- **Semana no tiene sitio para un diseño sin asignar**, ni para el de alguien
  que ya no reparte: se descartan al agrupar (`use-team-data.ts:63-67`). Esta
  semana no hay ninguno (80 diseños en Semana y 80 en Diseños), así que no se
  vio.
- **La lista de la campana parpadea con cada cambio.** Cada aviso que llega, se
  lee o se borra vuelve a poner toda la lista en «cargando»
  (`use-notifications.ts:28`). Verlo exige escribir.
- **«Contraer (⌘B)»** se anuncia con el símbolo de Mac en todos los sistemas
  (`app-sidebar.tsx:360`); en Windows el atajo es Ctrl+B. No se probó en
  Windows.
- **Los esqueletos de carga de Semana y de la página de un diseñador dibujan la
  pantalla de antes de la fase D** (ver sus fichas). Al cargar, la página
  cambia de forma. Se ve en el código; la carga es demasiado rápida en local
  para capturarla.

### Lo que es de varias pantallas a la vez

No es de ninguna pantalla y conviene hacerlo una vez:

- **Quién puede entrar en cada pantalla se decide en cinco sitios.** El
  servidor (`middleware.ts`, con una lista de rutas escrita a mano: F2.1), el
  `AppLayout` (sin sesión, a `/login`), `DepartmentGate` (creativo o agentes) y
  un efecto copiado en tres páginas (`/equipo`, `/equipo/[id]` y `/mi-semana`)
  que saca a quien no es mánager, o a quien lo es, con la página ya montada.
  Medido: al mánager se le saca de Mi semana a los 620 ms, después de haber
  pedido sus diseños para nada; al diseñador, de Semana a los 670 ms.
  `lib/utils/navigation.ts` ya es pura, tiene prueba y sabe de qué
  departamento es cada ruta: le falta saber de qué cara (mánager o diseñador).
  Con eso `DepartmentGate` hace las dos cosas, sobran los tres efectos, y una
  prueba puede comparar su tabla con la lista del middleware para que una
  pantalla nueva no vuelva a quedarse fuera. Es lo que la capa 1 dejó apuntado
  para esta.
- **La semana elegida se lleva de tres maneras:** un estado en Semana (se
  pierde al salir: F2.6), un estado más `?semana=` en la página de un
  diseñador, y los filtros de Diseños. El rótulo y «¿es la semana actual?»
  están copiados letra a letra en las dos páginas (`equipo/page.tsx:153-156`
  y `equipo/[id]/page.tsx:74-77`). Un solo gancho que lea y escriba la semana
  en la dirección, y una función pura para el rótulo.
- **El corte de la semana no está en ningún sitio común** (F2.5). Semana pide
  a la base con fechas sin zona; la ruta de diseños corta con la hora del
  servidor (el «visto y no reproducido» de la capa 1); y el reparto de carga lo
  da por supuesto en un comentario (`lib/services/designs/weekly-load.ts:17-20`:
  «coinciden solo cuando el servidor corre en UTC»). Una función pura que dé el
  principio y el fin de la semana como instantes con su zona, con su prueba, y
  que la usen los tres.
- **Hoja en el móvil y desplegable en el ordenador, escritos dos veces.** La
  campana y el perfil construyen su contenido dos veces y eligen con
  `useIsMobile`. Es justo lo que el criterio 5 del plan pide quitar, y el
  `Popover` de Mochi lo hace con una pieza. El plan lo dejó en «Queda fuera».
- **Lo que flota sobre la parte baja del móvil se coordina con comentarios.**
  La barra de abajo (64 px más 12 de margen), su fundido (6,5 rem), el relleno
  de cada página (6,5 rem), los botones de Revisión (5,25 rem) y el aviso de
  instalar (5 rem) son cinco números en cinco archivos, atados entre sí por
  comentarios. Dos de esos comentarios ya mienten: `page-container.tsx:35` y
  `revision/page.tsx:248` hablan de una barra de 56 px (`h-14`) y mide 64 desde
  la fase B. Y uno de los cinco no está atado a nada: F2.4. Dos variables CSS
  en un sitio (la altura de la barra y el hueco que hay que dejarle), y que los
  demás se apoyen en ellas.
- **El avatar con iniciales se arma a mano en cada sitio**, con su
  `fallbackClassName`: 36 px y letra de máquina en Semana, 40 sin tamaño de
  letra en la página de la persona (F2.7), 32 en la cabecera y 48 en la hoja
  del perfil; todos en tinte dorado (pregunta 8 de la capa 1). Una sola pieza
  de persona con sus tamaños.
- **Nombrar el diseño por la competición** llega también a Revisión (F2.8): la
  función `designName(design)` que pedía la capa 1 sirve aquí en tres sitios.
- **Revisión añade un quinto formato de fecha** a los cuatro de la capa 1:
  «entrega 3 dic, 15:39» (`review-card.tsx:132`), escrito a mano en vez de
  `formatDeadline`.
- **Restos en `app/globals.css` y en `tailwind.config.ts` que no son de
  ninguna pantalla:** la barra de desplazamiento va en el acento (el dorado en
  algo que no es una acción); las variables `--panel-*` describen un panel
  carbón sobre «cream body» que ya no existe y solo las usan el velo de cerrar
  sesión y el fondo del login; el comentario de `--sidebar` dice que la sección
  activa «sigue siendo dorada»; las clases `.mono` y `.scrollbar-thin` no las
  usa nadie (se suman a `.glass-sidebar`, de la [tabla 4][t4]); y seis
  animaciones de Tailwind sin uso (`slide-up`, `blink`, `pulse-slow`, `fade-in`,
  `fade-out` y las dos de `accordion`).
  (`grep -rnE "scrollbar-thin|animate-(slide-up|blink|pulse-slow|fade-in|fade-out)|accordion-down" app components lib`
  solo da `globals.css`.)

---

### Revisión (capa 2)

**Archivos:** `/revision` (298 líneas), `review/review-card.tsx` (140),
`changes-dialog.tsx` (91), `review-zoom-dialog.tsx` (56), `vote-list.tsx` (47),
`review-image.tsx` (22); `use-review-feed.ts`, `review-actions.ts`;
`lib/utils/review.ts`, `review-demo.ts` y `mochi-motion.ts` (los tres con
prueba). No tiene `loading.tsx`: su esqueleto va dentro de la página y ya es de
Mochi.

**Piezas viejas.** Es la pantalla con menos resto.
- [Tabla 1][t1]: no importa ninguna pieza de 1a ni de 1b. Usa `surface` y
  `dashboard-page`, que se quedan (1c).
- [Tabla 2][t2]: avisos emergentes (sonner, dos llamadas); animación
  (framer-motion en la página y en la tarjeta, con los muelles de Mochi
  traducidos por `mochi-motion.ts`); botones (el de ampliar la imagen es un
  `<button>` a mano); y el aviso de la demostración es una caja gris a mano.
- [Tabla 3][t3]: `/revision` xl+ 1 (la caja de la demostración);
  `review-card` `[ ]` 1, lg 2 (los rótulos «Vale» y «Cambios»), sombra 1;
  `review-zoom-dialog` `[ ]` 1. Los dos `[ ]` son radios de Mochi escritos como
  variable (`rounded-[var(--mochi-radius-lg)]`): están en la escala y se
  pueden dejar justificados. Fuera de la tabla: el zoom lleva un negro fijo
  (`bg-black`), la sombra de la tarjeta va en el estilo, y el botón de ampliar
  es cristal (`bg-background/85` con desenfoque).
- [Tabla 4][t4]: `reviewStatusLabel` y `tallyVotes` (`lib/utils/review.ts`),
  que solo usan las pruebas.
- Lo que Mochi no cubre: la tarjeta que se arrastra. Mochi no tiene gesto de
  deslizar, así que framer-motion se queda aquí con motivo.

**Estructura.** 298 líneas, casi todo en un componente. Qué rehacer:
- **`send()` y sus siete estados** (ocupado, estado del botón, su
  temporizador, hacia dónde sale la tarjeta, y los tres de la ventana de
  cambios) van a un gancho, `useReviewDecision`, que devuelva «decidir» y lo
  que la pantalla pinta. La página se queda en pantalla. No cambia nada a la
  vista.
- **El teclado, a su sitio y con sus tres guardas** (F2.2 y F2.3): sin tecla
  modificadora, sin repetición y sin nada abierto encima. Como la decisión de
  «¿cuenta esta tecla?» es pura, cabe en `lib/utils/review.ts` con su prueba.
- **`resultMessage`** (qué se le dice a quien opina) es lógica pura dentro de
  la página: a `lib/utils/review.ts`, con prueba.
- **Dos comentarios que ya no son verdad:** `revision/page.tsx:254` («Matcha y
  no el negro de Mochi») y `vote-list.tsx:12-14` («visto bueno en matcha…
  la ficha de Diseños, que aún es de la app»). El botón y la etiqueta van en
  el acento de cada persona y la ficha ya es de Mochi.
- **Está bien y no hay que tocarlo:** la regla de qué pasa al opinar
  (`decideReview`) es una sola para el servidor y la demostración; la
  demostración es pura, probada y no puede escribir; quitar la tarjeta al
  momento y devolverla si el servidor dice que no; atar la ventana de cambios
  al diseño sobre el que se abrió; que la tarjeta solo avise del gesto y
  decida la página; y `<img>` en vez de `next/image`, con su porqué escrito.

**Dirección visual y criterios.**
- **Dos rellenos dorados en la misma pantalla:** «Aprobar» y el «+» de crear.
  La regla del dorado y el criterio 1 piden uno. El plan ya decía «el "+" solo
  donde se crea»; sigue saliendo (pregunta P2.4).
- **«Pedir cambios» tiene tres colores:** ámbar en el rótulo del gesto
  («Cambios», `review-card.tsx:111`), rojo en la etiqueta del voto («Pide
  cambios») y rojo en la fila de las listas. El plan dice rojo para «cambios
  pedidos». El rótulo «Vale» va en verde, que tampoco es un color de la
  dirección (dorado para lo que vale, rojo para lo que va mal).
- **El icono junto al título va en dorado** y ninguna otra página lleva icono
  (día 1, §3.10). No es una acción.
- **El subtítulo explica el gesto cada vez** («desliza a la derecha si vale, a
  la izquierda para pedir cambios»): dos líneas en el móvil, siempre, también
  para quien ya lo sabe. Es ayuda fija donde el resto de la app usa un consejo
  que se puede cerrar (`<Tip>`).

**Experiencia de uso.** De [§3.10 del día 1](auditoria-ux-mochi-2026-12-01.md#310-revisión)
quedó hecho que los botones no caigan bajo la barra en el móvil. **Sigue
abierto lo principal:** en un portátil los botones no se ven. Medido hoy: a
1440×900 asoman 17 px de «Aprobar»; a 1280×720 y a 1536×730, nada. Tampoco hay
atajos enseñados, y el aviso de la demostración sigue igual. Nuevo:
- F2.1, F2.2, F2.3, F2.4 y F2.8.
- **Las flechas son un atajo que nadie anuncia y que hoy es peligroso.** Están
  para el ordenador, pero no se enseñan en ningún sitio, y aprueban desde
  cualquier parte de la página (F2.2). Con protección y a la vista son una
  buena idea (pregunta P2.1).
- **En el móvil, los botones flotan sobre la tarjeta sin nada detrás.** Con
  votos o nota, «Pedir cambios» queda encima del nombre de quien votó y de su
  etiqueta; hay que saber que se puede desplazar para leerlo.
- **«Nada por revisar» ofrece la demostración a todo el mundo, siempre.** Tiene
  sentido mientras se enseña el feed al equipo; después será un enlace dorado
  permanente en una pantalla vacía.

**Prioridad.** Alta. Es la pantalla más nueva y la que el equipo aún no usa:
conviene que F2.2 y F2.3 estén cerrados antes de que la usen, porque aprobar
avisa a personas y no tiene «Deshacer». Y todo es barato: una línea en el
middleware, tres guardas en el teclado y un título.

**Hecho cuando:**
- [ ] `/revision` sin sesión contesta con una redirección a `/login`, y hay una prueba que compara las rutas del panel con la lista del middleware.
- [ ] F2.2 y F2.3 con su prueba (la de «¿cuenta esta tecla?», unitaria).
- [ ] El jugador es el título de la tarjeta, de la ventana de cambios y del zoom (F2.8).
- [ ] A 1280×720 y a 1440×900 se ven enteros «Pedir cambios» y «Aprobar» sin desplazar (o decidido otra cosa en P2.2).
- [ ] `grep -cE "rounded-(lg|2xl)|bg-black|backdrop-blur" "app/(dashboard)/revision/page.tsx" components/features/review/review-card.tsx components/features/review/review-zoom-dialog.tsx` a cero, salvo lo justificado por escrito.
- [ ] «Cambios» en un solo color; un solo relleno dorado en la pantalla.
- [ ] `revision/page.tsx` por debajo de 200 líneas; `resultMessage` y el teclado, en `lib/utils/review.ts` con prueba; los dos comentarios, corregidos.
- [ ] `reviewStatusLabel` y `tallyVotes`, borrados o en uso.
- [ ] Tipos, lint, pruebas y build pasan; capturas en los dos tamaños y los dos temas, en la demostración.

---

### Semana del equipo (capa 2)

**Archivos:** `/equipo` (221 líneas) y su `loading.tsx`, `team-skeleton.tsx`
(55); `use-team-data.ts` (88); `lib/utils/workload.ts` (con prueba) y
`lib/services/designs/weekly-load.ts`. Comparte `design-row.tsx`,
`ui/week-nav.tsx`, `ui/help-hint.tsx` y la ficha.

**Piezas viejas.**
- [Tabla 1][t1]: `button` → `LinkButton` (el «Invitar al equipo» de la
  pantalla vacía); `card` → `surface`; `user-avatar` → `Avatar` (36 px, que
  Mochi no tiene: 32 o 40); `animations` → muelles de Mochi (la entrada en
  cascada no tiene pieza); `skeleton` → `Skeleton`; `Hint` → `Tooltip` y
  `popover` → `Popover`, dentro de `week-nav` y `help-hint`; `collapse` →
  `Presence`, dentro de la fila común. Se quedan `dashboard-page`, `week-nav`
  y `help-hint`.
- [Tabla 2][t2]: tarjetas (**la tarjeta de cada persona no usa `Surface`**:
  copia sus clases a mano en un `motion.section`, `equipo/page.tsx:49`, y la
  pantalla vacía usa la `Card` antigua); botones (el antiguo y cuatro a mano: la
  cabecera de la tarjeta y los tres del navegador de semanas); insignias («Sobrecarga», una
  píldora a mano); animación (framer-motion).
- [Tabla 3][t3]: `/equipo` mono 2, tinte 1, xl+ 1, pulsa 1; `team-skeleton`
  xl+ 2, lg 3; `week-nav` tab. 1. Fuera de la tabla: la clase `tabular` una
  vez, dos textos a 10 y 11 px, y un tinte ámbar a mano
  (`bg-status-warning/15`).
- [Tabla 4][t4]: nada.
- Lo que Mochi no cubre: nada bloquea.

**Estructura.** No hay archivo grande. Qué rehacer:
- **La semana, a la dirección** (común): arregla F2.6.
- **El corte de la semana** (común): arregla F2.5.
- **La guarda de «solo mánager»**, fuera de la página (común): son un efecto y
  dos `return null` (`equipo/page.tsx:133-137` y `149-151`).
- **La cabecera de cada tarjeta es un botón que navega por código**
  (`router.push`, líneas 52-55 y 139-142). Es un enlace: como `<Link>` se
  puede abrir en otra pestaña, se precarga y el lector de pantalla lo anuncia
  como lo que es. El día 1 (§3.4) ya pedía «un enlace de verdad».
- **`DesignerPlate` hace las cuentas al pintar** (pendientes, carga,
  sobrecarga). Son tres líneas sobre funciones ya probadas: están bien ahí
  mientras exista la carga, y se van con el pendiente 17.
- **El esqueleto de carga dibuja la pantalla de antes:** el navegador de
  semanas como placa rectangular (`rounded-xl`) cuando ya es una píldora, y
  filas de una línea cuando ya son de dos.
- **La ficha**, al gancho común `useDesignSheet()` que pide la capa 1: aquí
  están sus dos estados y su `setTimeout`.
- **Está bien aunque sea de antes:** `use-team-data.ts` (SWR, una clave, sin
  efectos; el mismo gancho y la misma clave sirven a la página de la persona,
  que por eso abre al instante); `workload.ts`, con una sola regla y su
  prueba; `splitByDelivery`, la fila y el plegado, compartidos con Diseños; y
  la rejilla con `grid-cols-1`, que tiene su porqué en
  `.claude/rules/componentes-ui.md`. Cambiar de semana no parpadea: los datos
  anteriores se quedan hasta que llegan los nuevos (medido).

**Dirección visual y criterios.**
- **Las iniciales van en dorado y en letra de máquina** (`bg-primary/10`,
  `font-mono`): el acento en algo que no es una acción (pregunta 8 de la
  capa 1).
- **«4/10», «Sobrecarga» y su «?»** siguen (pendiente 17, pregunta 9 de la
  capa 1). «4/10» en letra de máquina y sin rótulo no dice qué mide.
- **El «+» dorado sale también aquí.** En Semana tiene más sentido que en
  Revisión, pero es el mismo botón en todas (pregunta P2.4).

**Experiencia de uso.** De [§3.4 del día 1](auditoria-ux-mochi-2026-12-01.md#34-semana-del-equipo)
la fase D hizo casi todo: el jugador en cada fila, los entregados plegados, la
flecha visible y las tarjetas alineadas arriba. En el móvil el nombre tiene
182 px y se cortan 2 de 48 (frente a F1.7 de la capa 1, aquí cabe). Siguen
abiertos la carga y, en el móvil, la fila por persona: hoy la página mide
3.615 px para cuatro personas, algo más de cuatro pantallas. Nuevo:
- F2.5 y F2.6.
- **Desde Semana no se puede hacer nada con un diseño salvo abrirlo.** Para
  quien reparte, lo natural aquí es mover una pieza de una persona a otra; hoy
  son tres pasos por la ficha.
- **No hay sitio para lo que está sin asignar** (visto en el código): Inicio
  avisa de que hay diseños sin asignar y Semana, que es donde se ve el
  reparto, no los enseña (pregunta P2.10).
- **Dos nombres para la misma sección:** el menú y el título dicen «Semana»;
  el botón de volver, la dirección y la pantalla vacía dicen «Equipo». El plan
  pedía uno solo y sigue abierto (pregunta P2.11).

**Prioridad.** Media. La ve sobre todo el mánager, lo que queda es mecánico y
la limpieza de fondo espera a la decisión de la carga. F2.6 y F2.5 se arreglan
con lo común.

**Hecho cuando:**
- [ ] `grep -nE "from ['\"]@/components/ui/(button|card|user-avatar|animations|skeleton|tooltip|popover)['\"]" "app/(dashboard)/equipo/page.tsx" components/skeletons/team-skeleton.tsx components/ui/week-nav.tsx components/ui/help-hint.tsx` no da nada (o solo `animations`, con el porqué).
- [ ] Sus filas de la tabla 3 a cero, sin `tabular` y sin letra de 10 px.
- [ ] La tarjeta de cada persona es `Surface`; su cabecera, un enlace.
- [ ] La semana va en la dirección: F2.6 con su prueba de navegador.
- [ ] F2.5 con su prueba (unitaria, sobre la función del corte de semana).
- [ ] La guarda de mánager, fuera de la página.
- [ ] El esqueleto dibuja la pantalla de hoy.
- [ ] La carga, quitada o anotada la decisión (pendiente 17).
- [ ] Tipos, lint, pruebas y build pasan; capturas en los dos tamaños y los dos temas.

---

### Página de un diseñador (capa 2)

**Archivos:** `/equipo/[id]` (229 líneas) y su `loading.tsx`,
`designer-detail-skeleton.tsx` (90); `use-team-data.ts`. Comparte la fila, el
navegador de semanas y la ficha.

**Piezas viejas.**
- [Tabla 1][t1]: `button` → `LinkButton` («← Equipo» y «Volver al equipo»; el
  primero es transparente, variante que Mochi no tiene: iría como `surface`
  pequeño); `card` → `surface` (dos usos); `user-avatar` → `Avatar` (40 px,
  que Mochi tiene); `skeleton` → `Skeleton`. Se quedan `surface`, `eyebrow`,
  `dashboard-page` y `week-nav`.
- [Tabla 2][t2]: tarjetas (**`Card` y `Surface` a la vez**: la lista va en
  `Surface` y los dos vacíos en `Card`, de esquinas de 10 px); botones (el
  antiguo).
- [Tabla 3][t3]: `/equipo/[id]` mono 4, tinte 1; `designer-detail-skeleton`
  xl+ 1, lg 5. Fuera de la tabla: la clase `tabular` cuatro veces, y dos
  cifras en color (verde en «Entregados», ámbar en la carga).
- [Tabla 4][t4]: nada.
- Lo que Mochi no cubre: la cifra grande (como en Inicio: se queda una sola,
  de la app).

**Estructura.** Antes de partirla hay que decidir si la página se queda
(pregunta P2.12): hoy es la tarjeta de Semana a pantalla completa con tres
cifras encima. No añade ninguna acción, y Diseños ya filtra por diseñador y por
semana. Si se queda:
- **La semana y la guarda de mánager**, a lo común (aquí la semana ya va en la
  dirección: es el modelo).
- **El avatar, fuera del `<h1>`** (F2.7): al lado del título, no dentro.
- **El esqueleto es el de la pantalla anterior a la fase D:** tarjetas
  compactas con su «⋯», y secciones «Pendientes» y «Entregados». La página ya
  es una sola tarjeta con filas. Su comentario dice «Asignados · Pendientes ·
  Entregados» y las cifras son otras.
- **Tres cifras escritas a mano**, casi iguales entre sí (líneas 144-169): la
  tarjeta de cifra única que pide la capa 1 para Inicio sirve aquí.
- **Está bien:** leer la semana de la dirección con cuidado (`parseWeekParam`
  no se rompe con un valor raro); reutilizar los datos de Semana en vez de
  pedir otros; y las mismas filas que en Semana y Diseños.

**Dirección visual y criterios.**
- **La semana sale dos veces** en la cabecera: en el subtítulo («Diseños
  asignados · 30 de nov - 6 de dic») y en el navegador de semanas, uno encima
  de otro en el móvil (criterio 3).
- **Dos enlaces para volver** cuando la persona no existe: «← Equipo» arriba y
  «Volver al equipo» en el centro.
- **La cabecera se come el móvil:** título, subtítulo, «← Equipo» y el
  navegador son cuatro filas (unos 200 px) antes de la primera cifra.
- **El ancho salta al entrar:** Semana usa todo el ancho y esta página se
  estrecha a 896 px.
- **«290 %» y «29/10»**: la carga, en ámbar, en letra de máquina y sin
  explicación (pendiente 17).

**Experiencia de uso.** De [§3.5 del día 1](auditoria-ux-mochi-2026-12-01.md#35-página-de-un-diseñador)
la fase D hizo las mismas filas que en Semana, sin la etiqueta repetida, y tres
cifras: la página de quien más tiene mide hoy 2.085 px con 29 pendientes (el
día 1, 5.800 con 33). Sigue abierto reasignar desde la fila. Nuevo:
- F2.6 y F2.7.
- **La página no deja hacer nada que no deje Semana**: ni reasignar varias
  piezas, ni ver otra semana de un vistazo, ni comparar. Es una pantalla más
  que mantener para enseñar la misma lista más larga.

**Prioridad.** Baja, hasta que se conteste P2.12. Si se queda, es media y casi
todo sale gratis de lo común y de Semana.

**Hecho cuando:**
- [ ] Decisión tomada (P2.12).
- [ ] Si se quita: no existen `app/(dashboard)/equipo/[id]/` ni `designer-detail-skeleton.tsx`, `grep -rn "DesignerDetailSkeleton" app components` no da nada, y Semana lleva a Diseños con la persona y la semana puestas.
- [ ] Si se queda: `grep -nE "from ['\"]@/components/ui/(button|card|user-avatar|skeleton)['\"]" "app/(dashboard)/equipo/[id]/page.tsx" components/skeletons/designer-detail-skeleton.tsx` no da nada; sus filas de la tabla 3 a cero y sin `tabular`; F2.7 arreglado; una sola mención de la semana y un solo enlace de vuelta; el esqueleto dibuja la pantalla de hoy.
- [ ] Tipos, lint, pruebas y build pasan; capturas en los dos tamaños y los dos temas, con una persona con foto y otra sin ella.

---

### Armazón · estructura, cabecera y navegación (capa 2)

**Archivos:** `app/(dashboard)/layout.tsx` (17 líneas), `layout/app-layout.tsx`
(75), `department-gate.tsx` (29), `header.tsx` (94),
`page-title-context.tsx` (37), `app-sidebar.tsx` (383),
`mobile-tab-bar.tsx` (221), `dev-view-switch.tsx` (54), `ph-sport-mark.tsx`
(25); `ui/dashboard-page.tsx` (53), `page-container.tsx` (49),
`page-header.tsx` (82), `page-transition.tsx` (104);
`lib/utils/navigation.ts` y `lib/ui/section-label.ts` (con prueba);
`app/layout.tsx` (123) y `middleware.ts`. Hay tres pruebas de navegador que lo
tocan: el arranque sin sesión (`e2e/arranque.spec.ts`), la cabecera del móvil
(`cabecera.spec.ts`) y el título de cada página (`titulos.spec.ts`).

**Piezas viejas.**
- [Tabla 1][t1]: `tooltip` → `Tooltip` (los rótulos de la barra plegada; con
  eso sobra el proveedor de `app/layout.tsx`); `animations` → muelles de Mochi
  (cuatro archivos). **La barra lateral y la de abajo no tienen pieza en
  Mochi:** las trae la 0.5.0, que no ha salido (pregunta P2.9). Se quedan
  `dashboard-page`, `page-container`, `page-header` y `page-transition`.
- [Tabla 2][t2]: botones (tres escritos a mano: plegar, el «+» y el de la
  vista Creativo o Agentes, que se pinta dos veces; ninguno de pieza); pestañas y
  conmutadores (**el selector Creativo o Agentes es un cuarto conmutador hecho
  a mano**, `dev-view-switch.tsx`, cuando Ajustes ya usa el `SegmentedControl`
  de Mochi para lo mismo); animación (framer-motion en cuatro archivos, y dos
  entradas de página apiladas: la de `<main>`, en CSS, y la de
  `PageTransition`).
- [Tabla 3][t3]: `app-layout` lg 1, pulsa 1, sombra 1 (las tres en el enlace
  de «saltar al contenido»); `dev-view-switch` tinte 2, lg 1, pulsa 1. La
  barra lateral, la de abajo y la cabecera, cero. Fuera de la tabla: el filo
  de la burbuja va con un negro fijo (`border-black/[0.06]`, dos veces); la
  letra de la barra de abajo va a 11 px (el día 1 pedía 12 o 13).
- [Tabla 4][t4]: en `app-sidebar.tsx`, `onItemClick`, `showToggle` y
  `defaultExpanded` (propiedades que nadie pasa) e `isItemActive` (exportada
  de más); en `page-transition.tsx`, la variante `fade`, `speed` y
  `transition` (solo se usa `fadeSlide`).
- Lo que Mochi no cubre y bloquea: la barra lateral y la píldora inferior
  (0.5.0).

**Estructura.** [Tabla 5][t5]: `app-sidebar.tsx`, 383 líneas. Qué es de la
etapa de aprendizaje y merece rehacerse:
- **`app-sidebar.tsx` son cuatro cosas en un archivo:** el estado de la barra
  (contexto, cookie, atajo y tamaño de pantalla), la lista de secciones, la
  marca y las filas. **La barra de abajo importa la lista de secciones desde
  el archivo de la barra lateral** (`mobile-tab-bar.tsx:40`). La lista va a
  `lib/` junto a `navigation.ts`; el estado, a su archivo.
- **Restos de una barra lateral para el móvil que ya no existe:**
  `SidebarBody` se llama «cuerpo compartido (mobile + desktop)» y tiene un
  solo uso; el proveedor mide si es móvil con su propio `matchMedia` y su
  propio corte (`MOBILE_MAX = 767`), cuando `use-is-mobile.ts` se presenta
  como «única fuente de verdad del corte móvil». Es la tercera copia (la
  segunda es el calendario, capa 1).
- **La preferencia de plegado se lee tarde** (F2.9). El `layout` del panel es
  de servidor y puede leer la cookie y pasarla: para eso está `defaultExpanded`.
- **La barra de abajo sabe demasiado:** monta la ventana de Crear diseños (la
  cuarta copia que cuenta la capa 1), decide quién puede crear y lanza un
  evento global para el alta de jugador del campograma. La acción del «+»
  debería venir de la pantalla (o de la tabla de rutas), no estar escrita
  dentro de la barra.
- **Tres maneras de enseñar «cargando»** en la misma página: el `loading.tsx`
  de la ruta, el `skeleton` de `DashboardPage` y, en dos páginas, un
  `Suspense` (con el esqueleto en Revisión y vacío en la página de un
  diseñador). Y un indicador girando hecho a mano mientras se resuelve la
  sesión (`app-layout.tsx:30`).
- **Quién entra dónde** (común): F2.1 y los tres efectos.
- **Está bien aunque sea antiguo, y no hay que rehacerlo por inercia:**
  - La cabecera pegada con margen negativo, su fondo al 99 % y al 2 %, y el
    relleno acoplado al fundido de la barra de abajo. Todo tiene su porqué en
    `.claude/rules/cabecera-y-pwa.md` y salió de medir en un iPhone. Lo único
    que hay que hacerle es sacar los números a variables (común).
  - La pastilla de la barra de abajo con su propio desplazamiento (el
    comentario explica el fallo de la diagonal que evita) y el adelantarse al
    toque.
  - `navigation.ts` y `section-label.ts`: puras, pequeñas y con prueba.
  - `DepartmentGate`: un solo sitio para los departamentos, con su porqué.
  - El título grande que le pasa el testigo a la cabecera
    (`page-title-context.tsx` y `page-header.tsx`): 37 líneas, sin trucos.
  - La sesión resuelta en el servidor y el `useHydrated` que evita el salto.
  - El enlace de saltar al contenido.
  - `ViewAsProvider` (233 líneas): largo, pero es un disfraz de solo pantalla
    bien acotado y comentado.

**Dirección visual y criterios.** La fase B hizo lo que eligió Mario: placa y
píldora blancas con filo y sombra, burbuja levantada, icono en el acento hondo
y etiqueta en negrita, y el «+» en dorado. Lo que no la sigue:
- **El selector Creativo o Agentes** va en tinte dorado con borde dorado y
  esquinas de 8 px, en el mejor sitio de la barra. Es rectangular, usa el
  dorado sin ser una acción y solo lo ve la cuenta de desarrollador. El plan
  lo mandaba al menú de perfil (pregunta P2.6).
- **El «+» sale en todas las pantallas de creativo**, también en Revisión,
  Ajustes y Ayuda (medido). El plan: «solo donde se crea» (pregunta P2.4).
- **La barra de desplazamiento va en dorado** (`globals.css`).
- **«Contraer» es una fila más de la barra**, con su palabra; el plan lo
  quería como botón de icono con su atajo.
- **Los rótulos al pasar el ratón** por la barra plegada son los antiguos.

**Experiencia de uso.** De [§3.1 del día 1](auditoria-ux-mochi-2026-12-01.md#31-armazón-barra-lateral-cabecera-barra-de-abajo-perfil-y-campana)
la fase B arregló el contraste de la sección activa (1.1). **Sigue abierto casi
todo lo demás:** la cabecera del ordenador repite el nombre de la sección y
gasta una franja de 48 px para dos botones (decisión 4 del plan, sin tomar:
pregunta P2.5); Ayuda y Ajustes siguen dos veces; el cambio de vista sigue
arriba; la letra de la barra de abajo, a 11 px. Nuevo:
- F2.1 y F2.9.
- **En Ajustes y en Ayuda, en el móvil, no hay ninguna pestaña marcada** (es
  el arreglo del día 1, y es correcto), pero tampoco hay nada que diga dónde
  estás ni cómo se llegó: se entra por el menú del avatar y se sale tocando
  una pestaña.

**Prioridad.** Media. Es lo que más se ve, pero la pieza de Mochi no existe:
rehacer ahora la barra lateral o la de abajo sería hacerlo dos veces. Lo que
toca ahora es lo que no depende de Mochi: F2.1, F2.9, la lista de secciones
fuera del archivo de la barra, las variables de altura y las decisiones P2.4 a
P2.6.

**Hecho cuando:**
- [ ] F2.1 cerrado con su prueba; los tres efectos de «solo mánager», quitados.
- [ ] F2.9: recargar con la barra plegada no la mueve (medido el ancho en el primer pintado).
- [ ] `app-sidebar.tsx` por debajo de 250 líneas; la lista de secciones, en `lib/`; un solo corte de móvil (`grep -rn "matchMedia" app components lib` solo da `use-is-mobile.ts` y lo justificado).
- [ ] `grep -nE "from ['\"]@/components/ui/tooltip['\"]" components/layout/*.tsx app/layout.tsx` no da nada.
- [ ] Las propiedades sin uso de `app-sidebar.tsx` y de `page-transition.tsx`, borradas.
- [ ] La altura de la barra de abajo y su hueco, en variables; `grep -rnE "safe-area-inset-bottom\)\+[0-9.]+rem" app components` solo da su definición.
- [ ] Una sola entrada de página y una sola manera de enseñar «cargando».
- [ ] P2.4, P2.5, P2.6 y P2.9, contestadas y aplicadas o anotadas.
- [ ] Tipos, lint, pruebas (también las tres de navegador) y build pasan; capturas en los dos tamaños y los dos temas, con la barra desplegada y plegada. **Y mirado en el iPhone de Mario**, que es donde falla lo que el ordenador no enseña.

---

### Armazón · perfil, campana y «Viendo como…» (capa 2)

**Archivos:** `layout/user-menu.tsx` (318 líneas),
`notifications-dropdown.tsx` (251), `view-as-pill.tsx` (64);
`use-notifications.ts` (169), `lib/utils/group-notifications.ts` (con prueba),
`lib/auth/view-as-context.tsx`; y las piezas antiguas que solo sostienen esto:
`ui/dropdown-menu.tsx`, `ui/scroll-area.tsx`, `ui/loader.tsx` y, en parte,
`ui/dialog.tsx` y `ui/confirm-dialog.tsx`.

**Piezas viejas.** Es la zona con más resto de toda la capa.
- [Tabla 1][t1]: `dropdown-menu` → `Popover` (los dos); `dialog` → sobra (el
  `Popover` de Mochi ya es hoja en el móvil); `confirm-dialog` → `Dialog` con
  `role="alertdialog"` (cerrar sesión y borrar todos los avisos); `button` →
  `Button` solo icono (la campana); `tooltip` → `Tooltip`; `loader` →
  `Skeleton` o `Spinner`; `scroll-area` → sobra; `user-avatar` → `Avatar` (32
  y 48 px: el primero lo tiene Mochi, el segundo no); `animations` → muelles.
  Se queda `row`.
- [Tabla 2][t2]: menús (el antiguo y Radix usado directamente en el mismo
  archivo); ventanas (la hoja antigua, con su velo oscuro y desenfocado, a un
  toque de las hojas de Mochi de Revisión y de la ficha, con velo claro: se
  ven las dos en la misma sesión); confirmaciones; botones (**ocho escritos a mano**
  entre los tres archivos: «Leído», «Borrar», el filtro, la papelera, el
  avatar, las filas de la hoja del perfil y las dos píldoras; además, la fila
  de cada aviso es un `div` haciendo de botón); pestañas y conmutadores (**«Todo / No leídas» es un quinto
  conmutador a mano**); insignias (cuatro píldoras a mano: el rol, dos veces,
  y las dos de «Viendo como…» y «Rol de prueba»); avatares; animación.
- [Tabla 3][t3]: `notifications-dropdown` tinte 3, lg 4, pulsa 4, sombra 1;
  `user-menu` tinte 4, lg 2, sombra 1; `ui/dropdown-menu` lg 6, sombra 2. Fuera
  de la tabla: once textos a 10 y 11 px; tintes a mano de rojo, azul y ámbar
  (`bg-destructive/10`, `bg-role-designer/15`, `bg-status-warning/15`); y el
  punto de la campana en el dorado claro (`bg-primary`), el que la fase A
  retiró de todo lo que va sobre blanco.
- [Tabla 4][t4]: `trailing` en `SheetRow` (`user-menu.tsx:289`) y `refresh` en
  `use-notifications.ts`: nadie los usa. Con el cambio a `Popover` caen
  enteros `dropdown-menu.tsx` (con sus nueve subpiezas sin uso), `scroll-area`
  y `loader`.
- Lo que Mochi no cubre: la lista de avisos (el día 1, §4.8, ya la pedía).
  No bloquea: el `Popover` admite contenido propio.

**Estructura.** [Tabla 5][t5]: `user-menu.tsx`, 318 líneas.
- **Los dos menús están escritos dos veces** (común): con `Popover` queda una
  lista de filas y el archivo baja a menos de la mitad. Con ello se va la
  medida a mano de la altura del menú (`user-menu.tsx:42-57`), que existe solo
  para animar el desplegable antiguo, y F2.10 desaparece porque ya no hay menú
  de Radix.
- **`use-notifications.ts` es el único gancho de datos de la capa que no usa
  SWR**: estados y efectos a mano, «cargando» en cada refresco, errores que no
  se miran (F2.11) y dos `user!`. Pasa a SWR como los demás (una clave para la
  lista, otra para la cuenta), con el canal en tiempo real revalidando y las
  cuatro acciones como cambios optimistas que vuelven atrás si fallan, que es
  lo que ya hace Revisión.
- **Cerrar sesión espera un segundo fijo** antes de ir a `/login`
  (`user-menu.tsx:62`), con un velo de cristal encima (`logout-overlay.tsx`).
- **Un comentario copiado donde no toca:** «En móvil no hay barra lateral, así
  que esta es la única puerta a la ayuda» está también en el menú del
  ordenador (`user-menu.tsx:252`), donde sí hay barra lateral y Ayuda sale dos
  veces.
- **Está bien:** `group-notifications.ts` (pura, con prueba); que abrir la
  campana no marque nada como leído; que el menú enseñe la identidad real
  aunque se esté viendo como otra persona; cerrar la hoja antes de navegar; y
  que la píldora de «Viendo como…» exista y se quite de un toque, porque es un
  estado fácil de olvidar.

**Dirección visual y criterios.**
- **Son rectángulos de 8 px** entre tarjetas de 32 y píldoras: lo más antiguo
  que queda a la vista en el armazón.
- **El dorado está repartido por toda la campana:** «Leído», el filtro
  elegido, el fondo de cada aviso sin leer y el icono de las asignaciones.
  Ninguno es la acción de la pantalla.
- **Rojo para lo que no va mal:** «Borrar» y una papelera roja en cada aviso.
  El plan reserva el rojo para errores, cambios pedidos y borrar; aquí puede
  haber hasta 30 papeleras rojas a la vez en el móvil, una por aviso.
- **Criterio 3 (cada cosa en un solo sitio):** en el ordenador, Ajustes y Ayuda
  están en la barra lateral y en el menú del avatar; Miembros, que es una
  pestaña de Ajustes, sale como si fuera otra sección (pregunta P2.6).
- **Criterio 2 (no confirmar lo que se deshace):** cerrar sesión pregunta
  siempre, con el logo en grande (pregunta P2.7).
- **El rol va en mayúsculas espaciadas de 10 px** y se parte en dos líneas
  («DESARROLLADOR · ACCESO MAESTRO»); el día 1 pedía texto llano.

**Experiencia de uso.** De [§3.1 del día 1](auditoria-ux-mochi-2026-12-01.md#31-armazón-barra-lateral-cabecera-barra-de-abajo-perfil-y-campana)
y [§1.8](auditoria-ux-mochi-2026-12-01.md#18-lo-que-solo-aparece-al-pasar-el-ratón)
no se ha hecho nada: el plan lo dejó en «Queda fuera». La campana vacía sigue
siendo un panel de 438 px (medido); el filtro sigue; la papelera sigue
apareciendo solo al pasar el ratón en el ordenador (medido: opacidad 0); y
«Cerrar Sesión» sigue con mayúscula en el ordenador y sin ella en el móvil.
Nuevo:
- F2.10, F2.11, F2.13 y F2.14.
- **En el móvil la campana ocupa el 85 % de la pantalla aunque haya un solo
  aviso** (`notifications-dropdown.tsx:215`).
- **El botón de cerrar de las ventanas antiguas se llama «Close»** para el
  lector de pantalla (`ui/dialog.tsx:177`): inglés.
- **«Leído» marca todos como leídos** y no lo dice: al lado de «Borrar», que
  sí pregunta, parece que actúa sobre uno.

**Prioridad.** Alta dentro del armazón. Tiene dos fallos de los que afectan a
cualquiera (F2.10 y F2.11), nada espera a Mochi (`Popover` y `Dialog` ya
existen) y de aquí cae una pieza antigua entera.

**Hecho cuando:**
- [ ] `grep -nE "from ['\"]@/components/ui/(dropdown-menu|dialog|confirm-dialog|button|tooltip|loader|scroll-area|user-avatar)['\"]|radix-ui" components/layout/user-menu.tsx components/layout/notifications-dropdown.tsx components/layout/view-as-pill.tsx` no da nada.
- [ ] `components/ui/dropdown-menu.tsx`, `scroll-area.tsx` y `loader.tsx`, borrados.
- [ ] Sus filas de la tabla 3 a cero; sin letra de 10 px; el punto de la campana, quieto con «reducir movimiento» (F2.14).
- [ ] Una sola pieza para el móvil y el ordenador en cada menú; `user-menu.tsx` por debajo de 200 líneas.
- [ ] F2.10: con el teclado se llega a cada aviso y a cada acción (prueba de navegador con avisos inventados).
- [ ] F2.11: `use-notifications.ts` sobre SWR, con las cuatro acciones probadas con la petición cortada.
- [ ] F2.13: la píldora no pisa el título a 390.
- [ ] P2.6, P2.7 y P2.8, contestadas y aplicadas.
- [ ] Tipos, lint, pruebas y build pasan; capturas en los dos tamaños y los dos temas, con avisos inventados y sin ninguno.

---

### Armazón · aviso de instalar y avisos emergentes (capa 2)

**Archivos:** `pwa/install-prompt.tsx` (155 líneas),
`service-worker-register.tsx` (31), `ui/sonner.tsx` (46), `ui/logout-overlay.tsx`
(22), `app/layout.tsx` (donde se montan) y `app/manifest.ts`.

**Piezas viejas.**
- [Tabla 1][t1]: `button` → `Button` («Instalar» y «Ahora no», que es
  transparente: iría como `surface`); `animations` → muelles; `sonner` se
  queda (1b): el `Toaster` de Mochi no distingue error de éxito, no tiene
  descripción ni id propio y guarda un solo aviso.
- [Tabla 2][t2]: avisos emergentes (sonner; tres llamadas en esta capa);
  botones (el antiguo, y la X del aviso de instalar, a mano); ventanas (el
  aviso de instalar se declara `role="dialog"` sin serlo: no retiene el foco
  ni se cierra con Esc, y confunde a las pruebas, como ya avisa
  `.claude/rules/pruebas-navegador.md`).
- [Tabla 3][t3]: `install-prompt` tinte 1 (el que no se pinta: F2.15), xl+ 2,
  lg 1, pulsa 1; `ui/sonner` xl+ 1, sombra 1; `ui/logout-overlay` glass 1.
  Fuera de la tabla: dos colores fijos que ya no casan (`#f9f8f5` en
  `app/layout.tsx:38` y `#121317` en el manifiesto).
- [Tabla 4][t4]: nada.
- Lo que Mochi no cubre: el aviso emergente con tono de error. Pedido a Mochi
  o se queda sonner.

**Estructura.** Archivos pequeños; el problema es dónde caen, no cómo están
escritos.
- **Los estilos de `sonner.tsx` no mandan.** Medido en un aviso de éxito: radio
  de 8 px (el archivo pide 12) y letra casi negra (el archivo pide el verde de
  éxito). Las clases del archivo pierden contra los estilos propios de la
  librería, así que lo que se ve es sonner casi de fábrica. O se le quitan sus
  estilos (`unstyled`) y se viste entero, o se borra lo que no pinta.
- **Un comentario que promete lo que no hace:** «Los errores hay que poder
  leerlos con calma; el resto se va solo» está sobre una duración única de 5
  segundos para todos (`sonner.tsx:27-28`).
- **Está bien:** montar el `Toaster` en la raíz (su comentario cuenta que
  estuvo sin montar y nadie vio un aviso); cómo distingue el aviso de instalar
  entre Chrome y Safari y que recuerde que se cerró; y el registro del service
  worker.

**Dirección visual y criterios.**
- **El aviso de instalar** es una tarjeta de 16 px de radio con botones
  rectangulares: ni el radio de tarjeta de Mochi (32) ni píldoras.
- **Los avisos emergentes** son cajas de 8 px con la X colgada fuera de la
  esquina; en Mochi son píldoras.
- **El velo de cerrar sesión** es el último cristal carbón de la app
  (`glass-panel`), con el logo latiendo.

**Experiencia de uso.** El día 1 no miró el aviso de instalar ni dónde caen
los avisos emergentes (solo los nombra en 1.2). Nuevo:
- F2.4, F2.12 y F2.15.
- **El aviso de instalar sale en la primera pantalla, a quien sea y encima de
  lo que haya.** En Semana tapa una fila; en Revisión, la acción entera. En un
  iPhone no tiene «Ahora no»: solo una X de 24×24 px, por debajo de los 44 del
  resto de la app (pregunta P2.3).
- **En el móvil, cada aviso tapa la cabecera 5 segundos** (F2.12). Arriba se
  puso para esquivar la barra de abajo; el sitio natural es justo encima de
  ella, que es donde ya se colocan los botones de Revisión.
- **Los avisos se apilan:** mantener una flecha en Revisión dejó nueve a la
  vez. Es síntoma de F2.3, pero cualquier ráfaga hará lo mismo.

**Prioridad.** Media. F2.4 es grave pero solo le pasa a quien entra por Safari
sin instalar, una vez; F2.12 le pasa a todos en el móvil, a todas horas, y se
arregla cambiando dónde cae el aviso.

**Hecho cuando:**
- [ ] F2.4: con el aviso de instalar a la vista, a 390, se pueden tocar los botones de Revisión y la última fila de Semana (o el aviso ya no sale ahí: P2.3).
- [ ] F2.12: con un aviso emergente a la vista, a 390, se pueden tocar la campana y el avatar.
- [ ] F2.15: el icono tiene su fondo, o no lo lleva.
- [ ] `grep -nE "from ['\"]@/components/ui/button['\"]" components/pwa/install-prompt.tsx` no da nada; sus filas de la tabla 3 a cero.
- [ ] `sonner.tsx` pinta lo que dice (medido el radio y el color de un aviso de éxito y de uno de error), y su comentario dice la verdad.
- [ ] `theme-color` y el manifiesto, con los colores de hoy.
- [ ] El aviso de instalar no se declara `dialog` si no lo es.
- [ ] Tipos, lint, pruebas y build pasan; capturas a 390 y a 1440, en claro y en oscuro, con el aviso de instalar y con un aviso emergente.

---

### Preguntas para Mario (capa 2)

- **P2.1 · Las flechas en Revisión.** ¿Se quedan como atajo (→ aprueba, ←
  pide cambios), protegidas y enseñadas en pantalla, o se quitan? Hoy aprueban
  desde cualquier sitio (F2.2 y F2.3). Recomendado: se quedan, protegidas y a
  la vista.
- **P2.2 · Revisión en un portátil.** Los botones no se ven sin desplazar.
  ¿Imagen a la izquierda con los datos y los botones a la derecha, o la imagen
  más baja para que quepa todo? Es la propuesta del día 1 (§3.10), sin decidir.
- **P2.3 · El aviso «Instala PHSPORT».** ¿Sigue saliendo solo, en la primera
  pantalla, o pasa a un sitio fijo (Ajustes, o una línea en Inicio)? Hoy tapa
  los botones de Revisión (F2.4).
- **P2.4 · El «+» de la barra de abajo.** El plan dice «solo donde se crea».
  Hoy sale también en Revisión, Ajustes y Ayuda. ¿En cuáles se queda?
- **P2.5 · La cabecera del ordenador.** Es la decisión 4 del plan, sin tomar:
  ¿se quita la franja que repite el nombre de la sección, y la campana y el
  avatar pasan a la barra lateral?
- **P2.6 · Lo repetido en el ordenador.** ¿Ajustes, Miembros y Ayuda salen del
  menú del avatar (ya están en la barra lateral), y el selector Creativo o
  Agentes pasa de la barra lateral a ese menú, como proponía el plan?
- **P2.7 · Cerrar sesión.** ¿Sigue preguntando «¿Cerrar sesión?» o se hace al
  momento? Volver a entrar es un paso.
- **P2.8 · La campana.** ¿Vale lo del plan tal cual: «Marcar leídas» a la
  vista, «Borrar todas» en un «⋯», sin el filtro «Todo / No leídas», y vacía en
  una línea?
- **P2.9 · La barra lateral y la de abajo.** ¿Se espera a Mochi 0.5.0, que
  trae las dos piezas, o se dan por cerradas como están, hechas en la app?
  Recomendado: esperar y, mientras, arreglar solo lo que no depende de Mochi.
- **P2.10 · Los diseños sin asignar en Semana.** Hoy no salen. ¿Una tarjeta
  «Sin asignar» al principio, que es donde se ve el reparto?
- **P2.11 · El nombre de la sección.** «Semana» en el menú y en el título;
  «Equipo» en el botón de volver y en la dirección. ¿«Semana» en todo?
- **P2.12 · La página de un diseñador.** ¿Se queda, o Semana lleva a Diseños
  con esa persona y esa semana ya filtradas? Hoy enseña la misma lista que su
  tarjeta de Semana, más larga, con tres cifras encima.

Y dos de la capa 1 que también deciden aquí: la **8** (el dorado en iniciales,
enlaces y «Leído») y la **9** (la carga: «4/10», «Sobrecarga» y «290 %»).

### Notas para la capa Final

- **Lo más rentable de esta capa tampoco es de ninguna pantalla:** la tabla de
  rutas (F2.1 y los tres efectos), la semana en la dirección y su corte (F2.5
  y F2.6), las variables de la barra de abajo (F2.4) y el paso de perfil y
  campana a `Popover` (F2.10, y cae `dropdown-menu`).
- **Orden que sale de aquí:** primero lo que puede hacer daño sin que nadie lo
  note (F2.1, F2.2 y F2.3, antes de que el equipo use el feed); después perfil
  y campana, que no esperan a Mochi; después Semana, con lo común; y la barra
  lateral y la de abajo, cuando llegue la 0.5.0.
- **El armazón hay que mirarlo en un iPhone antes de darlo por bueno.** Nada
  de lo que avisa `.claude/rules/cabecera-y-pwa.md` se pudo ver aquí, y casi
  todo lo que esta capa propone mover (el aviso emergente, las alturas, la
  píldora) cae en esa zona.
- **Para medir sin escribir:** la demostración de Revisión y los avisos
  inventados sirven para repetir F2.2, F2.3, F2.4, F2.10, F2.11 y F2.12 tras
  cada arreglo.

---

## Capa 3 · Ajustes, Ayuda y acceso

> **Hecha el 2026-12-02**, sobre el commit `da22a45` de `preview`.
>
> **Pantallas:** Ajustes · General, Ajustes · Miembros (con la ventana de cada
> persona y la de invitar), Ayuda, y el acceso: login, recuperar y cambiar
> contraseña, invitación y la página sin conexión.
>
> **Cómo se miró.** Leyendo el código entero de las cuatro (unas 3.000 líneas) y
> cargando la app de verdad: la copia de producción en local del puerto 3100, con
> el motor de Chrome, en 390×844 y 1440×900, en claro y en oscuro. Ajustes,
> Miembros y Ayuda, con la sesión guardada de las pruebas de navegador; el
> acceso, en un navegador sin sesión.
> - **Sin escribir en la base.** Se cortó toda petición que no fuera una lectura,
>   salvo el refresco de sesión y cuatro funciones de consulta. En Ajustes y
>   Miembros se tocaron un interruptor y dos campos de nombre **con las
>   escrituras cortadas**: salieron seis intentos de guardar y los seis se
>   quedaron en el navegador (tres en el perfil propio y tres, por repetir la
>   prueba, en el de un miembro). Al terminar se leyó la base: el último cambio
>   en un perfil es del día anterior y las invitaciones siguen siendo 9. No se
>   pulsó «Probar como rol», no se creó ninguna invitación, no se
>   confirmó ningún cambio de rol ni ninguna eliminación, y no se envió ningún
>   formulario de acceso.
> - **La invitación** se abrió con un token inventado, para ver el estado de
>   error. **La página sin conexión** se vio de dos maneras: abierta a mano y
>   cortando la red con el service worker en marcha.
> - **Dos fallos (F3.1 y F3.2) salen de la base**, no de la pantalla: se leyeron
>   la restricción de la tabla de avisos, las tareas programadas y su registro,
>   en solo lectura.
> - Las capturas (65) no están en el repositorio.
>
> **Lo que no se pudo comprobar:** un iPhone de verdad y el motor de Safari; un
> lector de pantalla de verdad; iniciar sesión, recuperar la contraseña, crear
> una cuenta con invitación, invitar, cambiar un rol, eliminar a alguien y subir
> una foto (todo escribe); la cara de un agente en Ayuda y en Ajustes (haría
> falta «Probar como rol», que escribe: se valoró por el código); y el
> interruptor del push, porque la copia local no tiene configuradas las claves
> del push y enseña «aún no están configuradas en este entorno».
>
> **No repite** la auditoría del día 1
> ([`auditoria-ux-mochi-2026-12-01.md`](auditoria-ux-mochi-2026-12-01.md)), que
> dejó fuera el inicio de sesión: cada ficha enlaza su apartado y dice qué quedó
> hecho con las cinco fases y qué sigue abierto.
>
> **El repositorio es público:** aquí no hay nombres de personas ni correos. Los
> nombres de rol sí aparecen, porque no son de nadie.

Las tablas de la capa 0 se citan así: [tabla 1][t1] (piezas), [tabla 2][t2]
(duplicados), [tabla 3][t3] (restos visuales), [tabla 4][t4] (sin uso) y
[tabla 5][t5] (archivos grandes).


### Cuánto Mochi hay hoy en estas pantallas

La misma cuenta que la capa 1 (controles que se pulsan o se rellenan dentro de
la página, en escritorio; son de Mochi los que llevan una clase `mochi-…`):

| Pantalla | Día 1 | Hoy | Cuáles |
|---|---|---|---|
| Ajustes · General | 0 | 5 de 22 | Los dos controles segmentados (tema y vista) |
| Ajustes · Miembros (lista) | 0 | 0 de 11 | — |
| Ventana de una persona, invitar y sus preguntas | — | 0 | — |
| Ayuda | 0 | 0 de 1 | — |
| Login | — | 0 de 5 | — |
| Invitación (error) y sin conexión | — | 0 de 1 cada una | — |

La fase E cambió la forma de Ajustes (guarda solo, correo y rol como texto,
filas en Miembros) y la base de color. Todo lo que se pulsa, menos dos
controles, sigue siendo de antes. El acceso no lo tocó ninguna fase.

### Fallos reproducidos

Solo los que se pudieron describir con entrada, resultado esperado y resultado
real. «Dónde» es la línea que lo causa.

| # | Pantalla | Entrada | Esperado | Real | Dónde |
|---|---|---|---|---|---|
| **F3.1** | Ajustes · avisos | Tener «Deadlines Próximos» encendido (viene así) y un diseño pendiente que vence en menos de 24 h | A las 8:00 llega el aviso «Fecha límite próxima» | No llega nunca. La tarea diaria que lo crea (`check-deadlines-daily`) **falla cada mañana**: 316 ejecuciones registradas, del 2026-01-21 al 2026-12-02, las 316 con error. La tabla de avisos no tiene ninguno de plazo | La función `check_upcoming_deadlines()` de la base, que no está en las migraciones del repo: compara el estado con `CANCELLED`, un valor que dejó de existir con la migración 022 |
| **F3.2** | Ajustes · avisos | Apagar o encender «Cambios de Estado» (correo o dispositivo) | Deja de llegar, o vuelve a llegar, un aviso | Ese aviso no existe. La tabla de avisos no admite ese tipo, ningún disparador lo crea y los 716 avisos que hay son todos de asignación. Los dos interruptores no gobiernan nada. Al revés, los avisos de revisión, que sí existen desde la 056, no tienen interruptor | `notifications-tab.tsx:29-33`; restricción de `notifications.type` (migración 056, línea 168) |
| **F3.3** | Miembros | Abrir a una persona, «Zona avanzada», elegir otro rol en el desplegable y pulsar «Guardar» | Se guarda el rol, o la ventana avisa de que falta «Cambiar rol» | La ventana se cierra sin petición y sin aviso. Al reabrirla, el rol es el de antes | `members-panel.tsx:121-128`: «Guardar» solo mira los tres campos de nombre; el rol va por otro botón |
| **F3.4** | Miembros | Abrir a una persona y pulsar la campana por su mitad de arriba (o cualquier punto de los 16 px superiores) | El velo cubre toda la pantalla y lo de detrás no se pulsa | El velo empieza 16 px más abajo. La campana se pulsa y su panel se abre encima de la ventana. En el móvil, igual (velo de 828 de 844 px) | `members-panel.tsx:198`: el contenedor lleva `space-y-4`, que le pone margen de 16 px a todos sus hijos menos el primero, también a los dos que son `fixed` (líneas 261 y 263) |
| **F3.5** | Miembros | Abrir a una persona y usar el teclado: Esc, y Tab | Esc cierra. El foco entra en la ventana y se queda dentro | Esc no hace nada. El foco se queda en la fila de detrás: hay que pasar con el Tab por las otras siete filas y por «Invitar miembro» antes de llegar a la X, a la novena pulsación. La ventana no se anuncia como ventana, la X no tiene nombre y los tres campos no están unidos a su etiqueta | `members-panel.tsx:252-439`: ventana hecha a mano ([tabla 2][t2], «Ventanas») |
| **F3.6** | Miembros | Abrir Miembros con la lectura de perfiles lenta (4 s) o fallida | Un indicador de carga; si falla, un mensaje | En los dos casos, una tarjeta con «Invitar miembro» y nada más. Con el fallo se queda así, sin aviso: parece que no hay nadie en el equipo | `members-panel.tsx:54`: no usa `isLoading` ni `error` de `useUsersData` |
| **F3.7** | Miembros | Sin red, cambiar el nombre de una persona y pulsar «Guardar» | Un aviso en castellano | El aviso dice «Failed to fetch» | `members-panel.tsx:136`: enseña el mensaje del error tal cual |
| **F3.8** | Ajustes · cuenta | Borrar el campo «Nombre» y salir de él | No se guarda y vuelve el nombre anterior, o se avisa de que no puede ir vacío | Intenta guardar como nombre la parte del correo anterior a la arroba, en minúsculas, y diría «Nombre guardado» (la petición se cortó; se leyó su contenido) | `use-user-preferences.ts:214` |
| **F3.9** | Ajustes · cuenta | Recorrer la página con el Tab | El foco pasa por la foto y se puede cambiar | El foco salta de «Miembros» a «Nombre»: la foto no se alcanza. En el móvil el texto dice «Haz clic para cambiar tu foto» | `account-tab.tsx:85` (un `div` con `onClick`) y `:99-106` (el campo de archivo, oculto); `:109` |
| **F3.10** | Ajustes | Abrir Ajustes con la lectura de preferencias lenta | El hueco de carga se parece a lo que llega | Enseña un botón de 150×40 al pie, el «Guardar cambios» que se quitó el 2026-12-01, y no reserva sitio para Debug: la página pasa de 1.684 a 2.362 px al cargar | `settings-skeleton.tsx:108-111` |
| **F3.11** | Login | Abrir un enlace de recuperación caducado o ya usado (se reprodujo con `/auth/confirm` sin datos, que lleva al mismo sitio) | El login dice que el enlace ya no vale y ofrece pedir otro | Llega a `/login?error=auth_error` y la pantalla es el login de siempre, sin una palabra | `app/auth/confirm/route.ts:29` pone el motivo en la dirección; `login/page.tsx` no la lee |
| **F3.12** | Sin conexión | Con la red cortada, ir a Diseños; recuperar la red y pulsar «Reintentar» | Abre Diseños, que es lo que se pidió | Abre Inicio. La dirección sí era la de Diseños | `app/offline/page.tsx:46`: el enlace va a `/` y no a la página en la que se está |
| **F3.13** | Login, cambiar contraseña, invitación | Recorrer el formulario con el Tab | Se puede llegar al ojo que enseña la contraseña | El foco va de la contraseña al botón de entrar: el ojo se salta. Además mide 20×20 px | `password-input.tsx:54` (`tabIndex={-1}`) |
| **F3.14** | Cambiar contraseña | Abrir `/reset-password` sin sesión | Va al login sin enseñar nada | El formulario de nueva contraseña se ve un instante (entre 20 y 165 ms) y después salta al login | `reset-password/page.tsx:23-29` lo comprueba en el navegador; la ruta no está en la lista de `middleware.ts` |

**Visto en el código y no reproducido** (no cuentan como fallo hasta verlos):
- **Invitar:** si el navegador no deja copiar al portapapeles, la ventana dice
  igualmente «El link ha sido copiado al portapapeles»
  (`create-invitation-dialog.tsx:155`, frente al `catch` de la 106). Para verlo
  hay que crear una invitación.
- **Invitación:** el alta son tres pasos lanzados desde el navegador (validar,
  crear la cuenta y gastar la invitación). Si el tercero falla, la cuenta queda
  creada y sin rol, y al reintentar dirá que el correo ya está registrado
  (`invite/[token]/page.tsx:92-132`).
- **Mensajes de Supabase en inglés:** el login, recuperar y cambiar contraseña
  enseñan el mensaje del servidor tal cual, salvo el de contraseña incorrecta
  (`login/page.tsx:39` y `:83`, `reset-password/page.tsx:50`,
  `invite/[token]/page.tsx:108`). El de demasiados intentos saldría en inglés.
- **El recuadro del push se queda mudo** si el service worker no llega a
  registrarse: ni interruptor ni explicación (`use-push-subscription.ts:70`
  espera sin límite). Se ve con el service worker bloqueado; en un navegador
  normal no se ha visto.
- **Un agente en Ayuda** vería solo «Tu cuenta y este dispositivo», cuatro
  consejos, y dos no van con él: el del push (Ajustes no le enseña la sección de
  avisos) y el de la vista por defecto de Diseños (tampoco la ve)
  (`lib/help/select.ts:30`, `/ajustes:137` y `appearance-tab.tsx:91`).
- **El recordatorio de plazo, el día que funcione** (F3.1), nombra el diseño por
  la competición (el F1.9 de la capa 1) y enlaza a `/my-week`, que hoy redirige
  bien a Mi semana.

### Lo que es de varias pantallas a la vez

No es de ninguna pantalla y conviene hacerlo una vez:

- **Qué avisos promete la app y cuáles envía.** Ajustes ofrece tres avisos por
  dos canales; la base crea uno de esos tres (asignación) y tiene otros dos que
  Ajustes no nombra (los de revisión). Hace falta una sola lista de «avisos que
  existen», de la que salgan las filas de Ajustes, las claves que leen las dos
  funciones de envío y el consejo de Ayuda. Hoy son cuatro sitios que no
  coinciden: `notifications-tab.tsx`, `lib/utils/notification-preferences.ts`,
  `supabase/functions/send-push-notification` y los disparadores. Toca a la
  campana (capa 2).
- **Cuatro maneras de hacer un campo con su etiqueta** solo en esta capa: el
  `input` y el `label` antiguos (Ajustes, login, invitación, invitar), los
  campos a mano de la ventana de Miembros, la lista de correo y rol, y ninguno de
  Mochi. Todos van a `TextField`, que trae etiqueta, error y el ojo de la
  contraseña. Con eso se van F3.13 y media F3.5.
- **Los mensajes que llegan de fuera salen en inglés:** «Failed to fetch»
  (F3.7), los de Supabase en el acceso y el «Close» que lee el lector de
  pantalla en las ventanas antiguas (`ui/dialog.tsx:168`). Una función que
  traduzca el error a una frase, en `lib/utils/`, con prueba, y usarla en todos
  los avisos.
- **Los títulos saltan de nivel en Ajustes y en Ayuda:** del título de la página
  a subtítulos de tercer nivel, porque el rótulo de cada sección es un párrafo
  (`ui/section.tsx:20` y `help-content.tsx:118`). Es el 1.7 del día 1. Un rótulo
  de sección que sea título de segundo nivel arregla las dos.
- **Los huecos de carga copian la pantalla a mano y se quedan atrás** (F3.10), y
  Miembros no tiene (F3.6). Ajustes pasa además por tres capas de carga:
  `DashboardPage`, `PageTransition` y `Suspense`. Con el `Skeleton` de Mochi y
  menos detalle, no hay nada que mantener al día.
- **Las iniciales de una persona salen de dos sitios.** En Ajustes, la foto dice
  unas (del nombre) y la cabecera, a dos dedos, otras (del nombre y el
  apellido). Es el 1.6 del día 1, que sigue.
- **El dorado repartido.** En estas pantallas no hay acción principal y sin
  embargo van en dorado los rótulos de sección de Ajustes y Ayuda, los seis
  interruptores, los iconos de correo y móvil, el icono del push, la bombilla de
  los consejos y «¿Olvidaste tu contraseña?». Es la pregunta 8 de la capa 1.
- **Textos, de una pasada** (1.10 del día 1, que sigue entero aquí):
  - mayúsculas a la inglesa: «Iniciar Sesión», «Nuevas Asignaciones», «Cambios
    de Estado», «Nueva Invitación», «Crear y Copiar»;
  - inglés: «Deadlines Próximos», «Email» (dos líneas más arriba, Ajustes dice
    «Correo»), «Avisos push», «Debug», «Link copiado», «¡Link creado!», «Ir al
    login», «Redirigiendo al login...»;
  - otros: «Haz clic» en un móvil, «Has sido invitado», «¡Cuenta creada
    exitosamente!», «Contacta al administrador».
- **Vistas de paso, para otras capas:**
  - `/revision` responde sin sesión (código 200): no está en la lista de
    `middleware.ts`, como tampoco `/reset-password`. Capa 2.
  - El «+» dorado sale en Ajustes y en Ayuda en el móvil, donde no se crea nada.
    Capa 2.
  - `.claude/rules/permisos.md` dice que hay cuatro roles, dos por departamento.
    La base tiene cinco: creativo tiene un tercero, «Diseñador senior», que es
    el que invita a creativo y recibe diseños (pregunta P3.9).

---

### Ajustes · General (capa 3)

**Archivos:** `/ajustes` (165 líneas) y su `loading.tsx`; en
`components/features/account/`: `account-tab.tsx` (178), `appearance-tab.tsx`
(111), `notifications-tab.tsx` (92), `push-device-toggle.tsx` (85),
`avatar-upload-dialog.tsx` (175) y `debug-section.tsx` (106);
`settings-skeleton.tsx` (115), `ui/section.tsx` (27);
`lib/hooks/use-user-preferences.ts` (264), `lib/push/use-push-subscription.ts`,
`lib/theme/use-accent-color.ts`, `lib/theme/theme-modes.ts`;
`lib/utils/notification-preferences.ts` (con prueba) y `lib/utils/image.ts`.

**Piezas viejas.**
- [Tabla 1][t1]: `input` → `TextField` (nombre, apellido y alias); `label` se
  va con los campos de Mochi (ocho usos en la pantalla); `switch` → `Switch`
  (seis de avisos y el del push), con la etiqueta que hoy no tienen; `select` →
  `Select` (los dos de Debug); `dialog` y `button` → `Dialog` y `Button` (la
  ventana de la foto); `user-avatar` → `Avatar` (mide 96 px, tamaño que Mochi no
  tiene: 56 es su máximo); `skeleton` → `Skeleton`; `animations` → muelles de
  Mochi (la entrada en cascada no tiene pieza). Se quedan `section`,
  `dashboard-page`, `page-transition` y `surface`.
- [Tabla 2][t2]: pestañas y conmutadores (el de General o Miembros está hecho a
  mano, encima de dos controles segmentados de Mochi: se queda el de Mochi);
  interruptores; campos; desplegables; ventanas (la de la foto es la antigua);
  avisos emergentes (sonner, en cinco archivos, contando los dos ganchos);
  avatares; esqueletos;
  animación. El zoom de la foto es un `<input type="range">` a mano: Mochi
  tiene `Slider`.
- [Tabla 3][t3]: `/ajustes` xl+ 1, lg 1, pulsa 1; `account-tab` tinte 1;
  `avatar-upload-dialog` xl+ 1; `notifications-tab` lg 1; `push-device-toggle`
  tinte 1, lg 2; `settings-skeleton` xl+ 1, lg 8. Lo que la tabla no cuenta:
  dos colores fijos en la foto (`bg-black/40` y `text-white`,
  `account-tab.tsx:92-93`); ni `tabular` ni letra de máquina.
- [Tabla 4][t4]: `DEFAULT_THEME_MODE` (`lib/theme/theme-modes.ts`). Y, sin estar
  en la tabla, `saving`, que `useUserPreferences` devuelve y nadie lee.
- Lo que Mochi no cubre: el avatar grande y el recorte de la foto
  (`react-easy-crop`, que se queda). Nada bloquea.

**Estructura.** No hay archivo de más de 300 líneas, pero el gancho hace cuatro
cosas y la página reparte doce propiedades.
- **Merece rehacerse:**
  - **`useUserPreferences` son cuatro ganchos en uno** (nombre, avisos, vista
    por defecto y foto), unidos por un solo efecto que depende del perfil. Cada
    vez que el perfil cambia (por ejemplo, al guardar el nombre) vuelve a pedir
    las preferencias de avisos a la base y pisa lo que hubiera en pantalla.
    Partirlo en cuatro, cada uno junto a su bloque.
  - **Las preferencias se piden aparte**, en una segunda lectura, cuando el
    perfil de la sesión ya se pide con todas sus columnas
    (`PROFILE_WITH_ROLES_SELECT`). De ahí salen el «cargando» de toda la página
    y su hueco de carga (F3.10). Por el código; no se ha comprobado que el
    perfil las conserve.
  - **Qué nombre se guarda** (F3.8), **el mensaje de error de la foto**
    (`avatarErrorMessage`) y **la ruta de la foto anterior**
    (`avatarObjectPath`) son lógica pura metida en el gancho, sin prueba. Van a
    `lib/utils/`.
  - **La sección de avisos**, cuando se decida qué avisos hay (arriba): hoy es
    una rejilla de tres columnas con cabecera de iconos para tres filas, de las
    que dos no hacen nada.
  - **El conmutador General o Miembros** vive en un estado de la página y no en
    la dirección: recargar en Miembros devuelve a General, aunque la página ya
    sabe leer `?tab=miembros`.
- **Está bien aunque sea de antes, y no hay que rehacerlo:**
  - guardar al tocar con vuelta atrás: se comprobó que, si el guardado falla, el
    interruptor vuelve a su sitio y lo dice;
  - el color de acento: se aplica al instante y, si no se puede guardar en la
    cuenta, dice la verdad («se aplicó solo en este dispositivo»);
  - `theme-modes.ts`, una sola lista para Ajustes y el menú de perfil;
  - `notification-preferences.ts`, puro y con prueba;
  - el recorte de la foto: recorta, comprime, borra la anterior y traduce los
    errores;
  - correo y rol como texto (fase E), y esconder todo menos Debug mientras se ve
    la app como otra persona, que evita escribir en un perfil ajeno;
  - los textos de Debug, que dicen qué escribe y qué no;
  - `push-device-toggle`, que explica por qué no puede ofrecerse en cada caso.

**Experiencia de uso.** De [§3.12 del día 1](auditoria-ux-mochi-2026-12-01.md#312-ajustes--general)
la fase E hizo tres cosas: guardar solo, correo y rol como texto, y tema y vista
en control segmentado. Siguen abiertas las otras: los seis interruptores sin
nombre (medido: ninguno tiene etiqueta), las mayúsculas y el inglés, la caja de
«Preferencias de canales», Debug abierto del todo y las iniciales distintas. Los
rótulos dorados ya se leen (pasaron al tono hondo). Nuevo:
- F3.1 y F3.2, lo más grave de la capa: **de los seis interruptores, cuatro no
  gobiernan nada.** Quien apaga «Deadlines Próximos» cree que ha dejado de
  recibir un aviso que no ha existido nunca; quien lo deja encendido confía en
  un recordatorio que no va a llegar.
- F3.8, F3.9 y F3.10.
- **No sigue la dirección visual:** los campos y los dos desplegables son
  rectángulos de 8 px; los interruptores son los antiguos, de 36×20 px (44×24 en
  el móvil) y en dorado; las dos cajas grises con borde (la de «Preferencias de
  canales» y la del push) son tarjetas dentro de una tarjeta; el conmutador de
  arriba es gris y de esquinas de 12 px, al lado de dos de Mochi en carbón.
- **Criterios del plan.** «Guardar solo» (4): cumplido. «Cada cosa en un solo
  sitio» (3): el tema se cambia aquí y en el menú de perfil, a propósito (misma
  lista). No hay acción principal, y está bien que no la haya.
- **Tres maneras de decir dónde se guarda algo**, una por bloque: «se recuerda
  en este navegador», «te sigue en todos tus dispositivos» y nada (el nombre).
  Es información útil; le falta un mismo sitio y una misma forma.
- **Guardar el nombre no deja rastro si no cambia nada**, y avisa con «Nombre
  guardado» también al cambiar el apellido o el alias.
- **En el móvil la página mide 2.660 px** (2.800 el día 1): la bajada es por el
  botón que se quitó. Debug, que solo ve una cuenta, va abierto al final.
- **«Vista predeterminada de Diseños»** depende de la pregunta 1 de la capa 1:
  si el calendario se quita, este ajuste se va con él, y con él el consejo
  `vista-por-defecto-local`.

**Prioridad.** Alta, por F3.1 y F3.2: la pantalla promete avisos que no llegan,
y eso es confianza, no estética. El resto es mecánico: todas sus piezas tienen
sustituta directa en Mochi.

**Hecho cuando:**
- [ ] `grep -nE "from ['\"]@/components/ui/(input|label|switch|select|dialog|button|skeleton|user-avatar|animations)['\"]" "app/(dashboard)/ajustes/page.tsx" components/features/account/{account,appearance,notifications}-tab.tsx components/features/account/{push-device-toggle,avatar-upload-dialog,debug-section}.tsx components/skeletons/settings-skeleton.tsx` no da nada (o solo `user-avatar` y `animations`, con el porqué).
- [ ] Sus filas de la tabla 3 a cero, y sin colores fijos en la foto.
- [ ] Un solo conmutador en la pantalla (el de Mochi), y la pestaña en la dirección.
- [ ] Decididas las preguntas P3.1 y P3.2, y la sección de avisos con una fila por aviso que exista, cada interruptor con su nombre.
- [ ] `useUserPreferences` partido; la regla del nombre, en `lib/utils/` con F3.8 entre sus pruebas.
- [ ] F3.9 comprobado con el teclado; F3.10, sin botón fantasma.
- [ ] `DEFAULT_THEME_MODE` y `saving`, borrados.
- [ ] Tipos, lint, pruebas y build pasan; capturas en 390×844 y 1440×900, en claro y en oscuro, sin escribir en la base.
- [ ] De §3.12 y §1.7 del día 1: nombres para el lector, títulos sin salto de nivel, textos llanos, la caja como una frase y Debug plegado (o P3.7).

---

### Ajustes · Miembros (capa 3)

**Archivos:** `members-panel.tsx` (470 líneas),
`components/invitations/create-invitation-dialog.tsx` (232),
`/ajustes/usuarios` (una redirección de 6 líneas); `ui/confirm-dialog.tsx`;
`lib/hooks/use-users-data.ts` (62) y `use-roles.ts` (52);
`app/api/users/[id]/route.ts` (104); `lib/services/invitations/token.ts`; las
funciones de `lib/utils/access.ts` (con prueba) y la función de servidor
`admin-delete-user`.

**Piezas viejas.**
- [Tabla 1][t1]: la ventana a mano → `Dialog`; `confirm-dialog` → `Dialog` con
  `role="alertdialog"` (cambiar rol y eliminar); `dialog` → `Dialog` (invitar);
  `select` → `Select` (tres: dos de rol en la ventana y el de invitar, que no
  tiene nombre para el lector); `collapse` → `Presence` («Zona avanzada»);
  `input` y `label` → `TextField` (invitar); `button` → `Button`;
  `user-avatar` → `Avatar` (usa 36 y 48 px; Mochi tiene 32, 40 y 56);
  `animations` → muelles de Mochi.
- [Tabla 2][t2]: es la pantalla con más duplicados de la capa. Ventanas (tres
  sistemas en una pantalla: la hecha a mano, la antigua de invitar y la antigua
  de las preguntas); botones (ocho escritos a mano, de cuatro aspectos, y el
  antiguo en invitar); campos (tres a mano); insignias (la píldora del rol, a
  mano); desplegables; avisos emergentes; avatares; animación.
- [Tabla 3][t3]: `members-panel` mono 2, tinte 1, glass 1, xl+ 10, lg 3,
  pulsa 8; `create-invitation-dialog` mono 1. Lo que la tabla no cuenta: cuatro
  usos de tamaños de letra a medida (15, 11 y 10 px) y que el color
  de las iniciales y de la píldora sale de `VIEW_MODE_ACCENT` (`access.ts:242`),
  con el dorado de relleno para quien gestiona.
- [Tabla 4][t4]: nada.
- Lo que Mochi no cubre: su `Dialog` no admite botones en la cabecera (ya
  pedido); aquí no hace falta ninguno si se quita «Cancelar», porque la ventana
  de Mochi se cierra tocando fuera, con Esc o arrastrando. Su `Select` no lleva
  texto de ayuda bajo cada opción: la frase de «lo que da este rol» se queda
  debajo, como hoy.

**Estructura.** [Tabla 5][t5]: 470 líneas. Es lo más antiguo de la capa y lo
que más merece rehacerse.
- **Merece rehacerse:**
  - **La ventana de cada persona** (líneas 252-439): velo, animación, cierre y
    campos a mano. De ahí salen F3.4 y F3.5 enteros. Pasa a `Dialog` de Mochi
    con todo lo que abre encima (criterio 6), que además en el móvil es hoja:
    hoy es una ventana centrada de 796 px de alto en la que «Guardar» queda
    cortado con la zona avanzada abierta.
  - **Tres botones de guardar para una ficha** («Guardar» para el nombre y un
    «Cambiar rol» por departamento) y tres maneras de salir (X, «Cancelar» y
    tocar fuera). Es la causa de F3.3. El plan ya pedía «un solo "Guardar" que
    incluya el rol y sin "Cancelar"» y no se hizo (pregunta P3.3).
  - **Diez estados sueltos** para una ventana (la persona, tres borradores de
    nombre, los de rol, dos preguntas, el plegado y el «ocupado»). Un solo
    borrador de la persona, comparado con el original por una función pura con
    prueba: «qué ha cambiado» es justo lo que hoy se calcula mal.
  - **Tres maneras de escribir en una pantalla:** el nombre y el rol van por una
    ruta de la app, eliminar va por una función de servidor llamada desde el
    componente, e invitar inserta en la tabla directamente desde el navegador.
    Juntas en un gancho (`lib/hooks/use-member-actions.ts`), con sus avisos.
  - **La lista no sabe cargar ni fallar** (F3.6).
  - **La ventana de invitar** guarda cuatro estados para dos pantallas (elegir
    rol y enlace creado) y reinicia el rol con un efecto.
- **Está bien aunque sea de antes, y no hay que rehacerlo:**
  - las reglas: `membersVisibleTo`, `departmentsManagedBy`,
    `departmentsInvitableBy`, `defaultInviteRole` y `roleSummary`, puras y con
    prueba, sin comparar nombres de rol;
  - el rol por departamento, y la ruta que lo guarda, con validación y permisos;
  - **la frase que dice lo que da un rol antes de darlo**, que sale de sus
    permisos: es lo mejor de la pantalla;
  - que la pregunta de cambio de rol distinga «sustituye» de «suma»;
  - las filas compactas de la fase E: en los dos tamaños y los dos temas se ven
    bien; a 390 px se corta 1 nombre de 8;
  - el token de invitación de un uso y 24 horas, en `lib/services/`.

**Experiencia de uso.** De [§3.13 del día 1](auditoria-ux-mochi-2026-12-01.md#313-ajustes--miembros)
la fase E hizo las filas compactas con el rol en texto llano. Sigue abierto el
dorado sobre dorado, que ahora está dentro de la ventana (la píldora del rol, en
mayúsculas de 10 px), y la cuenta de prueba de Director, que sigue en la lista
del equipo. Nuevo:
- F3.3, F3.4, F3.5, F3.6 y F3.7.
- **Cambiar el rol, que es a lo que se suele entrar, está plegado** en «Zona
  avanzada», junto a eliminar. Son dos cosas de peso muy distinto en el mismo
  cajón.
- **No se ve qué invitaciones hay pendientes ni se puede anular una.** Quien
  invita no sabe si el enlace se usó; si lo manda a quien no era, solo puede
  esperar 24 horas. La base tiene 9 invitaciones, ninguna viva (pregunta P3.4).
- **La ventana de invitar promete «copiado»** y enseña el enlace en letra de
  máquina dentro de un campo; su botón de cerrar ocupa todo el ancho y es
  dorado, sin ser una acción.
- **«Se unió el 22/01/2026»** es otro formato de fecha más (el 1.5 del día 1
  contaba siete).
- **A una persona de creativo se le ofrece «Rol en Agentes: Sin rol»** con su
  botón «Cambiar rol» apagado: dos controles para algo que casi nunca se usa.
- **Uno mismo no se ve en la lista** si es la cuenta de desarrollador (a
  propósito); un gestor sí se ve, y al abrirse no tiene zona avanzada. Por el
  código: con esta cuenta no se puede ver.

**Prioridad.** Media. La usan dos o tres personas y pocas veces, pero concentra
cinco de los catorce fallos y la única ventana hecha a mano de la app. Va detrás
de Ajustes · General y junto a ella, porque comparten página.

**Hecho cuando:**
- [ ] `grep -nE "from ['\"]@/components/ui/(dialog|confirm-dialog|select|collapse|input|label|button|user-avatar|animations)['\"]" components/features/account/members-panel.tsx components/invitations/create-invitation-dialog.tsx` no da nada (o solo `user-avatar`, con el porqué).
- [ ] `grep -nE "glass-scrim|fixed inset-0|<button|<input" components/features/account/members-panel.tsx` no da nada.
- [ ] Sus filas de la tabla 3 a cero, y sin tamaños de letra a medida.
- [ ] Una sola ventana (la de Mochi) para la persona, invitar y las dos preguntas; hoja en el móvil.
- [ ] `members-panel.tsx` por debajo de 300 líneas; «qué ha cambiado», en `lib/utils/` con F3.3 entre sus pruebas; las acciones, en un gancho.
- [ ] F3.4 y F3.5 comprobados con el ratón y con el teclado; F3.6 con la lectura lenta y con la lectura fallida; F3.7 con la red cortada.
- [ ] Decididas P3.3 y P3.4.
- [ ] Tipos, lint, pruebas y build pasan; capturas en los dos tamaños y los dos temas, sin escribir en la base.
- [ ] De §3.13 del día 1: sin dorado sobre dorado; la cuenta de prueba, decidida.

---

### Ayuda (capa 3)

**Archivos:** `/ayuda` (26 líneas) y su `loading.tsx`, `help-content.tsx`
(147), `help-skeleton.tsx` (33); `lib/help/tips.ts` (229), `select.ts` (126, con
prueba de 172) y `use-dismissed-tips.ts` (92); `ui/tip.tsx` (73) y
`ui/help-hint.tsx` (76), que son las otras dos caras del mismo catálogo.

**Piezas viejas.**
- [Tabla 1][t1]: `input` → `TextField` (el buscador; la etiqueta de Mochi se ve
  dentro del campo); `button` → `Button` («Volver a mostrarlos», que es
  transparente: variante que Mochi no tiene, iría como `surface` pequeño);
  `skeleton` → `Skeleton`; `collapse` → `Presence` (dentro de `tip`); `popover`
  → `Popover` (dentro de `help-hint`); `animations` → muelles de Mochi. Se
  quedan `surface`, `row`, `dashboard-page`, `tip` y `help-hint`.
- [Tabla 2][t2]: explicaciones al pasar o tocar (`Tip` y `HelpHint` se quedan,
  cambiando por dentro); botones (el antiguo, y dos a mano: la X del consejo y
  el «?»); animación.
- [Tabla 3][t3]: `help-content` tinte 1 (el anillo que marca el consejo
  enlazado), xl+ 1; `help-skeleton` lg 1; `ui/tip` tinte 2, lg 1, pulsa 1.
- [Tabla 4][t4]: nada.
- Lo que Mochi no cubre: nada.

**Estructura.** Está bien y **no hay que rehacerla**: es el mejor ejemplo del
patrón del proyecto en esta capa.
- **Está bien:** un solo catálogo para las tres caras; qué se ve y qué casa con
  la búsqueda, en funciones puras con prueba; los descartes, en el navegador y
  con una copia compartida para que el aviso y el botón de restaurar digan lo
  mismo; los `id` tratados como direcciones públicas; el botón de restaurar solo
  sale si hay algo oculto. Se comprobó en pantalla: buscar «deshacer» da «1 de
  16 consejos», buscar sin tilde encuentra, el enlace con ancla baja al consejo
  y lo marca, y el vacío dice «Ningún consejo casa con eso».
- **Lo único que cambiaría:** las piezas de dentro, el título de sección
  (arriba, «varias pantallas») y dos textos casi iguales para el mismo enlace
  («Ver todos los consejos» en `Tip`, «Ver más consejos» en `HelpHint`).

**Los consejos, uno a uno, tras las cinco fases.** Contrastados con el código y
con la pantalla:

| Consejo (`id`) | ¿Cierto hoy? | Nota |
|---|---|---|
| `rango-de-fechas` | A medias | «Cambia de semana con las flechas» vale en Diseños. Inicio no tiene flechas, y el consejo sale también en Mi semana vacía, que tampoco y que enseña cuatro semanas (capa 1, pregunta 5) |
| `buscador-alcance` | Sí | Explica una trampa que habría que quitar (las tildes): cuando se quite, se reescribe |
| `punto-semanas-futuras` | Solo en el móvil | En el ordenador no hay punto, hay una frase. Con «reducir movimiento» el punto no late, y el título dice «que late» |
| `abrir-desde-aviso` | Sí | Ver el F1.1 de la capa 1 (la ficha se reabre) |
| `peso-por-tipo` | Sí | Coincide con el código (1, 2 y 4). Se va con el pendiente 17 |
| `tipo-decide-quien` | Sí | Se va con el pendiente 17 |
| `semana-de-entrega` | Sí | El reparto agrupa por la semana de la entrega |
| `carga-capacidad` | A medias | El título pone «4 / 8» y la pantalla, «12/10», sin espacios (ya lo decía el día 1). El «?» que lo enseña solo sale con sobrecarga. Se va con el pendiente 17 |
| `reparto-empate` | Sí | Con prueba (`select-designer.test.ts`) |
| `entregar-reversible` | Sí | Reescrito en la fase E |
| `puntos-urgencia` | Sí | Coincide con `urgency-dot.tsx` |
| `crear-desde-cualquier-sitio` | Sí | Arrastra la mayúscula de «Crear Diseños» |
| `push-por-dispositivo` | Sí | No se pudo ver el interruptor en local |
| `vista-por-defecto-local` | Sí | Se va si se quita el calendario |
| `instalar-app` | Sí | No comprobado en un teléfono |
| `atajo-sidebar` | Sí | Sale también en el móvil, donde no hay barra lateral |

**Lo que falta en el catálogo.** Buscar «revisión» o «campograma» da cero
resultados. El feed de revisión, que es lo más nuevo y lo que menos se explica
solo (quién aprueba, qué pasa al pedir cambios, que subir a revisión ya marca
entregado), no tiene ni un consejo. Tampoco lo hay sobre qué avisos llegan. Los
de Agentes están en «Queda fuera» del plan (pregunta P3.8).

**Experiencia de uso.** De [§3.14 del día 1](auditoria-ux-mochi-2026-12-01.md#314-ayuda):
los rótulos dorados ya se leen; los títulos siguen saltando de nivel; de los
tres consejos que señalaba, dos se reescribieron en la fase E (`rango-de-fechas`
y `buscador-alcance`) y el de la carga sigue igual. Nuevo:
- Lo de la tabla de arriba y lo que falta.
- **No sigue la dirección visual** en poco: el buscador es un rectángulo de 8 px
  y el consejo enlazado se marca con un anillo del acento.
- **En el ordenador el texto mide 622 px de ancho**, que se lee bien; no tocar.
- Ayuda solo se alcanza desde el pie de la barra lateral y, en el móvil, desde
  el menú de perfil. Es de la capa 2.

**Prioridad.** Baja. Funciona, está bien hecha y lo que tiene pendiente son
cuatro piezas con sustituta directa y una pasada de textos, que conviene hacer
al final, cuando las pantallas que describe ya no cambien.

**Hecho cuando:**
- [ ] `grep -nE "from ['\"]@/components/ui/(input|button|skeleton|collapse|popover|animations)['\"]" components/features/help/help-content.tsx components/skeletons/help-skeleton.tsx components/ui/tip.tsx components/ui/help-hint.tsx` no da nada (o solo `animations`, con el porqué).
- [ ] Sus filas de la tabla 3 a cero.
- [ ] Los tres consejos «a medias» o «solo en el móvil», reescritos **sin cambiar su `id`**; los del peso, retirados con el pendiente 17.
- [ ] Decidida P3.8; si entra Revisión, sus consejos en `lib/help/tips.ts` y la prueba de `select.ts` al día.
- [ ] Títulos sin salto de nivel.
- [ ] Tipos, lint, pruebas y build pasan; capturas en los dos tamaños y los dos temas.

---

### Acceso: login, contraseña, invitación y sin conexión (capa 3)

**Archivos:** `app/(auth)/layout.tsx` (61 líneas), `/login` (205, con recuperar
contraseña dentro), `/reset-password` (118), `/invite/[token]` (269);
`components/features/auth/`: `auth-heading`, `auth-error`, `auth-success`,
`auth-submit-button` y `password-input` (71); `app/auth/confirm/route.ts` y
`app/auth/callback/route.ts`; `app/offline/page.tsx` (51) y `public/sw.js`;
`middleware.ts` y `lib/supabase/middleware.ts`. El día 1 dejó esta zona fuera:
todo lo de aquí es nuevo.

**Piezas viejas.**
- [Tabla 1][t1]: `input` y `label` → `TextField` (siete campos); `password-input`
  → `TextField` con su ojo (`showPasswordLabel`), que además se alcanza con el
  teclado (F3.13); `button` → `Button` (el de enviar y «Ir al login») y
  `LinkButton` («Reintentar» de sin conexión, que hoy toma el aspecto del botón
  antiguo con `buttonVariants`); `badge` → `Badge` («Rol: …» en la invitación);
  `animations` → muelles de Mochi (el ojo).
- [Tabla 2][t2]: botones (el antiguo, tres a mano en el login y un enlace con
  aspecto de botón antiguo); campos; insignias; avisos (la invitación avisa de
  sus errores con sonner y el login, con un cuadro dentro del formulario: dos
  sistemas para lo mismo, se queda el cuadro); animación.
- [Tabla 3][t3]: `app/(auth)/layout.tsx` tinte 1; `/login` tinte 1, lg 1;
  `auth-error` lg 1. Lo que la tabla no cuenta, y aquí es casi todo:
  - el panel de marca usa tres veces la clase `mono` (letra de máquina, propia
    de la app, definida en `globals.css:206`) y una `tabular`, en mayúsculas muy
    espaciadas, con siete usos de tamaños y espaciados a medida;
  - es el único sitio que usa el fondo carbón `bg-panel`: las doce líneas de
    `--panel…` de `globals.css` solo sirven aquí y al velo de cerrar sesión;
  - el cuadro de «Email enviado» y el de error son cajas tintadas con borde.
- [Tabla 4][t4]: nada.
- Lo que Mochi no cubre: nada bloquea. Sus campos y sus botones no necesitan
  nada del armazón, así que esta zona se puede pasar sola.

**Estructura.**
- **Merece rehacerse:**
  - **El alta por invitación** son tres llamadas seguidas desde el navegador,
    sin vuelta atrás si la última falla (arriba, «visto en el código»). Va a
    una sola ruta de servidor que valide, cree la cuenta y gaste la invitación,
    y la página se queda en un formulario.
  - **Los motivos de error no llegan a la pantalla:** la ruta de confirmación
    los pone en la dirección y el login no los lee (F3.11).
  - **`/reset-password` se protege en el navegador** (F3.14). Va a la lista de
    `middleware.ts`, como las demás.
  - **Qué mensaje enseñar ante un error de acceso** está repetido en cuatro
    sitios y solo traduce un caso. La función común de arriba.
- **Está bien aunque sea de antes, y no hay que rehacerlo:**
  - las cinco piezas de `features/auth/`: pequeñas, compartidas por las tres
    pantallas y con un solo cometido; cambian por dentro y se quedan;
  - validar la invitación por una función de la base que no deja listar tokens,
    y aplicar el rol en el servidor;
  - cerrar la sesión y recargar tras crear la cuenta, que evita entrar con un
    perfil a medias (está explicado en el código);
  - que el enlace del correo pase por el dominio propio, para que el correo no
    lo trate como engaño;
  - **la página sin conexión:** estática, con el logo dentro, sin nada que
    cargar y con un enlace de verdad. Se comprobó cortando la red: sale, con su
    título, y respeta el tema oscuro. Solo le falta el destino del botón
    (F3.12);
  - recuperar la contraseña dentro del login, como un modo: es pequeño y evita
    una página más.

**Experiencia de uso.**
- F3.11, F3.12, F3.13 y F3.14.
- **El estado de error de la invitación está bien:** con un token inventado
  dice «Invitación no válida» y «Esta invitación no existe o ha sido eliminada»,
  con un botón al login. Solo el texto del botón («Ir al login») y su forma.
- **En el móvil el login no tiene marca:** ni logo ni nombre, solo «Iniciar
  Sesión» en mitad de una pantalla en blanco. El panel de marca se esconde por
  debajo de 1024 px y no deja nada en su lugar. Es lo primero que ve quien
  recibe una invitación en el teléfono.
- **No sigue la dirección visual.** En el ordenador, media pantalla es un panel
  carbón con letra de máquina: el lenguaje de la etapa anterior, entero, en la
  puerta de una app que dentro ya es blanca (pregunta P3.6). Los campos y el
  botón son rectángulos de 8 px.
- **La contraseña vacía parece escrita:** el texto de ejemplo del campo son
  ocho puntos, igual que una contraseña tecleada.
- **«¿Olvidaste tu contraseña?» mide 167×20 px** y el ojo, 20×20: por debajo de
  los 44 del resto de la app.
- **Los campos no dicen al navegador qué son** (`autocomplete`): los gestores de
  contraseñas aciertan menos, sobre todo al crear la cuenta.
- **Las tres pantallas se llaman igual en la pestaña** («PHSPORT Dashboard»).
- **No se puede cambiar la contraseña desde dentro.** La única vía es cerrar
  sesión y decir que se ha olvidado (pregunta P3.5).
- **La invitación obliga a poner apellido**; Ajustes lo trata como opcional.
- **Criterios del plan:** una acción principal por pantalla (1), cumplido en las
  cuatro.

**Prioridad.** Media. Se usa una vez por dispositivo, pero es la primera
impresión, es lo único que ve un invitado antes de tener cuenta y pasarla a
Mochi no depende de nada. F3.11 deja sin salida a quien llega con un enlace
caducado.

**Hecho cuando:**
- [ ] `grep -rnE "from ['\"]@/components/ui/(input|label|button|badge|animations)['\"]" "app/(auth)" components/features/auth app/offline` no da nada.
- [ ] Sus filas de la tabla 3 a cero; sin `mono` ni `tabular` en el panel, o anotada la decisión de P3.6.
- [ ] Un solo sistema para los errores de acceso (el cuadro del formulario), con los mensajes en castellano.
- [ ] El alta por invitación, en una ruta de servidor.
- [ ] F3.11 con su prueba de navegador (enlace caducado → mensaje); F3.12 comprobado cortando la red; F3.13 con el teclado; `/reset-password` en `middleware.ts`.
- [ ] Marca en el login del móvil; `autocomplete` en correo y contraseña; un título de pestaña por pantalla.
- [ ] Tipos, lint, pruebas y build pasan; capturas en los dos tamaños y los dos temas, sin sesión y sin enviar ningún formulario.

---

### Preguntas para Mario (capa 3)

- **P3.1 · El recordatorio de plazos no ha funcionado nunca** (F3.1). ¿Se
  arregla o se quita la fila de Ajustes? Arreglarlo es una migración pequeña,
  pero desde ese día avisará cada mañana a las 8:00, por campana, correo y
  móvil, a quien tenga algo que venza en 24 horas: es un aviso nuevo para el
  equipo, no un arreglo invisible.
- **P3.2 · «Cambios de Estado» no existe** (F3.2). ¿Se quita la fila, o se
  quiere ese aviso, y para qué cambio? Y los de revisión, que sí llegan, ¿tienen
  su fila?
- **P3.3 · La ventana de una persona:** ¿el rol a la vista y un solo «Guardar»,
  como decía el plan, o se queda en «Zona avanzada» con su botón y su pregunta?
  Recomendado: a la vista, un «Guardar», y eliminar en un «⋯».
- **P3.4 · Invitaciones pendientes:** ¿hace falta verlas y poder anular una?
- **P3.5 · Cambiar la contraseña desde Ajustes:** ¿hace falta, o basta con
  «¿Olvidaste tu contraseña?»?
- **P3.6 · El panel carbón del login:** ¿se queda como pieza de marca, o pasa a
  los blancos como el resto? Y en el móvil, ¿qué marca lleva?
- **P3.7 · Debug:** ¿plegado dentro de Ajustes (lo que decía el plan) o en una
  página aparte que solo vea tu cuenta?
- **P3.8 · Consejos de Revisión y de Agentes en Ayuda:** ¿ahora, o después de
  producción? Revisión es lo que más los necesita.
- **P3.9 · El rol «Diseñador senior»:** existe en la base y la regla de
  permisos no lo nombra (dice cuatro roles y hay cinco). ¿Es a propósito? Es
  para corregir el documento, no la app.
- **P3.10 · La cuenta de prueba de Director** sale en la lista de Miembros,
  entre el equipo. ¿Se queda?

---

## Capa 4 · Campograma

> **Hecha el 2026-12-02**, sobre el commit `da22a45` de `preview`. Cuatro
> pantallas: el campo (con la barra de arriba y las señales), la lista, el panel
> lateral con el formulario de jugador, y los entrenadores con lo que queda.
>
> **Cómo se miró.** Leyendo el código entero (1.792 líneas de pantalla y 623 de
> lógica, datos y servicio) y cargando la app de verdad: la copia de producción
> que ya estaba en marcha en el puerto 3100, con la sesión guardada de las
> pruebas de navegador, en 390×844 y 1440×900 (y de paso en 820 y 1024 de
> ancho), en claro y en oscuro, con el motor de Chrome.
> - **Con una cartera inventada**, como hace `e2e/campograma.spec.ts`: el
>   navegador contesta en lugar de la base (`page.route`, con el service worker
>   bloqueado, categorías que no existen e ids que no son uuid). El alta, la
>   edición, la baja y la recuperación se recorrieron así: lo que la app habría
>   enviado se apuntó y no salió del navegador. **A la base no llegó ninguna
>   escritura, ni se intentó.**
> - **La cartera real se abrió solo para contar** (cuántas categorías, cuántos
>   jugadores por demarcación, cuántos tienen foto). Aquí solo hay cifras: ni un
>   nombre, club o año. Todos los nombres de este apartado («Prueba Alfa»,
>   «Cat A») son inventados.
> - Para entrar en la vista de Agentes no hizo falta tocar nada: la cuenta de
>   desarrollador sigue a la pantalla, y lo único que se guarda es la cookie
>   `phsport-vista` (`lib/auth/view-as-context.tsx:138`); no llama a la base.
> - Las capturas (80) no están en el repositorio.
>
> **Lo que no se pudo comprobar:** un iPhone de verdad y el motor de Safari (el
> teclado sobre el botón de guardar sigue sin verse, como ya decía el estado);
> arrastrar la hoja del móvil para cerrarla; un lector de pantalla de verdad; y
> una sesión real de Agente sin permiso de baja: la cuenta de desarrollador lo
> puede todo, así que ese caso (F4.1) se simuló sirviendo una cartera sin lista
> de bajas, que es lo que recibe un agente.
>
> **No repite** la auditoría del día 1: su apartado es
> [§3.11](auditoria-ux-mochi-2026-12-01.md#311-campograma-vista-de-agentes), y
> cada ficha dice qué quedó hecho y qué sigue abierto.

Las tablas de la capa 0 se citan así: [tabla 1][t1] (piezas), [tabla 2][t2]
(duplicados), [tabla 3][t3] (restos visuales), [tabla 4][t4] (sin uso) y
[tabla 5][t5] (archivos grandes).


### En cinco frases (capa 4)

1. **El campograma no tiene ni una pieza de Mochi.** Ningún archivo suyo importa
   `mochi-ui`. La fase E le quitó cifras y la leyenda, pero lo que se pulsa es
   todo de antes.
2. **Lo que hay debajo está mejor que en el resto de la app**, porque se
   escribió en noviembre con el patrón bueno: la lógica en funciones puras con
   405 líneas de pruebas, y los componentes pequeños. Casi nada de eso hay que
   rehacerlo (cada ficha dice qué).
3. **La excepción es el panel lateral** (654 líneas): son siete pantallas en un
   archivo, dentro de dos ventanas antiguas distintas según el ancho. Ocho de
   los trece fallos reproducidos son suyos, y tres salen de la misma causa:
   quién decide qué se ve después de cada acción está repartido por el archivo.
4. **Hay que decidir una cosa antes de tocarlo:** si el panel es lateral o es la
   misma ventana que la ficha de un diseño (pregunta P4.1).
5. **Es el momento barato de hacerlo:** ningún agente usa todavía el campograma
   en la app (no entran hasta el paso a producción), así que nadie tiene que
   desaprender nada.

### Cuánto Mochi hay hoy en estas pantallas

La misma cuenta de la capa 1 (controles que se pulsan o se rellenan dentro de la
página; son de Mochi los que llevan una clase `mochi-…`):

| Pantalla | Móvil | Ordenador |
|---|---|---|
| Campo | 0 de 18 | 0 de 22 |
| Lista | 0 de 19 | 0 de 23 |
| Panel (ficha, formulario, baja) | 0 | 0 |

`grep -rlE "mochi-ui" "app/(dashboard)/campograma" components/features/campograma`
no da nada.

### Fallos reproducidos (capa 4)

Solo los que se pudieron describir con entrada, resultado esperado y resultado
real. Todos con la cartera inventada. «Dónde» es la línea que lo causa.

| # | Pantalla | Entrada | Esperado | Real | Dónde |
|---|---|---|---|---|---|
| **F4.1** | Panel · ficha | Con la ficha de un jugador abierta, otra persona lo da de baja y la app vuelve a pedir la cartera (lo hace sola al volver a la pestaña). Visto como lo vería un Agente, que no recibe la lista de bajas | La ficha se cierra o vuelve a su lista, y dice por qué | El panel se queda abierto y vacío, solo con la X. A un Director no le pasa: la ficha pasa a «De baja» sin más | `detail-panel.tsx:528-560`: si no encuentra al jugador no pinta nada y no cierra. Avisado en la revisión de la fase 3 (estado, pendiente 13) y sin hacer |
| **F4.2** | Panel · baja | Dar de baja a un jugador, con su motivo | El panel se cierra enseñando lo que tenía | Se vacía en cuanto llega la respuesta y se desliza en blanco unos 300 ms | La misma causa: al cerrar se guarda qué vista había, no qué jugador (`detail-panel.tsx:441-444` y `564-580`). Anotado como detalle menor en el estado (§6 de noviembre) |
| **F4.3** | Panel · recuperar | En la ficha de alguien de baja, pulsar «Recuperar» dos veces con la red lenta (respuesta a 1,5 s) | Un solo envío, y el botón se bloquea mientras espera | Dos envíos y dos avisos «Jugador recuperado». El botón no cambia: no se sabe si el toque ha servido | `detail-panel.tsx:459-469` y `303-308`: sin estado de espera. El alta y la baja sí lo tienen |
| **F4.4** | Lista | Entrar en Lista y elegir una categoría sin jugadores (la inventada «Cat D», con 0) | Una frase: «No hay jugadores en esta categoría» | Nada: de la barra de arriba se pasa a «Entrenadores». En Campo, la misma categoría enseña sus once discos vacíos | `campograma/lista/page.tsx:9` (`return null`) |
| **F4.5** | Panel · editar | Disco «MC» → un jugador → Editar → cambiar el club → Guardar | Vuelve a la ficha, con su flecha «Volver a Mediocentro» | Vuelve a la ficha sin flecha. Para ver a otro mediocentro hay que cerrar el panel y abrir el disco otra vez. Pasa igual guardando sin cambiar nada | `detail-panel.tsx:599-603` (`back: null`) |
| **F4.6** | Panel · alta y edición | Abrir «Nuevo jugador», escribir nombre y club, y pulsar Esc o fuera del panel (ordenador) | Avisa, o conserva lo escrito | Se cierra sin preguntar y, al abrirlo de nuevo, está vacío. En el móvil tocar fuera no cierra (es el pendiente 15 del estado, y se confirmó), pero arrastrar la hoja sí (por el código, `ui/dialog.tsx:83-85`; no simulado) | `detail-panel.tsx:484-488`. Es justo el caso que pedía proteger [1.11 del día 1](auditoria-ux-mochi-2026-12-01.md#111-cerrar-una-ventana-tres-reglas-distintas) |
| **F4.7** | Panel · ficha | Un jugador con un enlace de foto que no carga | La ficha sin foto | Un hueco de imagen rota de 96×96 encima de los datos | `detail-panel.tsx:251-256` (la imagen no tiene qué hacer si falla) |
| **F4.8** | Campo | a) Lector de pantalla sobre un disco con un jugador. b) Buscar «alfa» con tres jugadores en el disco y uno que encaja | a) «Portero, 1 jugador». b) El nombre del disco dice lo mismo que su cifra | a) «Portero, 1 jugadores». b) El nombre dice «Mediocentro, 3 jugadores» y la cifra pintada es 1 | `pitch.tsx:115` |
| **F4.9** | Barra y panel | Pulsar la señal «Sin club» | El panel se titula igual que el botón | Se titula «Sin club confirmado» | `toolbar.tsx:27` lleva sus propios rótulos; el panel usa los de `lib/utils/campograma.ts:182-186` |
| **F4.10** | Lista | Abrir `/campograma/lista` en frío (carga lenta simulada) | El esqueleto de una lista | Un bloque de 900×600 con la forma del campo | `campograma-skeleton.tsx` no sabe en qué ruta está (`campograma/layout.tsx:71`) |
| **F4.11** | Panel | Con el teclado: Enter sobre un disco (o sobre un nombre en Lista) y después Esc | El foco vuelve al disco o a la fila | Se pierde: queda en la página y hay que tabular desde el principio | Las dos ventanas del panel se abren sin disparador, así que no saben a dónde volver (`detail-panel.tsx:621-653`). Las de Mochi lo devuelven (día 1, «Lo que está bien») |
| **F4.12** | Panel | Lector de pantalla sobre la X del panel | «Cerrar» | «Close» | `ui/sheet.tsx:61` y `ui/dialog.tsx:177` (la segunda la usa también Crear diseños) |
| **F4.13** | Lista | Un jugador sin año, en el ordenador (1440) | «sin confirmar» en una línea | Partido en dos, «sin / confirmar», y la fila crece: la columna Año mide lo que «'03» | `player-list.tsx:160` |

**Visto en el código y no reproducido** (no cuentan como fallo hasta verlos):
- Si falla la petición de las bajas, el botón «De baja» simplemente no sale y
  nada lo dice (`use-portfolio.ts:69-72` devuelve el error y nadie lo lee).
- Si algún día todos los jugadores estuvieran de baja, la pantalla diría «La
  cartera está vacía» y no habría por dónde llegar a «De baja» para recuperar a
  nadie (`campograma/layout.tsx:89-90`). Hoy hay 165 en activo.
- El teclado del iPhone sobre «Guardar» y los desplegables dentro de la hoja:
  siguen en «Sin comprobar» desde la fase 4.

### Lo que es de varias pantallas a la vez (capa 4)

No es de ninguna ficha y conviene hacerlo una vez:

- **La situación de un jugador se dice de once maneras.** Cedido: «En cesión»
  (señal y punto), «Cesión · Club» (lista), «Cedido» (formulario e historial),
  «Cedido en el Club» (ficha). Pendiente: «Pendiente de movimiento» (señal,
  ficha y punto), «Pte. mov.» (lista), «Movimiento pendiente» (formulario e
  historial). Sin club: «Sin club», «Sin club confirmado», «sin confirmar» y
  «Sin confirmar». Hay cuatro tablas de rótulos (`SIGNALS` y `SITUATION_LABEL` en
  `lib/utils/campograma.ts`, `LABEL` en `toolbar.tsx`, `SITUATION_DOT` en
  `detail-panel.tsx`) y dos textos sueltos en `player-list.tsx`. Una sola tabla
  en `lib/utils/campograma.ts`. Arregla F4.9.
- **La insignia de la demarcación está escrita dos veces**, idéntica
  (`player-list.tsx:56-67` y `detail-panel.tsx:259-266`), y **la fila de un
  jugador, tres** (la del panel, la de la lista en el móvil y la de la tabla).
  Una insignia y, como mucho, dos filas.
- **Quién encaja con la búsqueda se calcula tres veces:** en el layout
  (`inCategory`, `matching`), otra vez en el panel (`detail-panel.tsx:481-482`)
  y otra por cada disco (`pitch.tsx:101-102`). Las cifras coinciden porque usan
  la misma función, pero el panel recibe diez datos sueltos para volver a hacer
  la cuenta del layout.
- **Escribir en la cartera está en tres componentes** (formulario, baja y
  recuperar), cada uno con su llamada, su aviso y su manera de esperar: dos
  bloquean el botón y uno no (F4.3). Un solo sitio
  (`lib/hooks/use-portfolio-actions.ts`), como pide la capa 1 para los diseños.
- **Tres cortes entre móvil y ordenador.** El campo, la barra y la lista
  cambian a 1024 px por CSS; el panel, a 768 por JavaScript (`useIsMobile`); y
  «Nuevo jugador», a 768 por CSS. A 820 de ancho sale el campo de pie y el
  desplegable del móvil con el panel lateral del ordenador. Funciona (medido),
  pero al pasar a Mochi hay un cuarto: su ventana cambia a hoja en 640.
  Conviene elegir uno.
- **Todo lo que abre el panel pasa a Mochi a la vez** (criterio 6 del plan): la
  ventana, el formulario con sus tres desplegables de Radix, el motivo de la
  baja y la pregunta del duplicado.
- **El dorado.** «Nuevo jugador» es el botón antiguo: dorado claro
  (`rgb(220, 158, 24)`), rectangular (radio de 10 px). La dirección de Mario
  pide píldora y, sobre blanco, el dorado hondo; el «+» del móvil ya lo lleva.
  Y hay dorado como texto en dos sitios (las cifras al buscar, `toolbar.tsx:111`
  y `238`): pregunta P4.5.
- **De otras capas, visto aquí:** en el ordenador «Campograma» sale dos veces,
  en la cabecera y como título (armazón, capa 2); el «no hay nada» y el «algo
  falló» son los de la capa 1 (F1.8); los avisos son de sonner ([tabla 2][t2]);
  y Ayuda no tiene ningún consejo para Agentes (el plan lo deja en «Queda
  fuera»).

---

### Campo, barra de arriba y señales (capa 4)

**Archivos:** `campograma/layout.tsx` (155 líneas), `campograma/page.tsx` (16),
`campograma-context.tsx` (38), `pitch.tsx` (149), `toolbar.tsx` (244: la barra,
las señales y el «También en»), `campograma-skeleton.tsx` (12);
`lib/hooks/use-portfolio.ts` (72); `lib/utils/campograma.ts` (448, con su
prueba de 405); `e2e/campograma.spec.ts` (376).

**Piezas viejas.**
- [Tabla 1][t1]: `tabs` → `SegmentedControl` (las categorías; con las cuatro que
  hay y sus cifras miden 429 px, y caben desde 1024 de ancho dejando 275 px al
  buscador); `input` → `TextField` con icono (el buscador; la etiqueta de Mochi
  se ve dentro del campo); `button` → `Button` («Nuevo jugador»); `skeleton` →
  `Skeleton`. Mochi no las tiene (1c) y se quedan: `dashboard-page`,
  `empty-state` y `error-state`, estas dos cambiando por dentro.
- [Tabla 2][t2]: botones (uno antiguo y cinco a mano en la barra: lupa,
  limpiar, las señales y los saltos de «También en»; los once discos también
  son `<button>` a mano y se quedan, son el campo); pestañas (se queda
  `SegmentedControl`); desplegables (el `<select>` nativo del móvil, a
  propósito: el `Select` pequeño de Mochi hace lo mismo en el móvil y serviría
  para los dos anchos); explicaciones (`title` nativo en cada disco → `Tooltip`);
  animación (framer-motion para un fundido de 0,2 s al cambiar de categoría).
- [Tabla 3][t3]: `toolbar` tab. 4, xl+ 1 (la caja de «También en», 12 px), lg/md
  3, pulsa 2; `pitch` tab. 1, sombra 1. Fuera de la tabla: la clase `tabular`
  propia de la app no se usa en el campograma; dorado como texto, 2;
  `bg-muted/50`, 1; `text-white` en las líneas del campo; y letra a medida de 10
  a 12,5 px en los discos.
- [Tabla 4][t4]: `TabsTriggerSliding` solo lo usa esta barra.
- Lo que Mochi no cubre: nada que bloquee. El campo no es de Mochi ni tiene por
  qué.

**Estructura.** Aquí casi todo está bien, y es lo que hay que decir más claro.
- **Está bien aunque no sea de Mochi, no rehacer:**
  - **El campo** (`pitch.tsx`). La colocación viaja por variables de CSS y el
    paso de pie a tumbado lo hace `lg:`, sin medir nada con JavaScript; el giro
    está en una función con prueba. Sus colores por línea y de situación
    (nueve variables por tema en `globals.css`) son dato, no decoración
    (decisión de la fase 3). La sombra a medida es el halo del disco que encaja
    al buscar, del color de su línea: se justifica. Lo único que cambia es el
    `title` y F4.8.
  - **La lógica** (`lib/utils/campograma.ts`): pura y con prueba para todo lo
    que exporta. La capa 0 dice que se podría partir por temas; no urge.
  - **El contexto y el layout**: que Campo y Lista compartan categoría,
    búsqueda, orden y panel desde el layout es lo que hace que cambiar de vista
    no pierda nada (hay prueba de navegador).
  - **El `<select>` nativo y el truco de la lupa** (`flushSync`, para que el
    iPhone saque el teclado en el mismo toque), los dos comentados y con prueba.
  - **El error solo cuando no hay datos**, para que un fallo al recargar no tape
    una cartera que se está viendo.
  - **Las pruebas de navegador con cartera inventada.**
- **Qué merece cambio:**
  - `toolbar.tsx` lleva sus propios rótulos de señal (F4.9).
  - El layout cuenta las señales con tres filtros escritos en el JSX y pasa al
    panel diez datos sueltos: va con el reparto del panel (su ficha).

**Experiencia de uso.** De [§3.11 del día 1](auditoria-ux-mochi-2026-12-01.md#311-campograma-vista-de-agentes)
la fase E hizo lo de arriba: fuera «Jugadores», los ceros y la leyenda, y las
señales son botones. Las pestañas sin elegir ya pasan el contraste (5,36 a 1;
eran 4,39). Sigue abierto que la barra sea de Mochi. Nuevo:
- F4.8 y F4.9.
- **La barra tiene tres formas distintas en la misma línea:** las señales son
  píldoras, y justo encima el desplegable, la lupa, el buscador y las pestañas
  son rectángulos de 10 px. Es donde más se ve que la pintura es nueva y la
  pieza no.
- **Al quitar la leyenda se quedaron sin explicación los colores.** En el campo
  no importa (el disco lleva su código). En las listas del panel, sí: ver su
  ficha.
- **Buscando en el móvil no se ve en qué categoría estás:** el buscador ocupa
  el sitio del desplegable. Si no hay resultados lo dice («Sin resultados en
  Cat A»); si los hay, solo sale «También en Cat B, Cat C».
- **Abrir un disco tapa y desenfoca el campo entero** en el ordenador. Para
  mirar otra demarcación hay que cerrar el panel y pulsar otro disco: dos
  toques por demarcación en la pantalla de consulta. Va con P4.1.

**Prioridad.** Media. Es la pantalla de entrada de Agentes y casi todo el cambio
es mecánico (tres piezas con sustituta directa), pero hoy no la usa nadie más
que Mario, y sus dos fallos son menores.

**Hecho cuando:**
- [ ] `grep -nE "from ['\"]@/components/ui/(tabs|input|button|skeleton|tooltip)['\"]" "app/(dashboard)/campograma/layout.tsx" components/features/campograma/toolbar.tsx components/features/campograma/pitch.tsx components/skeletons/campograma-skeleton.tsx` no da nada.
- [ ] Sus filas de la tabla 3 a cero, salvo el halo del disco y los colores del campo, justificados arriba.
- [ ] Un solo botón y un solo conmutador en la barra, y todo lo que se pulsa en ella, en píldora.
- [ ] Una sola tabla de rótulos de situación (F4.9), y F4.8 con su prueba.
- [ ] «Nuevo jugador» en el dorado hondo.
- [ ] Tipos, lint, pruebas y build pasan; `e2e/campograma.spec.ts` en verde.
- [ ] Capturas en 390×844 y 1440×900, en claro y en oscuro, sin escribir en la base.

---

### Lista (capa 4)

**Archivos:** `campograma/lista/page.tsx` (18 líneas), `player-list.tsx` (179);
`ui/table.tsx`, `ui/row.tsx`, `ui/surface.tsx`; `sortPlayers` en
`lib/utils/campograma.ts` (con prueba).

**Piezas viejas.**
- [Tabla 1][t1]: ninguna con sustituta. `table`, `row` y `surface` son de 1c y
  se quedan; la tabla solo la usa esta pantalla.
- [Tabla 2][t2]: botones a mano (ordenar, la fila del móvil y el nombre en la
  tabla); insignias a mano, tres (la demarcación y las dos de situación). El
  `Badge` de Mochi no tiene los colores por línea, así que siguen siendo de la
  app, pero una sola vez (apartado común).
- [Tabla 3][t3]: `player-list` tab. 2, md 1, pulsa 1 (el botón de ordenar).
  Fuera de la tabla: letra de 10 px en la insignia de demarcación.
- [Tabla 4][t4]: nada.
- Lo que Mochi no cubre: la tabla (plan, «Lo que Mochi no tiene»). No bloquea.

**Estructura.** Archivo pequeño y limpio. **No rehacer.** La tabla se queda en
el ordenador aunque Diseños haya perdido la suya: aquí sí es una tabla de
verdad, con cuatro columnas que se ordenan y hasta 75 filas. Lo único
estructural es que la página devuelve «nada» cuando no hay filas (F4.4) y que
el esqueleto de carga es el del campo (F4.10).

**Experiencia de uso.** De §3.11: la fila entera ya se pulsa (comprobado con
ratón y con teclado). Sigue abierto el contraste de la etiqueta de cesión en
claro: 4,06 a 1 con letra de 12 px (era 3,99; hace falta 4,5). Nuevo:
- F4.4, F4.10 y F4.13.
- **Ordenar en el móvil son cuatro palabras de 24 px de alto** («Jugador ↑»,
  «Año», «Club», «Demarcación»). El plan pedía «un solo "Ordenar"» y la fase E
  no lo hizo. Con Mochi sería un `Select` pequeño o un `Menu`.
- **En el ordenador los títulos de columna se pierden al bajar.** La categoría
  mayor tiene 75 jugadores: unas 4.200 px de tabla sin cabecera fija.
- **En Lista, una señal abre una lista encima de la lista.** Pulsar «En cesión»
  saca un panel con los cedidos sobre la tabla que ya los tiene. Que las señales
  no filtran fue una decisión de PH pensada para el campo (pregunta P4.3).

**Prioridad.** Baja. Funciona, no tiene pieza de Mochi que cambiar y sus tres
fallos son de un rato.

**Hecho cuando:**
- [ ] F4.4, F4.10 y F4.13 con su prueba.
- [ ] La insignia de demarcación, en un solo sitio.
- [ ] Ordenar en el móvil, en un solo control de al menos 44 px.
- [ ] La etiqueta de cesión, a 4,5 a 1 en claro.
- [ ] Decidido P4.3.
- [ ] Tipos, lint, pruebas y build pasan; capturas en los dos tamaños y los dos temas.

---

### Panel lateral y formulario de jugador (capa 4)

**Archivos:** `detail-panel.tsx` (654 líneas), `player-form.tsx` (271);
`ui/dialog.tsx` y `ui/sheet.tsx` (las dos ventanas); `lib/services/portfolio.ts`
(59), `lib/hooks/use-player-history.ts` (44); la validación, el duplicado y el
historial, en `lib/utils/campograma.ts` (con prueba).

**Piezas viejas.**
- [Tabla 1][t1]: `sheet` y `dialog` → `Drawer` o `Dialog` (P4.1); `button` →
  `Button`; `input` → `TextField`; `select` → `Select` (demarcación, categoría y
  situación: listas planas de 11, 4 y 3, que es lo que admite); `textarea` →
  `TextArea` (el motivo); `label` desaparece (los campos de Mochi llevan la
  suya).
- [Tabla 2][t2]: ventanas (**las dos antiguas a la vez**, elegidas por el
  ancho); botones (antiguos en la ficha y el formulario, y dos a mano: la flecha
  de volver y la fila); explicaciones (`title` nativo en la flecha y en el punto
  de situación); campos; avisos (sonner); animación (framer-motion para el paso
  entre vistas).
- [Tabla 3][t3]: `detail-panel` tab. 2, lg 2, pulsa 2; `player-form` lg 1. Fuera
  de la tabla: el velo de cristal y las esquinas de 16 px le llegan desde
  `ui/sheet` y `ui/dialog`; un tinte de ámbar en el aviso de duplicado; letra de
  10 px en la insignia.
- [Tabla 4][t4]: `sheet` solo lo usa este panel: con él caen el archivo y sus
  seis subpiezas sin uso.
- Lo que Mochi no cubre:
  - **La cabecera sin botones**, ni en `Dialog` ni en `Drawer`: no hay sitio
    para la flecha de volver. Es el mismo pedido que ya tiene la ficha de un
    diseño. Rodeo: la vuelta como primera línea del contenido («‹ Mediocentro»).
  - **Un tono de aviso** (ámbar) para el duplicado: ya lo echaba en falta el día
    1 (1.6). Rodeo, y mejor: la pregunta «¿Es otra persona?» como ventana de
    confirmación de Mochi, encima.
  - `Drawer` trae X, título y un pie fijo para las acciones; `Dialog` no trae X.

**Estructura.** Es el archivo más grande de la app ([tabla 5][t5]) y el único
de esta capa que merece rehacerse. Lo que mezcla:

1. **Siete pantallas** en una cadena de «si es esto, si no lo otro»
   (`detail-panel.tsx:490-607`): la lista de una demarcación, la de una señal,
   la de bajas, la ficha, la tarjeta del entrenador, la baja y el formulario.
2. **Ocho componentes** en el mismo archivo (cabecera, fila, lista, campo de
   ficha, historial, ficha, entrenador y baja).
3. **Las escrituras** (recuperar, dar de baja y recargar después) y sus avisos.
4. **A dónde se va después de cada cosa:** escrito a mano en siete sitios
   (`grep -n "onChange(" components/features/campograma/detail-panel.tsx`). De
   ahí salen F4.1, F4.2 y F4.5: cada rama decide por su cuenta, y nadie decide
   qué pasa cuando el jugador de la vista ya no está.
5. **La elección de ventana**, dos antiguas distintas según el ancho.
6. **La cuenta del layout, repetida** (apartado común).

**Qué está bien aunque sea de antes, no rehacer:**
- **El modelo de vistas** (`DetailView`, líneas 37-50): cada vista dice qué es y
  a dónde se vuelve. Es la idea correcta; solo le falta vivir en un sitio con
  prueba.
- **El formulario** (`player-form.tsx`): valida antes de enviar, no envía si no
  hay cambios, avisa del duplicado sin bloquear y se queda bloqueado mientras
  recarga para que un segundo toque no repita el alta (con prueba de navegador).
  La lógica ya está en `lib/utils/` con prueba. Cambian sus piezas, no su forma.
- **El servicio** (`portfolio.ts`): pide la fila de vuelta porque sin permiso la
  base no falla, deja el cambio en nada. No tocar.
- **El historial en llano** (`describeChange`, con prueba) y sus diez últimos.
- **Que el foco entre en el panel y no en la X**, y que la hoja mida siempre lo
  mismo para que «volver» caiga en el mismo sitio. Son decisiones, están
  comentadas, y hay que conservarlas al cambiar de pieza.

**Cómo partirlo**, en cuatro pasos pequeños y en este orden, porque los dos
primeros arreglan fallos sin cambiar nada a la vista y dejan el tercero fácil:

1. **La navegación, a una función pura con prueba**
   (`lib/utils/campograma-panel.ts`): los tipos de vista, y una función que,
   dada la vista y los datos, diga qué toca pintar (esta lista, este jugador, o
   «ya no está: vuelve aquí») y otra que diga la vista siguiente tras guardar,
   dar de baja, recuperar o cancelar. Arregla F4.1, F4.2 y F4.5, y deja escrito
   en un solo sitio lo que hoy está en siete.
2. **Las escrituras, a un gancho** (`use-portfolio-actions.ts`): alta, edición,
   baja y recuperar, con su recarga, su aviso y un «esperando» común. Arregla
   F4.3.
3. **Un archivo por vista** (`panel/player-card.tsx`, `player-history.tsx`,
   `panel-list.tsx`, `deactivate-form.tsx`…) y el panel reducido a elegir cuál
   pinta. Sin cambio visible.
4. **A Mochi, de una vez** (criterio 6): la ventana que salga de P4.1, el
   formulario con sus campos y desplegables, la baja y el duplicado. Ahí entran
   F4.6, F4.11 y F4.12 (la pieza de Mochi devuelve el foco y su X se llama como
   se le diga).

**Experiencia de uso.** El día 1 no pudo abrirlo y lo valoró por el código
(§3.11): solo decía que eran 925 líneas (654 y 271) y que fuera el `Drawer`.
Todo lo que sigue es nuevo:
- F4.1 a F4.3, F4.5 a F4.7, F4.11 y F4.12.
- **La ficha no tiene acción principal** (criterio 1). «Editar» y «Dar de baja»
  van a media ficha, entre los datos y el historial, del mismo tamaño; en el
  móvil hay que desplazar para verlos. Con Mochi: «Editar» fijo al pie, y «Dar
  de baja» en un «⋯», en rojo, como en la ficha de un diseño. En la de alguien
  de baja, «Recuperar» al pie.
- **Con el aviso de duplicado hay dos botones dorados a la vez**, «Sí, es otra
  persona» y «Dar de alta» apagado. Y el aviso no dice quién es el otro: pone
  «Ya hay alguien con ese nombre y año» y ofrece «Revisar», pero no hay nada que
  revisar, ni su categoría ni si está de baja. La app lo sabe (lo acaba de
  buscar).
- **La categoría sale dos veces en la ficha**, como rótulo encima del nombre y
  como dato (criterio 3).
- **«División» dice «Sin confirmar» en las 165 fichas, y ninguna tiene foto.**
  Son dos de los nueve campos del formulario, que nadie ha rellenado nunca
  (pregunta P4.2).
- **En las listas del panel, la situación es un punto de color sin texto.** La
  leyenda que lo explicaba se quitó en la fase E, y su `title` no existe en una
  pantalla táctil: un punto naranja junto a un nombre no dice «cedido». Tampoco
  la raya de color de la izquierda dice de qué línea es. En Lista, lo mismo va
  con palabras. Propuesta: la etiqueta de Lista también aquí.
- **Recuperar no deja deshacer ni dice qué va a pasar**: es inmediato, sin
  pregunta. Está bien por el criterio 2 (se deshace dando de baja otra vez),
  pero entonces al aviso le falta su «Deshacer».
- **La ficha de alguien de baja ofrece «Editar»** al lado de «Recuperar»
  (pregunta P4.4).
- **El panel no tiene dirección propia.** No se puede pasar el enlace a un
  jugador, y el «atrás» del navegador o del teléfono sale del campograma en vez
  de cerrar el panel. La ficha de un diseño sí la tiene (`?open=`). Pregunta
  P4.7.
- **En el móvil, los desplegables del formulario llevan letra de 14 px y los
  campos, de 16**, uno al lado del otro; y son de dos clases en la misma
  pantalla: la rueda del teléfono para la categoría de arriba y un menú propio
  dentro del formulario. El `Select` de Mochi los iguala.
- **La tarjeta del entrenador** está en su ficha.

**Prioridad.** Alta dentro de la capa, y la última en orden, como dice el plan.
Tiene ocho de los trece fallos y la única decisión de peso; cuesta, pero los
pasos 1 y 2 son baratos y se pueden hacer antes, sin esperar a Mochi ni a P4.1.

**Hecho cuando:**
- [ ] `grep -nE "from ['\"]@/components/ui/(dialog|sheet|button|input|select|textarea|label)['\"]" components/features/campograma/` no da nada.
- [ ] `components/ui/sheet.tsx`, borrado.
- [ ] Ningún archivo del panel pasa de 300 líneas, y la navegación tiene su prueba en `lib/utils/`.
- [ ] Una sola ventana para móvil y ordenador (criterio 5), con todo lo que abre en Mochi (criterio 6).
- [ ] Una acción principal por vista (criterio 1).
- [ ] Sus filas de la tabla 3, a cero.
- [ ] F4.1, F4.2, F4.3, F4.5, F4.6, F4.7, F4.11 y F4.12, cada uno con su prueba (los de navegador, con cartera inventada y el service worker bloqueado).
- [ ] P4.1, P4.2, P4.4, P4.6 y P4.7, decididas.
- [ ] En un iPhone de verdad: el teclado sobre el botón de guardar y los desplegables dentro de la ventana.
- [ ] Tipos, lint, pruebas y build pasan; capturas de las siete vistas en los dos tamaños y los dos temas, sin escribir en la base.

---

### Entrenadores y lo que queda (capa 4)

**Archivos:** `coaches.tsx` (68 líneas), la tarjeta del entrenador dentro de
`detail-panel.tsx` (líneas 322-334), `splitCoach` en `lib/utils/campograma.ts`
(con prueba); el «+» del móvil (`mobile-tab-bar.tsx:199`, que avisa al layout
con un evento); `ui/empty-state.tsx` y `ui/error-state.tsx`.

**Piezas viejas.**
- [Tabla 1][t1]: `collapse` → `Presence` (plegar la lista); `animations` → los
  muelles de Mochi (el giro de la flecha). `surface` se queda.
- [Tabla 2][t2]: botones a mano, dos (plegar y cada fila); animación
  (framer-motion).
- [Tabla 3][t3]: `coaches` tab. 1.
- [Tabla 4][t4]: nada.
- Mochi tiene `Accordion`, que es justo «un título que despliega una lista»:
  mirar si cubre el uso antes de montarlo con `Presence`.

**Estructura.** Pequeño y sin problema. **No rehacer.** Que el entrenador sea
una línea de texto de la categoría («Nombre — Equipo») que la app parte en dos
es suficiente mientras haya uno; y hoy hay uno, en cuatro categorías. El evento
con el que el «+» avisa al layout está bien y explicado: la barra vive fuera.

**Experiencia de uso.** Nuevo (el día 1 no lo miró):
- **La ficha del entrenador sobra.** Abre el panel entero para decir «Rol:
  Entrenador», el equipo y la categoría; la fila desplegada ya dice el nombre y
  el equipo. Sin ella el panel pasa de siete vistas a seis.
- **Una sección plegable para un solo entrenador**, al pie de las dos pantallas:
  dos toques para leer un nombre. Con uno o dos, mejor a la vista (pregunta
  P4.8).
- No se editan desde la app, y el buscador no los encuentra (dice «Buscar
  jugador o club», así que no engaña).
- **«La cartera está vacía» y «No se pudo cargar la cartera»** usan las piezas
  de la capa 1, con su F1.8.

**Prioridad.** Baja.

**Hecho cuando:**
- [ ] `grep -nE "from ['\"]@/components/ui/(collapse|animations)['\"]" components/features/campograma/coaches.tsx` no da nada.
- [ ] Su fila de la tabla 3, a cero.
- [ ] Decidida P4.8; si la ficha del entrenador se quita, `CoachCard` y su vista, borradas.
- [ ] Tipos, lint, pruebas y build pasan; capturas en los dos tamaños y los dos temas.

---

### Preguntas para Mario (capa 4)

- **P4.1 · El panel: ¿lateral, o la misma ventana que la ficha de un diseño?**
  Es la decisión 5 del plan y la 3 del día 1, que son la misma. Con Mochi hay
  dos piezas: su panel lateral (de toda la altura también en el móvil, con X y
  botones fijos al pie) o su ventana (hoja en el móvil y centrada en el
  ordenador, que es lo que ya es la ficha de un diseño). Recomendado: el panel
  lateral, porque aquí se va de un jugador a otro y en el formulario hace falta
  toda la altura. El precio: «una ficha» se abriría de dos maneras en la app.
- **P4.2 · «Foto» y «División»:** nadie los ha rellenado (0 de 165). ¿Se quedan
  en el formulario y en la ficha, pasan a un «Más» plegado, o se quitan hasta
  que hagan falta?
- **P4.3 · En Lista, ¿las señales filtran la lista** en vez de abrir otra lista
  en el panel? En Campo seguirían como están.
- **P4.4 · ¿Se puede editar a alguien que está de baja?** Hoy la app lo ofrece.
- **P4.5 · El dorado como texto** en las cifras que salen al buscar (pestañas y
  «También en»): ¿entra en la regla de «solo la acción principal»? Es la
  pregunta 8 de la capa 1, aquí.
- **P4.6 · Cerrar el formulario con algo escrito** (F4.6): ¿pregunta antes,
  guarda un borrador como Crear diseños, o simplemente no se cierra al tocar
  fuera? Recomendado: que no se cierre al tocar fuera y pregunte con Esc.
- **P4.7 · ¿Un enlace a cada jugador?** Que la dirección cambie al abrir una
  ficha, para poder pasarla y para que «atrás» cierre el panel en vez de salir.
- **P4.8 · Los entrenadores:** ¿van a ser más y se editarán desde la app, o se
  quedan en uno o dos? De eso depende que sigan como sección plegable o pasen a
  una línea a la vista.

### Notas para la capa Final

- **Orden dentro de esta capa:** primero los fallos que no dependen de Mochi ni
  de ninguna decisión (F4.4, F4.8, F4.9, F4.10, F4.13 y los pasos 1 y 2 del
  panel, que se llevan F4.1, F4.2, F4.3 y F4.5); después la barra de arriba;
  el panel a Mochi, al final, cuando esté P4.1.
- **El campograma es la zona con menos deuda de estructura de la app** y la que
  tiene cero piezas de Mochi. El trabajo aquí es sobre todo de cambio de piezas,
  salvo el panel.
- **Lo que le falta a Mochi para esta capa** ya estaba pedido: botones en la
  cabecera de sus ventanas y un tono de aviso. No hace falta nada nuevo.
- **Para probar sin tocar la base:** el guion de `e2e/campograma.spec.ts`
  (`conCarteraEditable`) vale tal cual para capturar; el alta, la edición, la
  baja y la recuperación se ven enteras con la cartera inventada.

---

## Plantilla para las capas 1 a 4

Una ficha por pantalla, en el apartado de su capa (`## Capa N · …`). Lo que ya
esté en la auditoría del día 1 se enlaza, no se copia.

```markdown
### <Pantalla> (capa N)

**Archivos:** las páginas y componentes que la forman (y su esqueleto de carga).

**Piezas viejas.** Lo que sale de la capa 0 para esta pantalla, con enlace a su fila:
- Tabla 1: cada pieza antigua que usa → la de Mochi, o «Mochi no la tiene» (1c).
- Tabla 2: los duplicados que la tocan y cuál se queda.
- Tabla 3: sus restos visuales, con el número de cada columna.
- Tabla 4: el código sin uso que cae con ella.
- Lo que Mochi no cubre y bloquea algo (pedido a Mochi o rodeo en la app).

**Estructura.** Qué mezcla cada archivo grande (tabla 5) y cómo partirlo: la
lógica a `lib/utils/` en funciones puras con prueba; el componente, solo pantalla.

**Experiencia de uso.** Solo lo que NO esté en `auditoria-ux-mochi-2026-12-01.md`
(enlazar su apartado: §3.x). Si no hay nada nuevo, se dice.

**Prioridad.** Alta, media o baja, con el porqué en una línea: cuánto se usa la
pantalla, si hay un fallo que se pueda reproducir y cuánto cuesta.

**Hecho cuando:**
- [ ] Sin imports antiguos que tengan pieza en Mochi:
      `grep -nE "from ['\"]@/components/ui/(<piezas de 1a y 1b>)['\"]" <archivos>` no da nada.
- [ ] Sus filas de la tabla 3 a cero en mono, tab., tinte, glass, xl+, [ ] y pulsa
      (repetir las búsquedas sobre sus archivos), salvo lo justificado por escrito.
- [ ] Un solo sistema por cosa (tabla 2) dentro de la pantalla.
- [ ] El código sin uso que le toca, borrado.
- [ ] Tipos, lint, pruebas y build pasan.
- [ ] Capturas en 390×844 y 1440×900, en claro y en oscuro, sin escribir en la base.
- [ ] Lo de la auditoría del día 1 que le toque, hecho o anotado como decisión.
```

---

## Anexo: el script de los radios en lo que se pulsa

La columna **pulsa** de la tabla 3 necesita saber en qué etiqueta está cada
clase, y una búsqueda de una línea no lo sabe (una etiqueta ocupa varias líneas
y un `=>` dentro de `onClick` engaña a un `grep`). Este script recorre los
archivos, lee cada etiqueta respetando llaves y comillas y cuenta los radios
`lg`, `md`, `sm`, `xl+` o a medida de las que se pulsan. Se guarda donde se
quiera fuera del repo y se ejecuta desde la raíz con
`node pulsa.mjs . app components lib`.

```js
// Radios que no son píldora dentro de la etiqueta de algo que se pulsa.
import fs from 'node:fs'; import path from 'node:path'
const [,, root, ...dirs] = process.argv
const PRESS = /^(button|a|Link|Button|AppButton|motion\.button|motion\.a|summary|label|SelectTrigger|TabsTrigger|TabsTriggerSliding|DropdownMenuItem|DropdownMenuTrigger|PopoverTrigger|DialogTrigger)$/
const RADIUS = /(?<![\w-])rounded(?:-[trblse]{1,2})?-(?:lg|md|sm|xl|2xl|3xl|\[[^\]]+\])(?![\w-])/g
function openTags(src) {
  const out = [], re = /<([A-Za-z][\w.]*)\b/g
  let m
  while ((m = re.exec(src))) {
    let i = re.lastIndex, depth = 0, q = null
    for (; i < src.length; i++) {
      const c = src[i]
      if (q) { if (c === q && src[i - 1] !== '\\') q = null; continue }
      if (c === '"' || c === "'" || c === '`') { q = c; continue }
      if (c === '{') depth++
      else if (c === '}') depth--
      else if ((c === '>' || c === '<') && depth === 0) break
    }
    out.push({ name: m[1], attrs: src.slice(re.lastIndex, i) })
  }
  return out
}
function walk(d) {
  for (const e of fs.readdirSync(d, { withFileTypes: true })) {
    const p = path.join(d, e.name)
    if (e.isDirectory()) walk(p)
    else if (p.endsWith('.tsx')) {
      let n = 0
      for (const t of openTags(fs.readFileSync(p, 'utf8')))
        if (PRESS.test(t.name)) n += (t.attrs.match(RADIUS) || []).length
      if (n) console.log(n, path.relative(root, p))
    }
  }
}
dirs.forEach((d) => walk(path.join(root, d)))
```

Da 34 en 18 archivos el 2026-12-02. Su límite: no ve las clases guardadas en una
variable fuera de la etiqueta.
