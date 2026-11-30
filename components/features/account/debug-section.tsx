'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { toast } from 'sonner';
import { Label } from '@/components/ui/label';
import { Section } from '@/components/ui/section';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { useViewAs } from '@/lib/auth/view-as-context';
import { useDesigners } from '@/lib/hooks/use-designers';
import { useRoles } from '@/lib/hooks/use-roles';

/** Radix no admite un valor vacío: estos son los «nada elegido» de cada selector. */
const FULL_ACCESS = 'acceso-total';
const NOBODY = 'nadie';

/**
 * El perfil debug (pendiente 6 del estado). Lo pinta Ajustes solo para la cuenta con
 * la marca de desarrollador, que no se puede poner desde la app. Las herramientas de
 * prueba (notificaciones, asignaciones) vendrán aquí cuando llegue Supabase Pro.
 */
export function DebugSection() {
  const router = useRouter();
  const { testRole, chooseTestRole, simulatedDesignerId, enterDesignerView, exitToManager } = useViewAs();
  const { roles } = useRoles();
  const { designers } = useDesigners();
  const [changing, setChanging] = useState(false);

  const changeRole = async (value: string) => {
    setChanging(true);
    try {
      await chooseTestRole(roles.find((r) => r.id === value) ?? null);
      // Si sale bien la página se recarga; no hay nada más que hacer aquí.
    } catch {
      toast.error('No se pudo cambiar el rol');
      setChanging(false);
    }
  };

  const changePerson = (value: string) => {
    const designer = designers.find((d) => d.id === value);
    if (!designer) {
      exitToManager();
      return;
    }
    enterDesignerView(designer);
    router.push('/mi-semana');
  };

  return (
    <div data-debug-section>
      <Section label="Debug" hint="Solo tu cuenta ve este apartado. Lo que hagas aquí va contra la base real.">
        <div className="space-y-6">
          <div className="space-y-3">
            <Label>Probar como rol</Label>
            <Select value={testRole?.id ?? FULL_ACCESS} onValueChange={changeRole} disabled={changing}>
              <SelectTrigger className="w-full" aria-label="Probar como rol">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value={FULL_ACCESS}>Acceso total</SelectItem>
                {roles.map((r) => (
                  <SelectItem key={r.id} value={r.id}>
                    {r.name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            <p className="text-sm text-muted-foreground">
              Para comprobar qué ve y qué puede hacer cada rol: la base te trata de verdad como él. Para
              trabajar a diario no hace falta, eso es la vista (Creativo o Agentes). Se guarda en tu
              cuenta: si te lo dejas puesto, en producción verás lo que vea ese rol hasta que vuelvas a
              Acceso total.
            </p>
          </div>

          <div className="space-y-3">
            <Label>Ver la app como una persona</Label>
            <Select
              value={simulatedDesignerId ?? NOBODY}
              onValueChange={changePerson}
              disabled={testRole !== null}
            >
              <SelectTrigger className="w-full" aria-label="Ver la app como una persona">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value={NOBODY}>Nadie</SelectItem>
                {designers.map((d) => (
                  <SelectItem key={d.id} value={d.id}>
                    {d.displayName}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            <p className="text-sm text-muted-foreground">
              {testRole
                ? 'Solo con Acceso total.'
                : 'Solo cambia la pantalla: la base te sigue viendo como eres, así que no prueba permisos. Mientras dure, en Ajustes solo queda este apartado.'}
            </p>
          </div>
        </div>
      </Section>
    </div>
  );
}
