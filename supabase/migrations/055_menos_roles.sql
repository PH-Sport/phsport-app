-- 055 · Menos roles: dos por departamento, y la cuenta de desarrollador sin rol
--
-- Decisión de Mario del 2026-11-16 (§7 de noviembre de docs/estado-y-traspaso.md).
-- Había cinco roles y sobraba uno: «Diseñador senior» solo se diferenciaba de
-- «Diseñador» en que podía invitar, y no lo tenía nadie. Invitar se queda en los
-- gestores. Quedan cuatro: Gestor y Diseñador en creativo, Director y Agente en
-- Agentes.
--
-- Tres cambios:
--
-- 1. Fuera «Diseñador senior». Comprobado antes de escribir esto: ninguna persona
--    lo tiene y ninguna invitación lo usa. Sus permisos se borran solos (cascada) y,
--    si la cuenta de desarrollador lo tuviera puesto como rol de prueba, vuelve a
--    Acceso total (`on delete set null`). Si alguien lo tuviera, `profile_roles` lo
--    impide (`restrict`) y la migración falla entera, que es lo que debe pasar.
--
-- 2. «Gestor creativo» pasa a llamarse «Gestor». Nada compara nombres de rol (la
--    regla de `.claude/rules/permisos.md`): es solo lo que se lee en pantalla.
--
-- 3. La cuenta de desarrollador deja de tener rol real. Su acceso ya no salía de
--    él sino de la marca `is_dev` (053), y ese rol la metía en las listas de
--    personas (Miembros) como si fuera un gestor más. Quedan tres gestores; la
--    guardia `assert_role_manager_remains` sigue impidiendo quedarse sin ninguno.
--    `main` no lo nota: todavía lee `profiles.role`, que no se toca.
--
-- No cambia ningún permiso de nadie que no sea la cuenta de desarrollador.
--
-- Para revertirlo: volver a crear el rol «Diseñador senior» (creativo) con
-- `invitar_personal` y `recibir_asignaciones`, renombrar «Gestor» a «Gestor
-- creativo» y devolver a la cuenta de desarrollador su fila en `profile_roles`.

delete from public.roles
where name = 'Diseñador senior' and department = 'creativo';

update public.roles
set name = 'Gestor'
where name = 'Gestor creativo' and department = 'creativo';

delete from public.profile_roles
where profile_id in (select id from public.profiles where is_dev);
