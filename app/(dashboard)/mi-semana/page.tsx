'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { motion, AnimatePresence } from 'framer-motion';
import { Check, ChevronDown, Undo2, Loader2 } from 'lucide-react';
import { Card, CardContent } from '@/components/ui/card';
import { Collapse } from '@/components/ui/collapse';
import { Button as AppButton } from '@/components/ui/button';
import { Button } from 'mochi-ui';
import { DesignRow } from '@/components/features/designs/design-row';
import { DashboardPage } from '@/components/ui/dashboard-page';
import { MyWeekSkeleton } from '@/components/skeletons/my-week-skeleton';
import { ConfirmDialog } from '@/components/ui/confirm-dialog';
import { Hint } from '@/components/ui/tooltip';
import { Surface } from '@/components/ui/surface';
import { Tip } from '@/components/ui/tip';
import { SPRINGS, STAGGER, TWEENS } from '@/components/ui/animations';
import { toast } from 'sonner';
import { useAuth } from '@/lib/auth/auth-context';
import { viewModeFor } from '@/lib/utils/access';
import { useConfirm } from '@/lib/hooks/use-confirm';
import { useMyWeek } from '@/lib/hooks/use-my-week';
import { useMyWeekData } from '@/lib/hooks/use-my-week-data';
import { useIsMobile } from '@/lib/hooks/use-is-mobile';
import type { Design, DesignStatus } from '@/lib/types/design';
import { getDesignName } from '@/lib/utils/design-list';
import { DesignDetailSheet } from '@/components/features/designs/design-detail-sheet';

const rise = {
  hidden: { opacity: 0, y: 12 },
  show: { opacity: 1, y: 0, transition: SPRINGS.gentle },
};

