import { cookies } from 'next/headers';
import { AppLayout } from '@/components/layout/app-layout';
import { DepartmentGate } from '@/components/layout/department-gate';
import { ViewAsProvider } from '@/lib/auth/view-as-context';
import { parseSidebarExpanded, SIDEBAR_COOKIE } from '@/lib/utils/navigation';

export default async function DashboardLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  // La barra lateral se pinta ya abierta o plegada, como la dejó (F2.9).
  const sidebarExpanded = parseSidebarExpanded((await cookies()).get(SIDEBAR_COOKIE)?.value);
  return (
    <ViewAsProvider>
      <AppLayout sidebarExpanded={sidebarExpanded}>
        <DepartmentGate>{children}</DepartmentGate>
      </AppLayout>
    </ViewAsProvider>
  );
}
