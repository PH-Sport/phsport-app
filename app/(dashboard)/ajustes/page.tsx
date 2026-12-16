'use client';

import { Suspense, useState } from 'react';
import { useSearchParams } from 'next/navigation';
import { motion } from 'framer-motion';
import { DashboardPage } from '@/components/ui/dashboard-page';
import { EmptyState } from '@/components/ui/empty-state';
import { Section } from '@/components/ui/section';
import { SPRINGS, STAGGER } from '@/components/ui/animations';
import { cn } from '@/lib/utils';
import { useAuth } from '@/lib/auth/auth-context';
import { useUserPreferences } from '@/lib/hooks/use-user-preferences';
import { canSeeMembers, roleBadgeLabel } from '@/lib/utils/access';
import { useViewAs } from '@/lib/auth/view-as-context';
import { VersionLine } from '@/components/features/account/version-line';
import { AccountTab } from '@/components/features/account/account-tab';
import { NotificationsTab } from '@/components/features/account/notifications-tab';
import { AppearanceTab } from '@/components/features/account/appearance-tab';
import { InstallSettingsRow } from '@/components/pwa/install-prompt';
import { MembersPanel } from '@/components/features/account/members-panel';
import { PageTransition } from '@/components/ui/page-transition';
import { SettingsSkeleton } from '@/components/skeletons/settings-skeleton';

type Tab = 'general' | 'miembros';

const rise = {
  hidden: { opacity: 0, y: 12 },
  show: { opacity: 1, y: 0, transition: SPRINGS.gentle },
};

function SettingsContent() {
  const { user, profile, access } = useAuth();
  const { simulating, simulatedDesignerName, exitToManager } = useViewAs();
  // La pestaña Miembros la ve quien invita o reparte roles en algún departamento.
  const canMembers = canSeeMembers(access);
  const searchParams = useSearchParams();
  const initialTab: Tab =
    canMembers && searchParams.get('tab') === 'miembros' ? 'miembros' : 'general';
  const [tab, setTab] = useState<Tab>(initialTab);

  const {
    givenName,
    setGivenName,
    familyName,
    setFamilyName,
    alias,
    setAlias,
    preferences,
    togglePreference,
    replacePreferences,
    uploading,
    loading,
    saveNames,
    uploadAvatar,
  } = useUserPreferences();

  const tabs: { id: Tab; label: string }[] = canMembers
    ? [
        { id: 'general', label: 'General' },
        { id: 'miembros', label: 'Miembros' },
      ]
    : [{ id: 'general', label: 'General' }];

  const activeTab: Tab = canMembers ? tab : 'general';

  return (
    <PageTransition
      loading={loading}
      skeleton={<SettingsSkeleton isAdmin={canMembers} />}
    >
      <motion.div
        initial="hidden"
        animate="show"
        variants={{ show: { transition: { staggerChildren: STAGGER } } }}
        className="space-y-4"
      >
        {canMembers && (
          <motion.div
            variants={rise}
            className="inline-flex items-center gap-0.5 rounded-xl border border-border bg-card p-1 shadow-raised"
          >
            {tabs.map((t) => (
              <button
                key={t.id}
                type="button"
                onClick={() => setTab(t.id)}
                className={cn(
                  'h-11 rounded-lg px-4 text-xs font-medium transition-colors md:h-8 md:px-3.5',
                  activeTab === t.id
                    ? 'bg-muted text-foreground'
                    : 'text-muted-foreground hover:text-foreground'
                )}
              >
                {t.label}
              </button>
            ))}
          </motion.div>
        )}

        {activeTab === 'general' ? (
          <motion.div variants={rise} className="max-w-2xl space-y-xl pb-xl">
            {/* Viendo la app como otra persona no hay ajustes, solo la salida: el `user.id`
                es el de esa persona y la base lo deja pasar, así que guardar escribiría de
                verdad en su perfil. */}
            {simulating ? (
              <EmptyState
                title={`Viendo la app como ${simulatedDesignerName}`}
                actionLabel="Volver a tu cuenta"
                onAction={exitToManager}
              />
            ) : (
              <>
                <Section label="Cuenta">
                  <AccountTab
                    givenName={givenName}
                    onGivenNameChange={setGivenName}
                    familyName={familyName}
                    onFamilyNameChange={setFamilyName}
                    alias={alias}
                    onAliasChange={setAlias}
                    onNamesCommit={() => void saveNames()}
                    email={user?.email}
                    roleLabel={roleBadgeLabel(profile)}
                    avatarUrl={profile?.avatar_url}
                    uploading={uploading}
                    onAvatarConfirm={uploadAvatar}
                  />
                </Section>

                <Section label="Apariencia">
                  <AppearanceTab />
                </Section>

                {/* El sitio fijo para instalar (P2.3, 2026-12-04): el aviso de Inicio sale
                    una sola vez y luego hay que poder encontrarlo. */}
                <Section label="Instalar">
                  <InstallSettingsRow />
                </Section>

                <Section label="Avisos">
                  <NotificationsTab
                    preferences={preferences}
                    onToggle={togglePreference}
                    onReplace={replacePreferences}
                  />
                </Section>
              </>
            )}

            <VersionLine />
          </motion.div>
        ) : (
          <MembersPanel />
        )}
      </motion.div>
    </PageTransition>
  );
}

export default function SettingsPage() {
  return (
    <DashboardPage title="Ajustes" maxWidth="4xl" loading={false} skeleton={null}>
      <Suspense fallback={<SettingsSkeleton />}>
        <SettingsContent />
      </Suspense>
    </DashboardPage>
  );
}
