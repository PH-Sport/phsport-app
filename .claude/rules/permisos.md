---
paths:
  - "lib/utils/access.ts"
  - "lib/auth/**"
  - "app/api/**"
  - "supabase/migrations/**"
---

# Permisos

**Los permisos se definen en un solo sitio: `lib/utils/access.ts`.** La base
guarda qué roles hay y qué permisos tiene cada uno, y eso solo lo cambia una
migración (decisión de Mario: sin pantalla de roles); el código dice qué
permisos existen, y Ajustes → Miembros solo elige el rol de cada persona. Hay
cuatro roles, dos por departamento (Gestor y Diseñador; Responsable —hasta la 058, «Director»— y Agente, desde la
055); la frase que explica cada uno al elegirlo sale de sus permisos
(`roleSummary`), así que un permiso nuevo necesita su frase en `PERMISSION_PHRASE`. Para
preguntar «¿puede?»: en cliente `useAuth().access.can('…')`, en rutas de API
`loadAccess(supabase, userId)`, y en la base `has_permission(uid, '…')` dentro
de las políticas. Nunca comparar nombres de rol: un rol se puede renombrar.

**Los permisos de Agentes van aparte de los de creativo** (`invitar_agentes`,
`gestionar_agentes`), porque `gestionar_roles` abre también borrar cuentas, la
auditoría y los avisos, y un responsable de Agentes no debe tener nada de eso. Repartir un rol
se hace **por departamento**, con `set_department_role`; `set_profile_roles`
reemplaza todos los roles de la persona y borraría los del otro departamento, así
que la app no lo llama. Qué ruta es de qué departamento lo dice
`lib/utils/navigation.ts`, y de ahí salen la navegación y la puerta de cada
pantalla.

**La cuenta de desarrollador (`is_dev`) es admin absoluto** (migración 053):
todos los departamentos y todos los permisos que tenga algún rol, menos
`recibir_asignaciones`, sin tener rol en ellos. Lo deciden `has_permission`,
`in_department` e `is_staff` en la base y `deriveAccess` en la app: si cambias
uno, cambia el otro. La marca solo se pone desde el panel de Supabase; no abras
nunca una vía para escribirla desde el cliente (columna, función, ruta o una
política de INSERT en `profiles`, que hoy no tiene), porque es la llave de todo.
**No tiene rol real** (055): no le des uno, o volverá a salir en Miembros como un
gestor más. Con acceso total trabaja por **vistas** (Marketing o Agentes, cookie
`phsport-vista`, `devViewFor` en `navigation.ts`): la vista solo filtra la navegación
y la pantalla de entrada, nunca permisos.
La misma vista la tiene quien tiene rol en **dos departamentos** (`usesDepartmentView`; Diego,
2026-12-18), que la elige en el selector del perfil (`department-switch.tsx`).

**Todo lo que es solo de esa cuenta está en `/ajustes/debug`**: la vista, el rol de prueba
y ver la app como una persona. Se entra con cinco toques seguidos en la versión, al final
de Ajustes; a los demás los toques no les hacen nada y la dirección les lleva a Ajustes. Lo
decide `isDevAccount` (`access.ts`), que mira la cuenta real y no lo que puede en ese
momento: con un rol de prueba puesto o viendo la app como una persona hay que poder
volver a entrar para quitarlo. La otra salida es la píldora de arriba
(`view-as-pill.tsx`). Si cambias una, deja siempre la otra.

**Esa cuenta puede estar probando un rol** (`profiles.dev_role_id`, migración 054,
se elige en Debug): mientras tanto cuenta ese rol y nada más, ni sus roles
reales ni el acceso total, en la base y en la app. Por eso una política o una función
nueva no debe leer `profile_roles` para preguntar por quien llama: tiene que pasar por
`has_permission` o `in_department`, o la prueba dejará de valer. Para recorrer personas,
sí se leen los roles reales: la cuenta no debe aparecer en listas ajenas.

**Revisión está escondida al equipo** desde la primera salida (Mario, 2026-12-16): solo la
ve la cuenta de desarrollador, y no mientras prueba un rol. No es un permiso, es un
interruptor: `REVIEW_OPEN_TO_TEAM` en `access.ts`, que da `access.review`. De él salen la
pestaña, la ruta, subir desde la ficha, el número y la fila de Ajustes → Avisos: algo nuevo
de Revisión pregunta por `access.review`. Para abrirla, el interruptor y los avisos
(`review_notices_live()`, 057) **a la vez**.

**Entrar en la app son dos cosas: tener cuenta y tener rol.** Con un enlace de grupo
(`create_invitation` con plazas, 065) la cuenta nace sin rol y espera a que la acepten:
`is_staff` es falso y no lee nada de nadie. La app le enseña la espera
(`access-gate.tsx`, con `isStaff`), y toda política o ruta nueva tiene que contar con que
esas cuentas existen: «tiene sesión» no quiere decir «es del equipo». Aceptan quienes
invitan a ese departamento (`can_admit`); repartir roles no basta. Un enlace de grupo solo
da un rol de Agentes **sin ningún permiso** (`is_group_role`): si a Agente se le da uno,
los enlaces de grupo dejan de funcionar, y es a propósito. Quitar el acceso es quitar el
rol (`remove_department_access`), no borrar la cuenta. El registro de quién entró con qué
invitación (`invitation_uses`) lo mantiene un disparador de `profile_roles`: no lo escribas
a mano. Una cuenta solo nace de una invitación (066): crearla desde el panel de Supabase da
error. Sus avisos tienen interruptor, `access_notices_live()`, encendido desde la 067: apágalo
antes de ensayar altas.

**La cartera de Agentes** (`portfolio_*`, migraciones 051 y 064): verla es de todo el
departamento (`in_department(…, 'agentes')`); dar de alta y editar, de quien tenga
`editar_campograma`, que es de Responsable: un Agente solo consulta. Y dar de baja
y recuperar es `dar_de_baja_jugadores`, de Responsable. Esa diferencia la guarda un
trigger, no la RLS, porque la RLS no distingue columnas. Creativo solo llega a
`portfolio_names()` (nombre y equipo).

**El Mercado** (`market_*`, migraciones 058 y 059) va igual que la cartera: lo **lee**
todo Agentes y solo **escribe** quien tenga `editar_mercado`, que es de Responsable
(decisión de Mario, 2026-12-14: lectura por defecto, edición para unos pocos). Aquí
sí basta la RLS, porque el permiso es para la fila entera. Sin permiso, un UPDATE o
un DELETE no falla, se queda en cero filas: el cliente pide la fila de vuelta y lo
trata como error, igual que en la cartera. La 058 encontró el rol por su permiso
`gestionar_agentes`, no por el nombre, porque el mismo bloque lo renombraba. Lo que el
Mercado apunte de un jugador de la cartera va en una tabla suya y no en una columna de
`portfolio_players`: una columna la podría cambiar quien edita la cartera. Así nació
`market_ph_players` (059), sin uso desde el 2026-12-16.