export default function MyWeekPage() {
  const router = useRouter();
  const { profile, status } = useAuth();
  const { items, isLoading, mutate } = useMyWeek();
  const { inProgress, deliveredGroups, deliveredCount } = useMyWeekData(items);
  const isMobile = useIsMobile();

  const [updating, setUpdating] = useState<string | null>(null);
  const { confirm, isOpen, options, handleConfirm, handleCancel } = useConfirm();

  const [selectedDesignId, setSelectedDesignId] = useState<string | null>(null);
  const [detailOpen, setDetailOpen] = useState(false);

  // Semanas de entregados abiertas (la más reciente, por defecto).
  const [openWeeks, setOpenWeeks] = useState<string[]>([]);
  useEffect(() => {
    if (deliveredGroups.length > 0) {
      setOpenWeeks((prev) => (prev.length === 0 ? [deliveredGroups[0].key] : prev));
    }
  }, [deliveredGroups]);

  // Redireccionar admins a /semana
  useEffect(() => {
    if (status === 'AUTHENTICATED' && profile && viewModeFor(profile) === 'manager') {
      router.replace('/semana');
    }
  }, [status, profile, router]);

  const patchStatus = async (id: string, next: DesignStatus) => {
    const response = await fetch(`/api/designs/${id}/status`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ status: next }),
    });
    if (!response.ok) throw new Error('Error al actualizar estado');
  };

  // Entregar es un toque, sin pregunta: el aviso trae «Deshacer» (criterio 2 del
  // plan de Mochi, 2026-12-01). Volver a pendiente sí pregunta: deshace trabajo
  // dado por hecho y no tiene un «Deshacer» a mano.
  const handleStatusChange = async (design: Design, newStatus: DesignStatus) => {
    const toDelivered = newStatus === 'DELIVERED';
    if (!toDelivered) {
      const confirmed = await confirm({
        title: '¿Volver a pendiente?',
        description: `«${getDesignName(design)}» dejará de contar como entregada y volverá a tu cola.`,
        confirmText: 'Volver atrás',
        cancelText: 'Cancelar',
        variant: 'warning',
      });
      if (!confirmed) return;
    }

    setUpdating(design.id);
    try {
      await patchStatus(design.id, newStatus);
      mutate();
      if (toDelivered) {
        toast.success('Entregada', {
          action: {
            label: 'Deshacer',
            onClick: () => {
              patchStatus(design.id, 'BACKLOG')
                .then(() => {
                  mutate();
                  toast.success('Vuelve a pendientes');
                })
                .catch((err: unknown) =>
                  toast.error(err instanceof Error ? err.message : 'No se ha podido deshacer')
                );
            },
          },
        });
      } else {
        toast.success('Devuelta a pendientes');
      }
    } catch (error: unknown) {
      toast.error(error instanceof Error ? error.message : 'Error al actualizar estado');
    } finally {
      setUpdating(null);
    }
  };

  const openDetail = (id: string) => {
    setSelectedDesignId(id);
    setDetailOpen(true);
  };

  const hasAnyItems = inProgress.length > 0 || deliveredCount > 0;
  const showSkeleton = (isLoading && items.length === 0) || status === 'INITIALIZING';

  return (
    <DashboardPage
      title="Mi semana"
      loading={showSkeleton}
      skeleton={<MyWeekSkeleton />}
    >
      {!hasAnyItems ? (
        <div className="flex flex-col gap-4">
          {/* «Nada asignado» y «asignado más allá del horizonte de esta vista»
              se ven exactamente igual. El consejo distingue los dos casos. */}
          <Tip tipId="rango-de-fechas" />
          <Card>
            <CardContent className="flex h-64 items-center justify-center">
              <div className="space-y-3 text-center">
                <p className="font-medium text-foreground">Semana despejada</p>
                <p className="text-sm text-muted-foreground">
                  Cuando te asignen trabajo, aparecerá aquí.
                </p>
                <AppButton asChild variant="outline">
                  <Link href="/disenos">Ver el backlog del equipo</Link>
                </AppButton>
              </div>
            </CardContent>
          </Card>
        </div>
      ) : (
        <motion.div
          initial="hidden"
          animate="show"
          variants={{ show: { transition: { staggerChildren: STAGGER } } }}
          className="space-y-4"
        >
          {/* Pendientes */}
          <motion.div variants={rise}>
            {/* Mismo tratamiento que Entregadas y que el resto de listas de
                diseños: filas que se tocan → caja tonal con hairlines. */}
            <Surface as="section" variant="grouped">
              <div className="mb-2 flex items-center gap-2">
                <h2 className="text-base font-semibold">Pendientes</h2>
                <span className="rounded-full bg-muted px-2 py-0.5 font-mono tabular text-[11px] text-muted-foreground">
                  {inProgress.length}
                </span>
              </div>
              {inProgress.length === 0 ? (
                <p className="py-md text-sm text-muted-foreground">Nada pendiente.</p>
              ) : (
                <ul className="-mx-2">
                  <AnimatePresence initial={false}>
                    {inProgress.map((d) => {
                      const busy = updating === d.id;
                      return (
                        <motion.li
                          key={d.id}
                          layout
                          exit={{ opacity: 0, x: 24, transition: TWEENS.base }}
                          transition={SPRINGS.smooth}
                        >
                          <DesignRow
                            design={d}
                            onOpen={openDetail}
                            action={
                              // En el móvil, solo el icono: con «Entregar» escrito, al
                              // nombre del jugador le quedaban 57 px y no se leía de
                              // quién era cada pieza (F1.7 de la auditoría del 2026-12-02).
                              <Button
                                variant="surface"
                                size={isMobile ? 'md' : 'sm'}
                                iconOnly={isMobile}
                                aria-label={isMobile ? `Entregar: ${getDesignName(d)}` : undefined}
                                icon={isMobile ? undefined : <Check className="h-4 w-4" />}
                                status={busy ? 'loading' : 'idle'}
                                loadingLabel="Entregando"
                                onClick={() => void handleStatusChange(d, 'DELIVERED')}
                              >
                                {isMobile ? <Check className="h-4 w-4" /> : 'Entregar'}
                              </Button>
                            }
                          />
                        </motion.li>
                      );
                    })}
                  </AnimatePresence>
                </ul>
              )}
            </Surface>
          </motion.div>

          {/* Entregadas, por semana */}
          {deliveredCount > 0 && (
            <motion.div variants={rise}>
              {/* Con padding: la cabecera "Entregadas" vive DENTRO del bloque, y sin
                  el vive pegada a la esquina redondeada. En md+ da p-lg igual que
                  antes, asi que el escritorio no se entera. */}
              <Surface as="section">
                <div className="flex items-center gap-2">
                  <h2 className="text-base font-semibold">Entregadas</h2>
                  <span className="rounded-full bg-muted px-2 py-0.5 font-mono tabular text-[11px] text-muted-foreground">
                    {deliveredCount}
                  </span>
                </div>
                <div className="mt-2 space-y-1">
                  {deliveredGroups.map((w) => {
                    const open = openWeeks.includes(w.key);
                    return (
                      <div key={w.key} className="-mx-2">
                        <button
                          type="button"
                          onClick={() =>
                            setOpenWeeks((ws) =>
                              open ? ws.filter((x) => x !== w.key) : [...ws, w.key]
                            )
                          }
                          className="flex min-h-11 w-full items-center gap-2 rounded-xl px-2 py-2 text-left transition-colors hover:bg-muted/40 md:min-h-0"
                        >
                          <motion.span
                            initial={false}
                            animate={{ rotate: open ? 0 : -90 }}
                            transition={SPRINGS.snappy}
                          >
                            <ChevronDown className="h-4 w-4 text-muted-foreground" />
                          </motion.span>
                          <span className="flex-1 text-eyebrow text-muted-foreground">
                            {w.label}
                          </span>
                          {/* Con un solo grupo, este numero es el mismo que el badge
                              de "Entregadas" que tiene justo encima. Solo informa
                              cuando hay varias semanas que comparar. */}
                          {deliveredGroups.length > 1 && (
                            <span className="font-mono tabular text-xs text-muted-foreground">
                              {w.items.length}
                            </span>
                          )}
                        </button>
                        <Collapse open={open}>
                          <ul>
                            {w.items.map((d) => {
                              const busy = updating === d.id;
                              return (
                                <motion.li key={d.id} layout>
                                  <DesignRow
                                    design={d}
                                    onOpen={openDetail}
                                    action={
                                      <Hint label="Volver a pendiente">
                                        <button
                                          type="button"
                                          onClick={() => void handleStatusChange(d, 'BACKLOG')}
                                          disabled={busy}
                                          aria-label={`Volver a pendiente: ${getDesignName(d)}`}
                                          className="flex h-11 w-11 items-center justify-center rounded-full text-muted-foreground transition-colors hover:bg-muted hover:text-foreground disabled:opacity-50 md:h-9 md:w-9"
                                        >
                                          {busy ? (
                                            <Loader2 className="h-4 w-4 animate-spin" />
                                          ) : (
                                            <Undo2 className="h-4 w-4" />
                                          )}
                                        </button>
                                      </Hint>
                                    }
                                  />
                                </motion.li>
                              );
                            })}
                          </ul>
                        </Collapse>
                      </div>
                    );
                  })}
                </div>
              </Surface>
            </motion.div>
          )}
        </motion.div>
      )}

      {options && (
        <ConfirmDialog
          open={isOpen}
          onOpenChange={handleCancel}
          onConfirm={handleConfirm}
          title={options.title}
          description={options.description}
          confirmLabel={options.confirmText || 'Confirmar'}
          cancelLabel={options.cancelText || 'Cancelar'}
          variant={options.variant || 'warning'}
        />
      )}

      <DesignDetailSheet
        designId={selectedDesignId}
        open={detailOpen}
        onOpenChange={(open) => {
          setDetailOpen(open);
          if (!open) setTimeout(() => setSelectedDesignId(null), 300);
        }}
        onDesignUpdated={() => mutate()}
      />
    </DashboardPage>
  );
}
