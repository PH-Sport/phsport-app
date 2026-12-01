'use client';

import { Suspense, useEffect, useMemo, useState } from 'react';
import { format, startOfWeek, endOfWeek, addWeeks, subWeeks, isValid } from 'date-fns';
import { es } from 'date-fns/locale';
import { useParams, useRouter, useSearchParams } from 'next/navigation';
import Link from 'next/link';
import { Card, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { WeekNav } from '@/components/ui/week-nav';
import { DashboardPage } from '@/components/ui/dashboard-page';
import { Eyebrow } from '@/components/ui/eyebrow';
import { DesignerDetailSkeleton } from '@/components/skeletons/designer-detail-skeleton';
import { ArrowLeft } from 'lucide-react';
import { useAuth } from '@/lib/auth/auth-context';
import { homeFor, viewModeFor } from '@/lib/utils/access';
import { useTeamData } from '@/lib/hooks/use-team-data';
import { sumWeight } from '@/lib/services/designs/weekly-load';
import { cn } from '@/lib/utils';
import { UserAvatar } from '@/components/ui/user-avatar';
import { DesignDetailSheet } from '@/components/features/designs/design-detail-sheet';
import { Surface } from '@/components/ui/surface';
import { DeliveredFold, DesignRow } from '@/components/features/designs/design-row';
import { splitByDelivery } from '@/lib/utils/design-list';
import { DEFAULT_WEEKLY_CAPACITY, isOverloaded, loadPercent } from '@/lib/utils/workload';

function parseWeekParam(value: string | null): Date {
  if (!value) return new Date();
  const parsed = new Date(`${value}T00:00:00`);
  return isValid(parsed) ? parsed : new Date();
}

function DesignerDetailPage() {
  const router = useRouter();
  const { id } = useParams<{ id: string }>();
  const searchParams = useSearchParams();
  const { profile, status } = useAuth();
  const authLoading = status === 'INITIALIZING';

  const [selectedWeek, setSelectedWeek] = useState(() =>
    parseWeekParam(searchParams.get('semana'))
  );
  const [selectedDesignId, setSelectedDesignId] = useState<string | null>(null);
  const [detailSheetOpen, setDetailSheetOpen] = useState(false);

  const weekStart = useMemo(() => startOfWeek(selectedWeek, { weekStartsOn: 1 }), [selectedWeek]);
  const weekEnd = useMemo(() => endOfWeek(selectedWeek, { weekStartsOn: 1 }), [selectedWeek]);

  const { designers, isLoading, mutate } = useTeamData(weekStart, weekEnd);
  const designer = designers.find((d) => d.id === id) ?? null;

  // Solo admins
  useEffect(() => {
    if (!authLoading && profile && viewModeFor(profile) !== 'manager') {
      router.replace(homeFor(viewModeFor(profile)));
    }
  }, [authLoading, profile, router]);

  const changeWeek = (next: Date) => {
    setSelectedWeek(next);
    const param = format(startOfWeek(next, { weekStartsOn: 1 }), 'yyyy-MM-dd');
    router.replace(`/equipo/${id}?semana=${param}`, { scroll: false });
  };

  const handleSelectDesign = (designId: string) => {
    setSelectedDesignId(designId);
    setDetailSheetOpen(true);
  };

  if (!authLoading && profile && viewModeFor(profile) !== 'manager') {
    return null;
  }

  const weekLabel = `${format(weekStart, "d 'de' MMM", { locale: es })} - ${format(weekEnd, "d 'de' MMM", { locale: es })}`;
  const isCurrentWeek =
    format(weekStart, 'yyyy-MM-dd') ===
    format(startOfWeek(new Date(), { weekStartsOn: 1 }), 'yyyy-MM-dd');

  const designs = designer?.designs ?? [];
  const { pending: backlog, delivered } = splitByDelivery(designs);
  const loadWeight = sumWeight(backlog);
  const capacity = designer?.weekly_capacity ?? DEFAULT_WEEKLY_CAPACITY;
  const loadPct = loadPercent(loadWeight, capacity);
  const overloaded = isOverloaded(loadWeight, capacity);

  const showSkeleton = (isLoading && designers.length === 0) || authLoading;

  return (
    <DashboardPage
      title={
        <span className="flex items-center gap-3">
          <UserAvatar
            name={designer?.full_name}
            src={designer?.avatar_url}
            className="h-10 w-10"
            fallbackClassName="bg-primary/10 text-primary-text font-semibold"
          />
          {designer?.display_name ?? 'Diseñador'}
        </span>
      }
      subtitle={`Diseños asignados · ${weekLabel}`}
      maxWidth="4xl"
      loading={showSkeleton}
      skeleton={<DesignerDetailSkeleton />}
      actions={
        <>
          <Button variant="ghost" asChild>
            <Link href="/equipo">
              <ArrowLeft className="mr-2 h-4 w-4" />
              Equipo
            </Link>
          </Button>
          <WeekNav
            label={weekLabel}
            isCurrent={isCurrentWeek}
            onPrev={() => changeWeek(subWeeks(selectedWeek, 1))}
            onNext={() => changeWeek(addWeeks(selectedWeek, 1))}
            onCurrent={() => changeWeek(new Date())}
          />
        </>
      }
    >
      {!designer ? (
        <Card>
          <CardContent className="flex h-64 items-center justify-center">
            <div className="space-y-3 text-center">
              <p className="text-muted-foreground">
                No se encontró este diseñador. Puede que ya no forme parte del equipo.
              </p>
              <Button asChild variant="outline">
                <Link href="/equipo">
                  <ArrowLeft className="mr-2 h-4 w-4" />
                  Volver al equipo
                </Link>
              </Button>
            </div>
          </CardContent>
        </Card>
      ) : (
        <div className="space-y-xl">
          {/* Resumen de la semana */}
          <div className="flex flex-wrap gap-xl">
            {/* Tres cifras: «Asignados» era la suma de las otras dos. */}
            <div>
              <Eyebrow>Pendientes</Eyebrow>
              <p className="font-mono tabular text-3xl font-semibold leading-tight text-foreground">
                {backlog.length}
              </p>
            </div>
            <div>
              <Eyebrow>Entregados</Eyebrow>
              <p className="font-mono tabular text-3xl font-semibold leading-tight text-status-success">
                {delivered.length}
              </p>
            </div>
            <div>
              <Eyebrow>Carga</Eyebrow>
              <p
                className={cn(
                  'font-mono tabular text-3xl font-semibold leading-tight',
                  overloaded ? 'text-status-warning' : 'text-foreground'
                )}
              >
                {loadPct}%
              </p>
              <p className="font-mono tabular text-xs text-muted-foreground">
                {loadWeight}/{capacity}
              </p>
            </div>
          </div>

          {designs.length === 0 ? (
            <Card>
              <CardContent className="flex h-40 items-center justify-center">
                <p className="text-sm text-muted-foreground">
                  Sin diseños asignados esta semana.
                </p>
              </CardContent>
            </Card>
          ) : (
            // Las mismas filas que en Semana: los pendientes y, plegados, los entregados.
            <Surface padded={false} className="px-2 py-2 md:p-md">
              {backlog.length > 0 ? (
                <ul>
                  {backlog.map((d) => (
                    <li key={d.id}>
                      <DesignRow design={d} onOpen={handleSelectDesign} />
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
                      <DesignRow design={d} onOpen={handleSelectDesign} />
                    </li>
                  ))}
                </ul>
              </DeliveredFold>
            </Surface>
          )}
        </div>
      )}

      <DesignDetailSheet
        designId={selectedDesignId}
        open={detailSheetOpen}
        onOpenChange={(open) => {
          setDetailSheetOpen(open);
          if (!open) {
            setTimeout(() => setSelectedDesignId(null), 300);
          }
        }}
        onDesignUpdated={() => mutate()}
      />
    </DashboardPage>
  );
}

export default function Page() {
  return (
    <Suspense fallback={null}>
      <DesignerDetailPage />
    </Suspense>
  );
}
