---
paths:
  - "app/**"
  - "components/**"
  - "lib/help/**"
  - "lib/utils/*-copy.ts"
  - "supabase/functions/**"
---

# Textos que lee la gente

Decisión de Mario (2026-12-16): la app explicaba de más. Se escribe con tacto humano,
sin contar un cuento y sin hablar como un robot. Tres reglas:

1. **Si el título ya lo dice, debajo no va nada.** Bajo «¿Cerrar sesión?» sobraba
   «Tendrás que volver a iniciar sesión para acceder a la aplicación».
2. **Una frase.** La segunda, solo si evita un susto: algo que se borra, que no se puede
   deshacer o que le llega a otra persona. Eso no se recorta nunca.
3. **Como se lo dirías a un compañero.** «Correo» y no «email», «avisos» y no
   «notificaciones», «entrega» y no «deadline», «enlace» y no «link». Nada de
   «exitosamente», «por favor» ni «esta acción».

| En vez de | Mejor |
|---|---|
| Te avisaremos en el móvil y dejaremos de mandarte correos. Si un día el móvil falla, los correos volverán solos. | Desde ahora te avisamos aquí, no por correo. |
| El enlace dejará de funcionar y quien lo tenga no podrá entrar con él. Si hace falta, se crea otra. | El enlace dejará de funcionar. |
| Deadlines Próximos: Recordatorios de fechas límite | Entregas a punto de vencer |

Un error dice qué ha pasado y qué hacer, en ese orden: «No se ha podido guardar. Revisa
la conexión.» Y un texto que se acorta puede estar en una prueba de `e2e/`: búscalo antes.
