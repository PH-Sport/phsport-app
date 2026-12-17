# Invitación de grupo: un enlace para pedir entrar, y un Responsable que acepta

**Fecha:** 2026-12-17 · **Estado:** la idea, aprobada por Mario ese día; este documento,
corregido tras una revisión de seguridad independiente y aprobado el mismo día, con dos
cambios suyos (7 días y sin código). Construido y en producción ese mismo día; cómo quedó, en
el estado, §6 de diciembre · **Tamaño:** proyecto pequeño, por pasos

## Por qué

Agentes va a sumar 14 personas que solo consultan. Con lo que hay, son 14 enlaces de un
uso que alguien tiene que crear, numerar y mandar por separado, y cada alta depende de
que llegue un correo de confirmación. El 2026-12-16 ese correo se quedó por el camino y
la persona no pudo entrar hasta que se le activó la cuenta a mano. Con los próximos no
hay contacto directo: **el alta tiene que funcionar sin ayuda**.

## Objetivos

- Un solo enlace para todo el grupo, con plazas y caducidad.
- El enlace sirve para **pedir** entrar. Entra quien un Responsable acepta.
- Nada del alta depende de un correo, y los que se manden llegan hasta donde esté en
  nuestra mano.
- Queda escrito quién entró, con qué invitación, quién le aceptó, cuándo y con qué rol.
- El rol Agente es de solo lectura, también en el campograma.

## Lo que no entra

- Recuperar la contraseña sin correo. Sigue como está.
- Mandar los enlaces desde la app: se copian y se envían por WhatsApp.
- Rehacer los demás correos. Van justo después, con la plantilla que estrena este.
- Pantalla para editar roles o permisos.
- Cambiar cuánto dura la invitación de una persona (24 horas, un uso).

**Sería un fracaso aunque funcionase** que alguien viera un solo dato antes de que le
acepten, o que un enlace de grupo pudiera dar un rol con permisos.

## Lo que decidió Mario (2026-12-17)

- Un enlace único con aceptación, en vez de uno por persona.
- Acepta cualquiera con rol Responsable, y él con la cuenta de desarrollador.
- 14 plazas, que bajan según entra gente, y 7 días de duración.
- Sin código de comprobación: es una herramienta interna y sería más fricción.
- El sistema tiene que servir con cualquier correo, sin preguntar a nadie cuál usa.
- El aspecto nuevo de los correos, y ser cabezotas para que lleguen, con un límite.
- Se identifica a cada uno por nombre, apellido y correo, y se puede echar a alguien e
  invitar a otro.

## Caminos que se miraron

| Camino | A favor | En contra |
|---|---|---|
| **Un enlace y un Responsable acepta** (elegido) | Un mensaje. Si el enlace se reenvía, no entra nadie | Alguien tiene que aceptar |
| Un enlace por persona, con su nombre | Nadie tiene que aceptar | 14 envíos; entra el primero que lo abra |
| Un enlace y una lista de correos | Un mensaje | Reunir 14 correos; sin comprobarlos, basta con saberse uno |
| Un enlace de 14 usos | Lo más simple | Entra cualquiera que lo tenga |

## Cómo funciona

**Quien invita** (Ajustes → Miembros → Invitar): elige «Una persona» o «Un grupo». Para
un grupo pone cuántas plazas y copia el enlace. Puede volver a copiarlo o anularlo
cuando quiera.

**Quien pide entrar**: abre el enlace, escribe nombre, apellido, correo y contraseña, y
ve «Solicitud enviada. Entrarás en cuanto te acepten». La cuenta ya existe, pero sin rol:
la base no le da ningún dato. Si vuelve antes de tiempo ve esa misma pantalla, y cuando le
aceptan pasa sola a la app.

**Quien acepta** ve en Miembros, arriba del todo, «Quieren entrar»: nombre, correo y
hora, con «Aceptar» y «Rechazar». Si el nombre ya está en el equipo o hay dos solicitudes
iguales, se avisa en la propia fila.

Aceptan quienes pueden invitar a Agentes y la cuenta de desarrollador. Un Gestor, no.

**Cómo se entera de que le han aceptado.** Por tres sitios, y ninguno es imprescindible:
si tiene la pantalla de espera abierta, pasa sola a la app; le llega un correo, «Ya
tienes acceso», con un botón para entrar; y al aceptar se puede copiar un mensaje para
WhatsApp. Si el correo se pierde, basta con volver a abrir la app.

