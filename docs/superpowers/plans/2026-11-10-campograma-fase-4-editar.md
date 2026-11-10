# Campograma, fase 4: editar. Plan de implementación

> **Para agentes:** SUB-SKILL OBLIGATORIA: usar superpowers:executing-plans para ejecutar este plan tarea por tarea. Los pasos usan casillas (`- [ ]`) para el seguimiento.

**Estado:** hecho el 2026-11-10. Lo hecho y lo no comprobado, en el §6 de noviembre del estado.

**Objetivo:** que los agentes den de alta, cambien y den de baja jugadores desde la app, con aviso de duplicado e historial. Además, el ajuste de navegación que pidió Mario ese día: Campo y Lista pasan de la barra de la pantalla a la navegación de la app.

**Arquitectura:** sin migración. Las reglas ya están en la base desde la 051: quién da de alta y edita (todo Agentes), quién da de baja y recupera (`dar_de_baja_jugadores`), las fechas y el autor de la baja (trigger `guard_portfolio_deactivation`) y el historial (trigger `log_portfolio_change`). La app escribe directamente en `portfolio_players` bajo esas reglas, sin rutas de servidor: no hay nada que decidir allí que la base no decida ya. La lógica nueva va en `lib/utils/campograma.ts`, con sus pruebas.

**Tecnología:** Next.js 15, SWR, Supabase, los componentes de `components/ui/`.

**Spec:** `docs/superpowers/specs/2026-10-11-campograma-en-la-app-design.md`, §5 y §6. La fase 3, en el §4 de noviembre del estado.

## Restricciones globales

- **La base es la de producción y la cartera es real.** Las pruebas de navegador no escriben: las altas, cambios y bajas se prueban sirviendo respuestas inventadas con `page.route` y comprobando lo que la app envía. Las reglas de la base se prueban con sesiones simuladas en una transacción que se deshace.
- **El repositorio es público:** ningún dato de un jugador en un archivo versionado. Las pruebas usan nombres inventados.
- **Nadie borra filas.** La baja guarda fecha, motivo y quién; la recuperación deja el rastro en el historial.
- Lo que falta se guarda vacío y se enseña «sin confirmar». No se rellena nada.
- No se deduplica por nombre: el duplicado avisa y pregunta, nunca bloquea ni junta.
- Tras cada tarea: tipos, lint y pruebas; `npm run build` en las de pantalla. El pintado se mide sobre `npm run build && npm start`.
- Solo rutas explícitas al commit, en `preview`. No se sube hasta que Mario lo pida.

## Foco de la revisión

1. Un agente sin permiso de baja no ve el botón, y si llama a la base igualmente, la base lo rechaza con un aviso legible.
2. Guardar un formulario sin cambios no ensucia el historial ni da error.
3. Cambiar la situación de «cedido» a «ninguna» borra el destino (la base exige las dos cosas a la vez).
4. Un año escrito con dos cifras, con espacios o fuera de 1930–2030 se rechaza en el formulario antes de llegar a la base.
5. Pasar de Campo a Lista por la navegación conserva la categoría y la búsqueda.

---

### Task 1: Campo y Lista en la navegación

**Archivos:** Crear `app/(dashboard)/campograma/layout.tsx`, `app/(dashboard)/campograma/lista/page.tsx`. Modificar `app/(dashboard)/campograma/page.tsx`, `lib/utils/navigation.ts` y su prueba, `components/layout/app-sidebar.tsx`, `components/layout/mobile-tab-bar.tsx`, `lib/ui/section-label.ts`, `components/features/campograma/toolbar.tsx`, `e2e/campograma.spec.ts`.

**Decisiones:**
- Dos rutas, `/campograma` (Campo) y `/campograma/lista` (Lista). En la navegación: «Campo» y «Lista». El título de la pantalla sigue siendo «Campograma».
- **La categoría, la búsqueda, el orden de la lista y el panel viven en el layout de `/campograma`,** que Next conserva al pasar de una ruta a otra. Así se mantienen al cambiar de vista.
- **La entrada activa es la de la ruta más larga que encaje:** con el criterio de hoy, en `/campograma/lista` se encenderían las dos.
- Fuera el selector Campo/Lista de la barra de la pantalla.
- Con Acceso total, la barra de abajo tendría cinco entradas. Se mide en un iPhone de 375 de ancho; si no caben, se le cuenta a Mario antes de decidir nada.

