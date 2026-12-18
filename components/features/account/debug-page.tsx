'use client';

import { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { ArrowLeft } from 'lucide-react';
import { toast } from '@/components/ui/toast';
import { SegmentedControl, Select } from 'mochi-ui';
import { DashboardPage } from '@/components/ui/dashboard-page';
import { Section } from '@/components/ui/section';
import { useViewAs } from '@/lib/auth/view-as-context';
import { useDesigners } from '@/lib/hooks/use-designers';
import { useRoles } from '@/lib/hooks/use-roles';
import type { Department } from '@/lib/utils/access';

/** Los «nada elegido» de cada selector: con nombre, para que salgan como una opción más. */
const FULL_ACCESS = 'acceso-total';
const NOBODY = 'nadie';

const VIEWS: { value: Department; label: string }[] = [
  { value: 'creativo', label: 'Marketing' },
  { value: 'agentes', label: 'Agentes' },
];

/**
 * La página Debug (P3.7): todo lo que es solo de la cuenta de desarrollador, fuera de la
 * vista del trabajo diario. Se entra tocando cinco veces la versión, al final de Ajustes;
 * quién puede lo decide la página, en el servidor. Las herramientas de prueba
 * (notificaciones, asignaciones) vendrán aquí cuando llegue Supabase Pro.
 */
export function DebugPage() {
  const router = useRouter();
  const {
    devView,
    chooseDevView,
    testRole,
    chooseTestRole,
    simulatedDesignerId,
    enterDesignerView,
    exitToManager,
  } = useViewAs();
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
    <DashboardPage
      title="Debug"
      subtitle="Solo se abre con tu cuenta. Lo que hagas aquí va contra la base real."
      maxWidth="4xl"
      loading={false}
      skeleton={null}
    >
      <div className="max-w-2xl space-y-xl pb-xl">
        <Link
          href="/ajustes"
          className="-mb-4 inline-flex min-h-11 items-center gap-1.5 rounded-lg text-sm text-muted-foreground outline-none transition-colors hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring md:min-h-0"
        >
          <ArrowLeft className="h-4 w-4" aria-hidden /> Ajustes
        </Link>

        {/* Con qué departamento trabaja (Mario, 2026-11-16). Es nula probando un rol o
            viendo la app como una persona: ahí manda lo que vea ese rol o esa persona. */}
        {devView && (
          <Section label="Vista de trabajo" hint="Con qué departamento trabajas. No cambia permisos.">
            <SegmentedControl
              aria-label="Vista de trabajo"
              options={VIEWS}
              value={devView}
              onValueChange={(value) => {
                // Elegir lleva a la entrada de ese departamento; tocar la ya elegida, no.
                if (value !== devView) chooseDevView(value as Department);
              }}
            />
          </Section>
        )}

        <Section label="Pruebas">
          <div className="space-y-6">
            <div className="space-y-3">
              <Select
                label="Probar como rol"
                value={testRole?.id ?? FULL_ACCESS}
                onValueChange={changeRole}
                disabled={changing}
                options={[
                  { value: FULL_ACCESS, label: 'Acceso total' },
                  ...roles.map((r) => ({ value: r.id, label: r.name })),
                ]}
              />
              <p className="text-sm text-muted-foreground">
                La base te trata de verdad como ese rol. Se queda puesto, también en producción, hasta que
                vuelvas a Acceso total.
              </p>
            </div>

            <div className="space-y-3">
              <Select
                label="Ver la app como una persona"
                value={simulatedDesignerId ?? NOBODY}
                onValueChange={changePerson}
                disabled={testRole !== null}
                options={[
                  { value: NOBODY, label: 'Nadie' },
                  ...designers.map((d) => ({ value: d.id, label: d.displayName })),
                ]}
              />
              <p className="text-sm text-muted-foreground">
                {testRole ? 'Solo con Acceso total.' : 'Solo cambia la pantalla: no prueba permisos.'}
              </p>
            </div>
          </div>
        </Section>
      </div>
    </DashboardPage>
  );
}