**Rechazar** borra la cuenta, para que esa dirección no quede bloqueada si era un error o
un impostor: se vuelve a pedir con el mismo enlace. Queda apuntado el nombre, la hora y
quién rechazó, sin el correo. No se le escribe.

**Plazas.** Una solicitud pendiente o aceptada ocupa plaza; rechazar o quitar el acceso la
libera. Además hay un tope de solicitudes en total, tres por plaza, para que nadie pueda
agotar el enlace a base de pedir. Anular o caducar un enlace corta las nuevas; las que ya
estaban pendientes se siguen pudiendo aceptar o rechazar.

**Quitar el acceso.** Miembros gana «Quitar acceso» para quien reparte roles en ese
departamento. Quita el rol y los avisos, no borra la cuenta: deja de ver datos en el acto
y, si entra, lee que ya no tiene acceso. Nadie se lo quita a sí mismo. Se puede devolver
desde la lista «Sin acceso», al final de Miembros, siempre que entrara con una invitación.
Vuelve con el último rol que tuvo; si entró por un grupo, con el de solo lectura.

**Avisos.** A quienes aceptan, en la campana y en el móvil. Si ya hay uno sin leer se
actualiza ese («3 personas quieren entrar») y no suena otra vez. Este no va por correo.

## Cómo se construye

**Base.** Se amplía lo que hay en vez de abrir un sistema paralelo.

- `invitations`: `requires_approval`, `revoked_at`, `revoked_by`. Reglas en la propia
  tabla: entre 1 y 50 plazas; más de una exige aprobación; con aprobación hay caducidad,
  de 30 días como mucho. Se crean con `create_invitation(rol, plazas)`, que genera el
  código del enlace y la fecha: 24 horas para una persona, 7 días para un grupo. Un
  grupo solo admite un rol **de Agentes y sin ningún permiso** (se mira en
  `role_permissions`, nunca por nombre), y se vuelve a comprobar al aceptar. Desde el
  navegador solo se puede insertar la invitación de una persona, y nada se modifica.
- Las funciones de alta que ya existen no admiten invitaciones de grupo ni anuladas,
  **en la misma migración que las crea**.
- `invitation_uses` pasa a ser el registro completo: `status` (`reserved`, `pending`,
  `accepted`, `rejected`, `removed`; nace `accepted`, que es lo que hace hoy producción),
  `role_id`, `resolved_at`, `resolved_by`. Borrar la cuenta no borra su
  fila, y una invitación usada no se puede borrar. La lee quien puede invitar a ese rol.
- `resolve_access_request(uso, aceptar, estado visto)`: bloquea siempre primero la
  invitación y luego el uso, también en el alta; no toca nada si otro ya
  la ha resuelto. Da el rol con `granted_by` y lo apunta en el historial.
- `remove_department_access(persona, departamento)`: quita el rol y las suscripciones a
  avisos y marca `removed`. Un disparador en `profile_roles` mantiene el registro al día
  si el rol se da o se quita por otro sitio. Solo las invitaciones de grupo recuperan la
  plaza: la de una persona no revive.
- A una cuenta sin rol no se le manda ningún aviso ni correo de trabajo, y no puede subir
  archivos. La solicitud enseña el nombre que se escribió al pedirla.
- `editar_campograma`, permiso nuevo de Responsable: dar de alta y editar jugadores deja
  de ser de todo Agentes. La base lo exige y la app esconde los botones.
- `access_notices_live()`: mientras sea falso, los avisos solo llegan a la cuenta de
  desarrollador (el patrón de la 057). `access_request` queda fuera del correo.

**Función `register-with-invitation`.** La única puerta para crear cuentas. Reserva la
plaza, crea la cuenta ya confirmada y pasa la reserva al crearla: el disparador que hace
el perfil la convierte en solicitud **en la misma operación**, así que no puede quedar una
cuenta sin apuntar. Una reserva sin usar caduca a los diez minutos. Al cerrar el paso 6,
ese disparador rechaza cualquier cuenta que nazca sin reserva. Comprueba la contraseña y
nunca acepta del navegador un rol, un tipo de cuenta ni otros metadatos. Sirve igual para
la invitación de una persona, que da el rol en el momento. Lo que reserva y resuelve solo
lo puede ejecutar el servidor. La clave de servicio vive en Supabase, no en Next.

**Pantallas.** La de la invitación, la de espera, Miembros (quién quiere entrar, y quién
ha entrado con cada enlace) y la ventana de invitar. La cuenta sin rol deja de ver la
navegación de creativo vacía y ve la de espera.

## Que el correo llegue

