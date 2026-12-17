-- 064 · El rol Agente solo lee, y el historial solo lo escribe la base
--
-- Spec: docs/superpowers/specs/2026-12-17-invitacion-de-grupo-design.md, paso 1.
--
-- Hasta hoy todo Agentes podía dar de alta y editar jugadores de la cartera (051). Van a
-- entrar personas que solo consultan (Mario, 2026-12-17), así que escribir pasa a un
-- permiso propio, `editar_campograma`, que tiene el rol de Agentes que ya reparte roles.
-- Se localiza por ese permiso, nunca por su nombre. Dar de baja sigue aparte
-- (`dar_de_baja_jugadores`, lo guarda el trigger de la 051).
--
-- `main` no se rompe: allí el botón sale a todo Agentes, pero nadie tiene hoy el rol
-- Agente, y a un Responsable la base le sigue dejando.
--
-- Deshacer: volver a crear las dos políticas con `in_department(auth.uid(), 'agentes')`,
-- borrar el permiso de `role_permissions` y devolver la política del historial.

insert into public.role_permissions (role_id, permission)
select rp.role_id, 'editar_campograma'
from public.role_permissions rp
where rp.permission = 'gestionar_agentes'
on conflict do nothing;

do $$
begin
  if not exists (select 1 from public.role_permissions where permission = 'editar_campograma') then
    raise exception 'Ningún rol ha recibido editar_campograma: la cartera se quedaría sin nadie que la edite';
  end if;
end $$;

drop policy portfolio_players_insert_agentes on public.portfolio_players;
create policy portfolio_players_insert_editores on public.portfolio_players
  for insert to authenticated
  with check (public.has_permission(auth.uid(), 'editar_campograma'));

drop policy portfolio_players_update_agentes on public.portfolio_players;
create policy portfolio_players_update_editores on public.portfolio_players
  for update to authenticated
  using (public.has_permission(auth.uid(), 'editar_campograma'))
  with check (public.has_permission(auth.uid(), 'editar_campograma'));

-- El historial lo escriben dos triggers SECURITY DEFINER (`log_design_audit` y
-- `log_rbac_audit`), que no pasan por la RLS. La app no inserta nunca en él.
drop policy audit_log_insert_staff on public.audit_log;
revoke insert, update, delete, truncate on public.audit_log from anon, authenticated;
