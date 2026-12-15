-- 060 · El recordatorio de plazos vuelve a funcionar, con un solo aviso por persona
--
-- Decisión de Mario del 2026-12-03 (P3.1: se arregla) y del 2026-12-15 (uno por
-- persona y encendido ya).
--
-- Qué pasaba: la tarea de cada mañana preguntaba por el estado «CANCELLED», que se
-- quitó de la base en enero. Fallaba antes de avisar a nadie: 329 mañanas seguidas
-- desde el 2026-01-21.
--
-- Qué cambia:
--
-- 1. Deja de preguntar por ese estado.
-- 2. Un aviso por persona y no uno por diseño. Un sábado normal hay quien tiene 14 o
--    más entregas, y cada aviso sale por la campana, el móvil y el correo: tal como
--    estaba, habrían sido 14 de cada. Con uno solo, el aviso nombra el diseño como el
--    resto de la app: el jugador y, si no tiene, el título.
-- 3. Sale a las 8:00 de España todo el año. El programador de la base va en hora
--    universal (antes: las 9:00 en invierno y las 10:00 en verano), así que se llama a
--    las 6 y a las 7 y solo trabaja la vez que en Madrid son las 8. La condición va en
--    la llamada y no en la función para poder probarla a cualquier hora.
--
-- No avisa al aplicarse: el primer aviso es el de la mañana siguiente. Cada diseño
-- avisa una vez (`deadline_notified`); si le cambian la fecha, vuelve a contar.
--
-- Para apagarlo: select cron.alter_job(job_id := <id>, active := false);

create or replace function public.check_upcoming_deadlines()
 returns void
 language plpgsql
 security definer
 set search_path to ''
as $function$
declare
  v_aviso record;
begin
  for v_aviso in
    with avisados as (
      update public.designs d
      set deadline_notified = true
      where d.designer_id is not null
        and d.deadline_notified = false
        and d.status <> 'DELIVERED'
        and d.deadline_at > now()
        and d.deadline_at <= now() + interval '24 hours'
      returning
        d.designer_id,
        coalesce(nullif(btrim(d.player), ''), nullif(btrim(d.title), ''), 'Sin título') as nombre
    )
    select a.designer_id, count(*) as cuantos, min(a.nombre) as nombre
    from avisados a
    group by a.designer_id
  loop
    insert into public.notifications (user_id, type, title, message, link)
    values (
      v_aviso.designer_id,
      'deadline',
      'Fecha límite próxima',
      case
        when v_aviso.cuantos = 1 then '«' || v_aviso.nombre || '» vence en menos de 24 horas'
        else 'Tienes ' || v_aviso.cuantos || ' diseños que vencen en menos de 24 horas'
      end,
      '/mi-semana'
    );
  end loop;
end;
$function$;

select cron.alter_job(
  job_id := jobid,
  schedule := '0 6,7 * * *',
  command := $cmd$select public.check_upcoming_deadlines() where extract(hour from now() at time zone 'Europe/Madrid') = 8$cmd$
)
from cron.job
where command ilike '%check_upcoming_deadlines%';