El 2026-12-17 se miró: todos los avisos enviados hasta hoy (631) iban a Gmail. A
direcciones de PHSPORT, que son de Microsoft, solo han ido tres correos de confirmación:
dos se confirmaron en menos de dos minutos y el tercero se perdió. Que conste como
entregado solo dice que el servidor lo aceptó, no que se viera.

| Qué | Quién |
|---|---|
| Versión en texto plano, un solo enlace a `phsport.app`, poco diseño y poco texto | Nosotros |
| Remitente que admita respuesta en vez de `noreply`, reenviado a Mario | Nosotros, en Cloudflare |
| Seguimiento de aperturas y clics apagado en Resend (por comprobar) | Nosotros |
| DMARC (la regla que dice qué hacer con quien nos suplante): activar los informes y, con ellos limpios, pasar de observar a cuarentena | Nosotros, en Cloudflare |
| Apuntar los rebotes, para que quien invitó vea que a esa persona no le llega el correo | Nosotros, si se ve que hace falta |

Funciona igual con cualquier dirección. Lo que pase dentro del servidor de quien recibe no
lo ve ningún remitente: por eso **ninguna parte del alta depende del correo**. Pedirle a
PHSPORT que permita `phsport.app` en su Microsoft 365 ayudaría, pero queda fuera de
momento (Mario, 2026-12-17). **Dónde se para:** hecho lo de la tabla, se prueba con una
dirección de Gmail y una de Microsoft. Si no hay más que hacer, no se insiste.

## Pasos, y por qué en este orden

Cada uno se comprueba y se cuenta antes de seguir. Los marcados con **sí** tocan la base
real, una función publicada, los ajustes de Supabase o producción, y esperan a Mario.

1. **sí** · Reforzar la base: envío de avisos, historial y Agente en solo lectura. Va
   primero porque vale aunque el resto se retrase, y nadie tiene aún el rol Agente.
2. Escribir lo nuevo (base, función, pantallas y correo) sin aplicar nada, y pasarlo por
   una revisión de seguridad independiente **antes** de que toque la base.
3. **sí** · Aplicar lo nuevo de la base y publicar la función. Lo que hay en producción
   sigue funcionando igual. Las pantallas, en staging.
4. Lo del correo que está en nuestra mano. Cada cambio en Cloudflare, con su sí.
5. **sí** · Ensayo con cuentas inventadas y los avisos apagados para el equipo: pedir,
   aceptar, rechazar, quitar, devolver, llenar las plazas, anular y caducar,
   en ordenador y en móvil. El correo se prueba solo con direcciones reales que digan que
   sí: mandar a las que no existen perjudica al remitente. Al acabar se borran.
6. **sí** · A producción, solo esto, y en el momento cerrar las vías de alta anteriores.
   Después se repite un alta completa. Desde aquí, volver a la versión anterior deja sin
   altas hasta arreglarlo.
7. **sí** · Encender los avisos, crear el enlace de las 14 plazas y mandarlo.

## Cómo se sabe que está bien

- Una cuenta pendiente o echada lee **cero filas** del equipo, de la cartera y del Mercado,
  probado con su propia sesión. Solo ve lo suyo: su perfil, sus avisos y su solicitud.
- Un Agente lee la cartera y el Mercado, y la base le rechaza cualquier escritura.
- Dos personas a la vez por la última plaza: entra una.
- Dos Responsables que resuelven a la vez la misma solicitud no se pisan.
- Ninguna función ni pantalla anterior da el rol con un enlace de grupo.
- Un enlace anulado, caducado o completo no crea ninguna cuenta.
- Ni un Gestor ni un Agente aceptan solicitudes de Agentes.
- Crear una cuenta sin invitación no es posible por ninguna vía.
- El alta entera funciona con un correo que no existe.

## Límites que se aceptan

- **El correo no se comprueba.** Si alguien lo escribe mal, entra igual, pero no podrá
  recuperar la contraseña. Quien acepta lo ve escrito, y quien espera lo tiene delante en
  la pantalla de espera.
- **Alguien con el enlace reenviado puede pedir entrar con el nombre de otro.** Se propuso
  un código por WhatsApp y Mario lo descartó (2026-12-17). Lo frena que haya que aceptarle,
  que el enlace dure 7 días y que Agente sea de solo lectura.

## Decisiones tomadas al diseñar

Ninguna la pidió Mario, y cualquiera se puede cambiar: el máximo de
50 plazas, el tope de tres solicitudes por plaza y el de 30 días, que rechazar
borre la cuenta y quitar el acceso no, y que los avisos no vayan por correo.
