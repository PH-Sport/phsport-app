'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { startOfWeek } from 'date-fns';
import { ConfirmDialog } from '@/components/ui/confirm-dialog';
import { DashboardPage } from '@/components/ui/dashboard-page';
import { EmptyState } from '@/components/ui/empty-state';
import { DesignerWeek } from '@/components/features/dashboard/designer-week';
import { CreateDesignButton } from '@/components/features/designs/dialogs/create-design-button';
import { DeliverDialog, DesignDetailSheet } from '@/components/features/designs/design-windows';
import { InstallNotice } from '@/components/pwa/install-prompt';
import { MyWeekSkeleton } from '@/components/skeletons/my-week-skeleton';
import { useAuth } from '@/lib/auth/auth-context';
import { useConfirm } from '@/lib/hooks/use-confirm';
import { useDesignSheet } from '@/lib/hooks/use-design-sheet';
import { patchDesignStatus, useDesignStatusChange } from '@/lib/hooks/use-design-status';
import { useDesignerWeek } from '@/lib/hooks/use-designer-week';
import { useNow } from '@/lib/hooks/use-now';
import type { Design } from '@/lib/types/design';
import { viewModeFor } from '@/lib/utils/access';
import { withStatus } from '@/lib/utils/review';

/**
 * «Semana» para quien diseña, que es también su pantalla de entrada. La dirección sigue
 * siendo `/mi-semana` porque a ella llevan los avisos ya mandados. Quien reparte tiene la
 * suya en `/semana` y aquí no se queda.
 */
export default function MyWeekPage() {
  const router = useRouter();
  const { profile, status } = useAuth();
  const isManager = status === 'AUTHENTICATED' && !!profile && viewModeFor(profile) === 'manager';

  useEffect(() => {
    if (isManager) router.replace('/semana');
  }, [isManager, router]);

  // Antes de montar la pantalla: así no pide los datos de una semana que no va a enseñar.
  return isManager ? <MyWeekSkeleton /> : <MyWeek />;
}

function MyWeek() {
  const { access, status } = useAuth();
  const now = useNow();
  // Nulo es «la de hoy»: si la app se queda abierta de domingo a lunes, pasa a la nueva.
  const [selectedWeek, setSelectedWeek] = useState<Date | null>(null);
  const week = selectedWeek ?? now;
  const data = useDesignerWeek(week, now);

  const changeWeek = (next: Date) => {
    const monday = startOfWeek(next, { weekStartsOn: 1 });
    setSelectedWeek(monday.getTime() === startOfWeek(now, { weekStartsOn: 1 }).getTime() ? null : monday);
  };

  const sheet = useDesignSheet();
  const { confirm, isOpen, options, handleConfirm, handleCancel } = useConfirm();
  // Los que están guardando: un conjunto y no uno solo, para que entregar dos seguidos no
  // le quite el «Entregando» al primero.
  const [busy, setBusy] = useState<ReadonlySet<string>>(new Set());

  // Entregar, deshacer y volver a pendiente: lo mismo que en la ficha.
  const statusActions = useDesignStatusChange({
    confirm,
    write: async (design, next) => {
      setBusy((ids) => new Set(ids).add(design.id));
      try {
        if (access.review && next === 'DELIVERED') {
          await patchDesignStatus(design.id, next, design.review_status ?? null);
          data.applyChange(design.id, (d) => withStatus(d, next));
        } else {
          await patchDesignStatus(design.id, next);
          data.applyChange(design.id, (d) => ({ ...d, status: next }));
        }
      } catch (err) {
        // Puede haber cambiado entretanto: que se vea cómo está.
        data.refresh();
        throw err;
      } finally {
        setBusy((ids) => new Set([...ids].filter((id) => id !== design.id)));
      }
    },
    onUndone: data.refresh,
  });

  // Con Revisión, entregar abre su ventana, que pregunta si la necesita. El diseño se queda
  // puesto al cerrarla, para que no se vacíe mientras se va.
  const [delivering, setDelivering] = useState<Design | null>(null);
  const [deliverOpen, setDeliverOpen] = useState(false);
  const deliver = (design: Design) => {
    if (!access.review) return void statusActions.deliver(design);
    setDelivering(design);
    setDeliverOpen(true);
  };

  return (
    <DashboardPage
      title="Semana"
      subtitle={data.upcoming}
      // En móvil crear vive en el «+» de la tab bar inferior; este botón es de escritorio.
      actions={<CreateDesignButton onDesignCreated={data.refresh} variant="surface" className="hidden md:block" />}
      loading={data.isLoading || status === 'INITIALIZING'}
      skeleton={<MyWeekSkeleton review={access.review} />}
    >
      {data.failed ? (
        // Sin esto, una carga caída pintaría una semana vacía «sana».
        <EmptyState
          title="No se ha podido cargar"
          description="Revisa la conexión."
          actionLabel="Reintentar"
          onAction={data.refresh}
        />
      ) : (
        <DesignerWeek
          view={data.view}
          review={access.review}
          now={now}
          week={week}
          onWeekChange={changeWeek}
          weekLoading={data.weekLoading}
          weekFailed={data.weekFailed}
          onRetry={data.refresh}
          busy={busy}
          onOpen={sheet.openDesign}
          onDeliver={deliver}
          onBackToPending={(design) => void statusActions.backToPending(design)}
        />
      )}

      <ConfirmDialog
        open={isOpen}
        onOpenChange={handleCancel}
        onConfirm={handleConfirm}
        title={options?.title ?? ''}
        description={options?.description}
        confirmLabel={options?.confirmText}
        cancelLabel={options?.cancelText}
        variant={options?.variant || 'warning'}
      />

      <DesignDetailSheet
        designId={sheet.designId}
        open={sheet.open}
        knownDesign={data.designs.find((d) => d.id === sheet.designId)}
        onOpenChange={sheet.onOpenChange}
        onDesignUpdated={data.refresh}
      />

      {access.review && (
        <DeliverDialog
          open={deliverOpen}
          onOpenChange={setDeliverOpen}
          design={delivering}
          onDeliver={statusActions.deliver}
          onUploaded={(design) =>
            data.applyChange(design.id, (d) => ({ ...d, status: 'DELIVERED', review_status: 'pending' }))
          }
        />
      )}

      {/* «Instala PHSPORT», una sola vez y en la pantalla de entrada (P2.3); el sitio fijo es Ajustes. */}
      <InstallNotice />
    </DashboardPage>
  );
}
