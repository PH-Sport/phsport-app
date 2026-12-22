'use client';

import { Suspense, useEffect, useState, useMemo } from 'react';
import { format, startOfWeek, endOfWeek, addWeeks, subWeeks } from 'date-fns';
import { es } from 'date-fns/locale';
import { useRouter, useSearchParams } from 'next/navigation';
import Link from 'next/link';
import { motion } from 'framer-motion';
import { Surface } from '@/components/ui/surface';
import { LinkButton } from 'mochi-ui';
import { DashboardPage } from '@/components/ui/dashboard-page';
import { WeekNav } from '@/components/ui/week-nav';
import { SPRINGS, STAGGER } from '@/components/ui/animations';
import { ChevronRight } from 'lucide-react';
import { useAuth } from '@/lib/auth/auth-context';
import { homeFor, viewModeFor } from '@/lib/utils/access';
import { TeamSkeleton } from '@/components/skeletons/team-skeleton';
import { useTeamData, type DesignerWithDesigns } from '@/lib/hooks/use-team-data';
import { UserAvatar } from '@/components/ui/user-avatar';
import { DesignDetailSheet } from '@/components/features/designs/design-windows';
import { useDesignSheet } from '@/lib/hooks/use-design-sheet';
import { DeliveredFold, DesignRow } from '@/components/features/designs/design-row';
import { splitByDelivery } from '@/lib/utils/design-list';
import { HelpHint } from '@/components/ui/help-hint';
import { sumWeight } from '@/lib/services/designs/weekly-load';
import { isOverloaded } from '@/lib/utils/workload';
import type { Design } from '@/lib/types/design';
import { parseWeekParam, weekParam } from '@/lib/utils/week';

const rise = {
  hidden: { opacity: 0, y: 12 },
  show: { opacity: 1, y: 0, transition: SPRINGS.gentle },
};

function DesignerPlate({
  designer,
  onHeaderClick,
  onDesignClick,
}: {
  designer: DesignerWithDesigns;
  onHeaderClick: () => void;
  onDesignClick: (id: string) => void;
}) {
  const { pending, delivered } = splitByDelivery(designer.designs);
  const loadWeight = sumWeight(pending);
  const capacity = designer.weekly_capacity;
  const overloaded = isOverloaded(loadWeight, capacity);

  return (
    <motion.div variants={rise}>
      <Surface as="section">
        <div className="mb-3 flex items-center gap-3">
          <button
            type="button"
            onClick={onHeaderClick}
            className="group flex min-w-0 flex-1 items-center gap-3 rounded-nested text-left outline-none focus-visible:ring-2 focus-visible:ring-ring"
          >
            <UserAvatar
              name={designer.full_name}
              src={designer.avatar_url}
              className="h-9 w-9 shrink-0"
              fallbackClassName="bg-muted text-xs font-semibold text-foreground"
            />
            <div className="min-w-0 flex-1">
              <h2 className="flex items-center gap-1 truncate text-base font-semibold">
                {designer.display_name}
                {/* Visible siempre: antes solo salía al pasar el ratón y en el
                    móvil no se sabía que la cabecera lleva a la persona. */}
                <ChevronRight className="h-4 w-4 shrink-0 text-muted-foreground transition-colors group-hover:text-foreground" />
              </h2>
              <p className="text-xs tabular-nums text-muted-foreground">
                {loadWeight}/{capacity}
              </p>
            </div>
          </button>
          {/* El «?» solo acompaña a la sobrecarga, que es el término que levanta
              la pregunta («¿reasigno?»); el 4/8 de arriba se lee solo. Ponerlo en
              cada placa serían cuatro interrogaciones repitiendo lo mismo. */}
          {overloaded && (
            <>
              <span className="shrink-0 rounded-full bg-status-warning/15 px-2.5 py-1 text-[11px] md:text-[10px] font-semibold uppercase tracking-wider text-status-warning">
                Sobrecarga
              </span>
              <HelpHint tipId="carga-capacidad" align="end" className="-ml-1.5" />
            </>
          )}
        </div>

        {designer.designs.length === 0 ? (
          <p className="px-3 py-md text-sm text-muted-foreground">Sin asignaciones esta semana.</p>
        ) : (
          <div className="-mx-2">
            {pending.length > 0 ? (
              <ul>
                {pending.map((d) => (
                  <li key={d.id}>
                    <DesignRow design={d} onOpen={onDesignClick} />
                  </li>
                ))}
              </ul>
            ) : (
              <p className="px-3 py-3 text-sm text-muted-foreground">Todo entregado.</p>
            )}
            <DeliveredFold count={delivered.length}>
              <ul>
                {delivered.map((d) => (
                  <li key={d.id}>
                    <DesignRow design={d} onOpen={onDesignClick} />
                  </li>
                ))}
              </ul>
            </DeliveredFold>
          </div>
        )}
      </Surface>
    </motion.div>
  );
}

/**
 * Lo que queda por repartir esa semana, delante de las placas (Mario, P2.10 de la
 * auditoría de cierre, 2026-12-04). Solo lo pendiente: un diseño ya entregado sin
 * diseñador no pide nada a quien reparte. Sin pendientes, la tarjeta no sale.
 * Se asigna desde la ficha, como en el resto de la app.
 */
