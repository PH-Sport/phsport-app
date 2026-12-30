'use client';

import { Eye, FlaskConical } from 'lucide-react';
import { toast } from '@/components/ui/toast';
import { Tooltip } from 'mochi-ui';
import { useAuth } from '@/lib/auth/auth-context';
import { useViewAs } from '@/lib/auth/view-as-context';

/**
 * Aviso de «Ver como» — azul, con la salida de un clic. En el ordenador flota arriba a la
 * derecha (`app-layout.tsx`); en el móvil va en su franja, encima de la cabecera.
 *
 * Antes esta píldora mostraba también el rol de cualquier usuario, de forma
 * permanente. Se retiró: tu propio rol no cambia y no hace falta tenerlo delante
 * todo el rato; vive en el menú de perfil, junto al nombre y el correo, que es
 * donde se va a mirar cuando se quiere consultar.
 *
 * Lo que sí se queda es esto: estar viendo la app como otra persona es un estado
 * anómalo y temporal, fácil de olvidar, y su aviso tiene que estar a la vista
 * mientras dure. Lo mismo trabajar con un rol de prueba, y más: se guarda en la
 * cuenta y también vale en la app de producción.
 */
export function ViewAsPill() {
  const { status, profile } = useAuth();
  const { simulating, simulatedDesignerName, exitToManager, testRole, chooseTestRole } = useViewAs();

  if (status !== 'AUTHENTICATED' || !profile) return null;

  if (testRole) {
    return (
      <Tooltip content="Volver a Acceso total" side="bottom">
        <button
          type="button"
          data-test-role-pill
          onClick={() => {
            chooseTestRole(null).catch(() => toast.error('No se pudo volver a Acceso total'));
          }}
          aria-label={`Trabajando con el rol ${testRole.name} — volver a Acceso total`}
          className="flex max-w-full items-center gap-1.5 rounded-full bg-status-warning/15 px-2.5 py-1 text-[11px] font-semibold text-status-warning transition-opacity hover:opacity-80 md:text-[10px]"
        >
          <FlaskConical className="h-3 w-3 shrink-0" />
          <span className="truncate">Rol de prueba · {testRole.name}</span>
        </button>
      </Tooltip>
    );
  }

  if (!simulating) return null;

  return (
    <Tooltip content="Volver a Mánager" side="bottom">
      <button
        type="button"
        onClick={exitToManager}
        aria-label={`Viendo como Diseñador ${simulatedDesignerName} — volver a Mánager`}
        className="flex max-w-full items-center gap-1.5 rounded-full bg-role-designer/15 px-2.5 py-1 text-[11px] md:text-[10px] font-semibold uppercase tracking-wider text-role-designer transition-colors hover:bg-role-designer/25"
      >
        <Eye className="h-3 w-3 shrink-0" />
        <span className="truncate">Viendo como Diseñador · {simulatedDesignerName}</span>
      </button>
    </Tooltip>
  );
}
