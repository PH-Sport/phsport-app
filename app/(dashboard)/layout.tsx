import { cookies } from 'next/headers';
import { AccessGate } from '@/components/features/auth/access-gate';
import { AppLayout } from '@/components/layout/app-layout';
import { DepartmentGate } from '@/components/layout/department-gate';
import { PushInvite } from '@/components/pwa/push-invite';
import { ViewAsProvider } from '@/lib/auth/view-as-context';
import { PushProvider } from '@/lib/push/push-context';
import { HOME_ALERTS_COOKIE, parseHomeAlertsHeight } from '@/lib/utils/home-alerts';
import { parseSidebarExpanded, SIDEBAR_COOKIE } from '@/lib/utils/navigation';

export default async function DashboardLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  // La barra lateral se pinta ya abierta o plegada, como la dejó (F2.9).
  const jar = await cookies();
  const sidebarExpanded = parseSidebarExpanded(jar.get(SIDEBAR_COOKIE)?.value);
  const homeAlertsHeight = parseHomeAlertsHeight(jar.get(HOME_ALERTS_COOKIE)?.value);
  return (
    <AccessGate>
      <ViewAsProvider>
        <PushProvider>
          <AppLayout sidebarExpanded={sidebarExpanded} homeAlertsHeight={homeAlertsHeight}>
            <DepartmentGate>{children}</DepartmentGate>
            <PushInvite />
          </AppLayout>
        </PushProvider>
      </ViewAsProvider>
    </AccessGate>
  );
}
