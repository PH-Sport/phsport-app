'use client';

import { Suspense, useState } from 'react';
import { useSearchParams } from 'next/navigation';
import { motion } from 'framer-motion';
import { Save, Loader2 } from 'lucide-react';
import { DashboardPage } from '@/components/ui/dashboard-page';
import { Section } from '@/components/ui/section';
import { Button } from '@/components/ui/button';
import { SPRINGS, STAGGER } from '@/components/ui/animations';
import { cn } from '@/lib/utils';
import { useAuth } from '@/lib/auth/auth-context';
import { useUserPreferences } from '@/lib/hooks/use-user-preferences';
import { canSeeMembers, roleBadgeLabel } from '@/lib/utils/access';
import { showsCreative } from '@/lib/utils/navigation';
import { useViewAs } from '@/lib/auth/view-as-context';
import { DebugSection } from '@/components/features/account/debug-section';
import { AccountTab } from '@/components/features/account/account-tab';
import { NotificationsTab } from '@/components/features/account/notifications-tab';
import { AppearanceTab } from '@/components/features/account/appearance-tab';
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
  // La identidad real, no la efectiva: si se está viendo la app como otra persona,
  // tiene que seguir aquí la salida.
  const { isDev, simulating } = useViewAs();
  // La pestaña Miembros la ve quien invita o reparte roles en algún departamento.
  const canMembers = canSeeMembers(access);
  const showsDesign = showsCreative(access);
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
    defaultView,
    setDefaultView,
    preferences,
    togglePreference,
    saving,
    uploading,
    loading,
    save,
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
      variant="fadeSlide"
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
            {/* Viendo como otra persona solo queda Debug: el `user.id` es el de esa persona
              y la base lo deja pasar, así que guardar escribiría de verdad en su perfil. */}
            {!simulating && (
              <>
                <Section label="Cuenta" hint="Tu nombre y datos de acceso">
                  <AccountTab
                    givenName={givenName}
                    onGivenNameChange={setGivenName}
                    familyName={familyName}
                    onFamilyNameChange={setFamilyName}
                    alias={alias}
                    onAliasChange={setAlias}
                    email={user?.email}
                    roleLabel={roleBadgeLabel(profile)}
                    avatarUrl={profile?.avatar_url}
                    uploading={uploading}
                    onAvatarConfirm={uploadAvatar}
                  />
                </Section>

                <Section label="Apariencia" hint="Cómo se ve la app en este dispositivo">
                  <AppearanceTab
                    defaultView={defaultView}
                    onDefaultViewChange={setDefaultView}
                    showDesignPreferences={showsDesign}
                  />
                </Section>

                {/* Los tres avisos son de diseños y un agente hoy no recibe ninguno: si un día
              los recibe, esta sección vuelve para él. */}
                {showsDesign && (
                  <Section label="Notificaciones" hint="Qué te avisa la app y por dónde">
                    <NotificationsTab preferences={preferences} onToggle={togglePreference} />
                  </Section>
                )}

                <div className="flex justify-end">
                  <Button onClick={save} disabled={saving} className="min-w-[150px]">
                    {saving ? (
                      <>
                        <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                        Guardando
                      </>
                    ) : (
                      <>
                        <Save className="mr-2 h-4 w-4" />
                        Guardar cambios
                      </>
                    )}
                  </Button>
                </div>
              </>
            )}

            {/* Después de «Guardar»: esto se aplica al elegir, no al guardar. */}
            {isDev && <DebugSection />}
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
