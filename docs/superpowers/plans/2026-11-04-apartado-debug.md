# Apartado Debug: elegir con qué rol trabaja la cuenta de desarrollador. Plan

> **Para agentes:** SUB-SKILL OBLIGATORIA: usar superpowers:executing-plans para ejecutar este plan tarea por tarea. Los pasos usan casillas (`- [ ]`) para el seguimiento.

**Estado:** hecho el 2026-11-04, con la migración 054 aplicada. Lo hecho y lo no comprobado, en el §5 de noviembre del estado. El diseño se acordó con Mario en el chat ese día («Comienza con todo ello. Todo tuyo»).

**Objetivo:** que Mario elija en Ajustes con qué rol trabaja y que la base lo trate de verdad como ese rol, sin crear cuentas. Es el comienzo del perfil debug (pendiente 6 del estado) y sustituye a «Ver como» en el menú de la cuenta.

**Arquitectura:** una columna `profiles.dev_role_id` que solo se escribe con la función `set_dev_role`, y que `has_permission` e `in_department` obedecen cuando la cuenta tiene la marca `is_dev`. `deriveAccess` hace lo mismo en la app, así que la cara, el menú y la puerta de cada pantalla siguen solos. El apartado vive al final de Ajustes → General.

**Tecnología:** Supabase (migración 054), Next.js, los componentes de `components/ui/`.

**Spec:** este plan, más lo acordado en el chat; el contexto, en el pendiente 6 y el §3 de noviembre de `docs/estado-y-traspaso.md`.

## Restricciones globales

- La base es la de producción. La 054 solo añade. Las otras ocho cuentas tienen que dar exactamente lo mismo antes y después, en cada permiso y departamento.
- **La 054 se aplica antes de subir el código:** `PROFILE_WITH_ROLES_SELECT` pide la columna nueva, y sin ella no carga ningún perfil de la app.
- `recibir_asignaciones` nunca vale en la base para una cuenta con la marca por este camino: la ruta de reasignar lo pregunta por otra persona y la cuenta valdría de destino. En la app sí, porque es lo que da la cara de diseñador.
- Siempre se puede volver: el apartado depende de `is_dev`, no del rol elegido.
- Nunca comparar nombres de rol. La lista sale de la base con `useRoles`.
- El repositorio es público: ningún dato de un jugador en un archivo versionado.
- Solo rutas explícitas al commit, en `preview`. No se sube hasta que Mario lo pida.

## Foco de la revisión

1. Una cuenta sin la marca, aunque tenga `dev_role_id` relleno, no obtiene nada por esa columna.
2. Nadie sin la marca puede escribir `dev_role_id`, ni directamente ni con `set_dev_role`.
3. Probando un rol, los roles reales de la cuenta dejan de sumar: como Agente no se ven diseños.
4. Con el rol Diseñador la cuenta no vale como destino de una asignación.
5. Elegir persona y elegir rol no se pisan: al elegir rol se sale de la persona.

---

### Task 1: las reglas de la base

**Archivos:** Crear `supabase/migrations/054_cabina_rol_de_prueba.sql`.

- [x] Columna `dev_role_id`, función `set_dev_role` y las dos funciones de permisos reescritas.
- [x] Se comprueba en la tarea 4: no se puede ejecutar sin aplicarla.
- [x] Commit.

### Task 2: la app sigue al rol elegido

**Archivos:** Modificar `lib/utils/access.ts`, `lib/utils/access.test.ts`, `lib/utils/navigation.test.ts`.

- [x] Pruebas que fallan: probando Agente solo hay Agentes y su cara es la de agente; Director puede dar de baja; Diseñador tiene cara de diseñador; Gestor no ve Agentes; sin rol de prueba sigue el acceso total; sin la marca, el rol de prueba no vale; un JUGADOR no obtiene nada; `normalizeProfile` traduce `dev_role`, y descarta un departamento desconocido.
- [x] Implementar `dev_role` en el perfil, el select y `deriveAccess`.
- [x] Tipos, lint, pruebas. Commit.

### Task 3: el apartado Debug

**Archivos:** Crear `components/features/account/debug-section.tsx`. Modificar `app/(dashboard)/ajustes/page.tsx`, `components/layout/view-as-pill.tsx`, `components/layout/user-menu.tsx`, `lib/auth/view-as-context.tsx`. Borrar `components/layout/view-as-menu-section.tsx`.

- [x] Selector de rol: «Acceso total» y los roles de la base. Al elegir: `set_dev_role`, limpiar la caché SWR y recargar en la entrada de ese rol.
- [x] Selector de persona («Ver como», solo visual): lo que había en el menú de la cuenta, aquí, con su aviso. Elegir rol sale de la persona.
- [x] La píldora de la barra avisa también del rol de prueba, con salida de un clic.
- [x] Fuera «Ver como» del menú de la cuenta, en escritorio y en móvil.
- [x] Tipos, lint, pruebas, build. Commit.

### Task 4: revisión y base

- [x] Revisión con contexto limpio, y una tanda de arreglos si hace falta.
- [x] Huella de permisos de todas las cuentas antes de aplicar.
- [x] Aplicar la 054.
- [x] Huella después: las ocho sin la marca, iguales; la cuenta con la marca, igual que antes con el rol a nulo.
- [x] Sesiones simuladas en una transacción que se deshace: con cada rol de prueba, lo que puede y lo que no; una cuenta sin la marca no escribe la columna ni llama a la función.

### Task 5: navegador y documentación

- [x] Prueba versionada del apartado, sin escribir en la base.
- [x] Recorrido real con la sesión de Mario, cambiando de rol con la interfaz y dejándolo en Acceso total. Comprobar en la base que queda en nulo.
- [x] Estado (§5 de noviembre, pendientes 6 y 11), regla de permisos, este plan.
- [x] Commit. No se sube sin que Mario lo pida.