function UnassignedPlate({
  designs,
  onDesignClick,
}: {
  designs: Design[];
  onDesignClick: (id: string) => void;
}) {
  const { pending } = splitByDelivery(designs);
  if (pending.length === 0) return null;

  return (
    <motion.div variants={rise}>
      <Surface as="section">
        <div className="mb-3 flex items-center gap-3">
          {/* El hueco de la foto, vacío: se lee como «aquí falta alguien» y alinea el
              título con el de las placas de al lado. */}
          <span aria-hidden className="h-9 w-9 shrink-0 rounded-full border border-dashed border-muted-foreground/50" />
          <div className="min-w-0 flex-1">
            <h2 className="truncate text-base font-semibold">Sin asignar</h2>
            <p className="text-xs text-muted-foreground">
              {pending.length === 1 ? '1 diseño' : `${pending.length} diseños`}
            </p>
          </div>
        </div>
        <ul className="-mx-2">
          {pending.map((d) => (
            <li key={d.id}>
              <DesignRow design={d} onOpen={onDesignClick} />
            </li>
          ))}
        </ul>
      </Surface>
    </motion.div>
  );
}

function TeamPage() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { profile, status } = useAuth();
  const authLoading = status === 'INITIALIZING';
  // La semana viaja en la dirección: al volver de la página de un diseñador se
  // sigue en la que se miraba, no en la actual (F2.6).
  const weekFromUrl = searchParams.get('semana');
  const [selectedWeek, setSelectedWeek] = useState(() => parseWeekParam(weekFromUrl));
  // Si la dirección cambia desde fuera (tocar «Semana» en la barra estando aquí), se
  // sigue a la dirección; los cambios propios ya la dejan igual que el estado.
  useEffect(() => {
    const fromUrl = parseWeekParam(weekFromUrl);
    setSelectedWeek((prev) => (weekParam(prev) === weekParam(fromUrl) ? prev : fromUrl));
  }, [weekFromUrl]);

  const sheet = useDesignSheet();

  const weekStart = useMemo(() => startOfWeek(selectedWeek, { weekStartsOn: 1 }), [selectedWeek]);
  const weekEnd = useMemo(() => endOfWeek(selectedWeek, { weekStartsOn: 1 }), [selectedWeek]);

  const { designers, unassigned, isLoading, mutate } = useTeamData(weekStart, weekEnd);

  // Solo admins; los diseñadores van a su propia semana.
  useEffect(() => {
    if (!authLoading && profile && viewModeFor(profile) !== 'manager') {
      router.replace(homeFor(viewModeFor(profile)));
    }
  }, [authLoading, profile, router]);

  const changeWeek = (next: Date) => {
    setSelectedWeek(next);
    router.replace(`/semana?semana=${weekParam(next)}`, { scroll: false });
  };

  const handleDesignerClick = (designerId: string) => {
    router.push(`/semana/${designerId}?semana=${weekParam(weekStart)}`);
  };

  const handleDesignClick = sheet.openDesign;

  if (!authLoading && profile && viewModeFor(profile) !== 'manager') {
    return null;
  }

  const weekDesigns = [...designers.flatMap((d) => d.designs), ...unassigned];

  const weekLabel = `${format(weekStart, "d 'de' MMM", { locale: es })} - ${format(weekEnd, "d 'de' MMM", { locale: es })}`;
  const isCurrentWeek =
    format(weekStart, 'yyyy-MM-dd') ===
    format(startOfWeek(new Date(), { weekStartsOn: 1 }), 'yyyy-MM-dd');

  const showSkeleton = (isLoading && designers.length === 0) || authLoading;

  return (
    <DashboardPage
      title="Semana"
      loading={showSkeleton}
      skeleton={<TeamSkeleton />}
      actions={
        <WeekNav
          label={weekLabel}
          isCurrent={isCurrentWeek}
          onPrev={() => changeWeek(subWeeks(selectedWeek, 1))}
          onNext={() => changeWeek(addWeeks(selectedWeek, 1))}
          onCurrent={() => changeWeek(new Date())}
        />
      }
    >
      {designers.length === 0 ? (
        <Surface className="flex min-h-64 items-center justify-center">
          <div className="space-y-3 text-center">
            <p className="font-medium text-foreground">Aún no hay diseñadores</p>
            <p className="text-sm text-muted-foreground">
              Invítalos y saldrán aquí.
            </p>
            <LinkButton as={Link} variant="surface" href="/ajustes?tab=miembros">
              Invitar al equipo
            </LinkButton>
          </div>
        </Surface>
      ) : (
        <motion.div
          initial="hidden"
          animate="show"
          variants={{ show: { transition: { staggerChildren: STAGGER } } }}
          // Arriba y no estiradas: una tarjeta corta no se alarga para igualar a su
          // vecina. `grid-cols-1` y no la columna implícita: esa crece con el nombre
          // más largo de cualquier tarjeta y las sacaba de la pantalla en el móvil.
          className="grid grid-cols-1 items-start gap-4 lg:grid-cols-2"
        >
          <UnassignedPlate designs={unassigned} onDesignClick={handleDesignClick} />
          {designers.map((designer) => (
            <DesignerPlate
              key={designer.id}
              designer={designer}
              onHeaderClick={() => handleDesignerClick(designer.id)}
              onDesignClick={handleDesignClick}
            />
          ))}
        </motion.div>
      )}

      <DesignDetailSheet
        designId={sheet.designId}
        open={sheet.open}
        knownDesign={weekDesigns.find((d) => d.id === sheet.designId)}
        onOpenChange={sheet.onOpenChange}
        onDesignUpdated={() => mutate()}
      />
    </DashboardPage>
  );
}

export default function Page() {
  return (
    <Suspense fallback={null}>
      <TeamPage />
    </Suspense>
  );
}
