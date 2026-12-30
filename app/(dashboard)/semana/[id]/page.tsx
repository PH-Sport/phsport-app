'use client';

import { Suspense, useEffect, useMemo, useState } from 'react';
import { format, startOfWeek, endOfWeek, addWeeks, subWeeks } from 'date-fns';
import { es } from 'date-fns/locale';
import { useParams, useRouter, useSearchParams } from 'next/navigation';
import Link from 'next/link';
import { LinkButton } from 'mochi-ui';
import { WeekNav } from '@/components/ui/week-nav';
import { DashboardPage } from '@/components/ui/dashboard-page';
import { DesignerDetailSkeleton } from '@/components/skeletons/designer-detail-skeleton';
import { ArrowLeft } from 'lucide-react';
import { useAuth } from '@/lib/auth/auth-context';
import { homeFor, viewModeFor } from '@/lib/utils/access';
import { useTeamData, useTeamMember } from '@/lib/hooks/use-team-data';
import { UserAvatar } from '@/components/ui/user-avatar';
import { DesignDetailSheet } from '@/components/features/designs/design-windows';
import { useDesignSheet } from '@/lib/hooks/use-design-sheet';
import { Surface } from '@/components/ui/surface';
import { DeliveredFold, DesignRow } from '@/components/features/designs/design-row';
import { splitByDelivery } from '@/lib/utils/design-list';
import { parseWeekParam, weekParam } from '@/lib/utils/week';

function DesignerDetailPage() {
  const router = useRouter();
  const { id } = useParams<{ id: string }>();
  const searchParams = useSearchParams();
  const { profile, status } = useAuth();
  const authLoading = status === 'INITIALIZING';

  const [selectedWeek, setSelectedWeek] = useState(() =>
    parseWeekParam(searchParams.get('semana'))
  );
  const sheet = useDesignSheet();

  const weekStart = useMemo(() => startOfWeek(selectedWeek, { weekStartsOn: 1 }), [selectedWeek]);
  const weekEnd = useMemo(() => endOfWeek(selectedWeek, { weekStartsOn: 1 }), [selectedWeek]);

  const { designers, isLoading, mutate } = useTeamData(weekStart, weekEnd);
  const inWeek = designers.find((d) => d.id === id) ?? null;
  const { member, isLoading: memberLoading } = useTeamMember(isLoading || inWeek ? null : id);
  const designer = inWeek ?? member;

  // Solo admins
  useEffect(() => {
    if (!authLoading && profile && viewModeFor(profile) !== 'manager') {
      router.replace(homeFor(viewModeFor(profile)));
    }
  }, [authLoading, profile, router]);

  const changeWeek = (next: Date) => {
    setSelectedWeek(next);
    router.replace(`/semana/${id}?semana=${weekParam(next)}`, { scroll: false });
  };

  const handleSelectDesign = sheet.openDesign;

  if (!authLoading && profile && viewModeFor(profile) !== 'manager') {
    return null;
  }

  const weekLabel = `${format(weekStart, "d 'de' MMM", { locale: es })} - ${format(weekEnd, "d 'de' MMM", { locale: es })}`;
  const isCurrentWeek =
    format(weekStart, 'yyyy-MM-dd') ===
    format(startOfWeek(new Date(), { weekStartsOn: 1 }), 'yyyy-MM-dd');

  const designs = designer?.designs ?? [];
  const { pending: backlog, delivered } = splitByDelivery(designs);

  const showSkeleton = (isLoading && designers.length === 0) || memberLoading || authLoading;

  // Más sencilla desde la P2.12 de la auditoría de cierre (2026-12-03): su semana con
  // ◀ ▶ y la lista de siempre. Sin las tres cifras de arriba (pendientes, entregados
  // y carga), que repetían lo que la lista ya cuenta, y sin subtítulo: la semana ya
  // la dice el navegador, y en el móvil la cabecera ocupaba cuatro filas.
  return (
    <DashboardPage
      title={
        <span className="flex items-center gap-3">
          {/* Decorativa y con su letra fija (F2.7): va dentro del <h1>, y sin esto
              las iniciales heredaban el tamaño del título y el lector de pantalla
              las leía como parte del nombre. */}
          <span aria-hidden className="shrink-0">
            <UserAvatar
              name={designer?.full_name}
              src={designer?.avatar_url}
              alt=""
              className="h-10 w-10"
              fallbackClassName="bg-muted text-sm font-semibold text-foreground"
            />
          </span>
          {designer?.display_name ?? 'Diseñador'}
        </span>
      }
      maxWidth="4xl"
      loading={showSkeleton}
      skeleton={<DesignerDetailSkeleton />}
      actions={
        <>
          {/* Vuelve a la semana que se estaba mirando, no a la actual (F2.6). La flecha va
              delante y no en `icon`, que la pondría detrás: una flecha de volver a la
              derecha del texto apuntaría a él. */}
          <LinkButton as={Link} variant="surface" href={`/semana?semana=${weekParam(weekStart)}`}>
            <ArrowLeft className="h-4 w-4" />
            Semana
          </LinkButton>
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
        <Surface className="flex min-h-64 items-center justify-center">
          {/* Sin botón propio: «← Semana» ya está arriba, y dos para volver sobraban. */}
          <p className="text-center text-muted-foreground">
            No encontramos a esta persona en el equipo.
          </p>
        </Surface>
      ) : (
        <>
          {designs.length === 0 ? (
            <Surface className="flex min-h-40 items-center justify-center">
              <p className="text-sm text-muted-foreground">Sin diseños asignados esta semana.</p>
            </Surface>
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
        </>
      )}

      <DesignDetailSheet
        designId={sheet.designId}
        open={sheet.open}
        knownDesign={designs.find((d) => d.id === sheet.designId)}
        onOpenChange={sheet.onOpenChange}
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
