-- Mario lo encendió el 2026-12-17, con la invitación de grupo ya en producción. Desde aquí,
-- pedir entrar avisa a quien puede aceptar, y aceptar manda el correo «Ya tienes acceso».
-- Antes de ensayar altas, vuelve a ponerlo en falso: si no, avisa a gente de verdad.
create or replace function public.access_notices_live()
returns boolean
language sql
stable
set search_path to ''
as $function$ select true $function$;