- [x] Pruebas que fallan: `navKeysFor` da `['campo', 'lista']` a un agente y cinco entradas a la cuenta con acceso total; la función que elige la entrada activa prefiere la ruta más larga.
- [x] Implementar. Ajustar `e2e/campograma.spec.ts`, que cambiaba de vista con las pestañas.
- [x] Comprobar en pantalla, en iPhone SE, iPhone 15 y escritorio: con la cuenta de prueba como Agente y con Acceso total. Commit.

### Task 2: la lógica del formulario, el duplicado y el historial

**Archivos:** Modificar `lib/utils/campograma.ts` y su prueba.

- [x] `validatePlayerForm(form)`: nombre, demarcación y categoría obligatorios; año de cuatro cifras entre 1930 y 2030 o vacío; destino obligatorio si está cedido.
- [x] `toPlayerWrite(form)`: recorta, vacío a nulo, y sin destino si no está cedido.
- [x] `findDuplicates(players, form, excludeId)`: mismo nombre sin tildes ni mayúsculas y mismo año, también entre los de baja.
- [x] `describeChange(change, categories)`: una línea por campo, con las etiquetas de demarcación, categoría y situación, y «sin confirmar» para lo vacío.
- [x] Cada una con su prueba antes. Commit.

### Task 3: leer y escribir

**Archivos:** Crear `lib/services/portfolio.ts`, `lib/hooks/use-player-history.ts`. Modificar `lib/hooks/use-portfolio.ts`.

- [x] `createPlayer`, `updatePlayer`, `deactivatePlayer(id, reason)`, `reactivatePlayer(id)`. Los errores de la base se traducen a un aviso legible: sobre todo, el de baja sin permiso.
- [x] Los de baja, solo para quien puede recuperarlos. El historial de un jugador: los diez últimos cambios, con el nombre de quien los hizo.
- [x] Tras escribir, se revalida la cartera. Commit.

### Task 4: alta y edición

**Archivos:** Crear `components/features/campograma/player-form.tsx`. Modificar `detail-panel.tsx`, el layout de `/campograma` y `mobile-tab-bar.tsx`.

**Decisiones:**
- **«Nuevo jugador»:** en escritorio, un botón junto al título. En móvil, el «+» de la barra de abajo: en el campograma crea un jugador, y en las pantallas de creativo sigue creando diseños. Solo para quien es de Agentes.
- **«Editar»** en la ficha abre el mismo formulario relleno. Se puede cambiar cualquier dato, también la división y la foto (URL), que el spec §6 incluye.
- **El formulario usa el mismo panel:** hoja inferior en móvil, más alta que la de consulta para que quepa con el teclado fuera; panel lateral en escritorio.
- **Duplicado:** al guardar, si hay alguien con el mismo nombre y año, el formulario pregunta «¿Es otra persona?», con un botón para guardar igualmente.

- [x] Implementar y comprobar con respuestas inventadas: lo que se envía al dar de alta y al editar, el aviso de duplicado, y que guardar sin cambios no da error. Commit.

### Task 5: baja, recuperación y lista de bajas

**Archivos:** Modificar `detail-panel.tsx`, `toolbar.tsx` y el layout.

**Decisiones:**
- **«Dar de baja»** en la ficha, solo para quien tiene el permiso. Pide el motivo y confirmación.
- **La lista de bajas es un contador más, «De baja»,** junto a cedidos y pendientes, y solo lo ve quien puede recuperar. Desde ella se abre la ficha, con «Recuperar».

- [x] Implementar y comprobar con respuestas inventadas, como Agente y como Director (rol de prueba del apartado Debug, sin escribir). Commit.

### Task 6: historial en la ficha

**Archivos:** Modificar `detail-panel.tsx`.

- [x] «Últimos cambios» al final de la ficha: quién, cuándo, y qué pasó de qué a qué. El alta, la baja y la recuperación, con su nombre. Commit.

### Task 7: comprobación y cierre

- [x] En la base, con sesiones simuladas que se deshacen: el recorrido entero como Agente y como Director, con lo que debe dejar y lo que no.
- [x] Pruebas de navegador en los cuatro motores. Buscar nombres de la cartera en lo escrito en la fase.
- [x] Revisión con contexto limpio y una tanda de arreglos.
- [x] Documentación: §6 de noviembre del estado, pendientes 13 y 14, el spec, el README si cambia lo que hace el producto, y este plan. Commit.

## Fuera de este plan

- Retirar el campograma suelto (fase 6): va después del paso a producción.
- Que los agentes reales usen esto: también después del paso a producción.
- La foto subida como archivo: aquí solo una URL, como en el suelto.
