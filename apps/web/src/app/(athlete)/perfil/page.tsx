import { LogOut } from 'lucide-react';
import messages from '@/messages/pt-BR.json';
import { PRIVACY_RADIUS_LIMITS } from '@/domain/athlete/anamnesis';
import { ThemePicker } from '@/components/theme-picker';
import { getServerSession } from '@/lib/auth/session';
import { signOutAction } from '@/modules/auth/actions';
import { getAthleteProfileSettings } from '@/modules/athlete/service';
import { ProfileSettingsPanel } from '@/modules/athlete/ui/profile-settings-panel';
import { getGarminConnectionStatus } from '@/modules/garmin/service';
import { GarminConnectCard } from '@/modules/garmin/ui/garmin-connect-card';
import { PushPreferencesPanel } from '@/modules/notifications/ui/push-preferences-panel';
import { getProfileHubData } from '@/modules/profile/service';
import { AthleteProfileHub } from '@/modules/profile/ui/athlete-profile-hub';
import { CoachProfileHub } from '@/modules/profile/ui/coach-profile-hub';

export default async function AthleteProfilePage() {
  const [session, data, garmin, hubData] = await Promise.all([
    getServerSession(),
    getAthleteProfileSettings().catch(() => ({
      fullName: 'Atleta',
      timezone: 'America/Sao_Paulo',
      privacyRadiusM: PRIVACY_RADIUS_LIMITS.defaultM,
      hasActiveHealthConsent: false,
      latestAnamnesisVersion: 0,
      latestAnamnesisAnswers: null,
      goals: [],
    })),
    getGarminConnectionStatus().catch(() => ({
      connected: false,
      providerMode: 'simulated' as const,
    })),
    getProfileHubData().catch(() => null),
  ]);

  const displayName = session?.profile.fullName ?? data.fullName;
  const orgName = session?.membership?.orgName ?? 'Sem assessoria vinculada';

  return (
    <div className="space-y-6">
      <header className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">
            {messages.pages.athleteProfile.title}
          </h1>
          <p className="mt-0.5 text-sm text-muted-foreground">
            {displayName} • {orgName}
          </p>
        </div>
        <form action={signOutAction}>
          <button
            type="submit"
            className="inline-flex items-center gap-2 rounded-[var(--radius-md)] border border-border bg-surface px-3 py-1.5 text-xs font-medium text-foreground transition-colors hover:bg-surface-muted"
          >
            <LogOut className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Sair</span>
          </button>
        </form>
      </header>
      {hubData ? (
        hubData.role === 'coach' || hubData.role === 'owner' ? (
          <CoachProfileHub data={hubData} />
        ) : (
          <AthleteProfileHub data={hubData} />
        )
      ) : null}
      <section className="rounded-[var(--radius-lg)] border border-border bg-surface p-5">
        <ThemePicker />
      </section>
      <ProfileSettingsPanel
        initialFullName={data.fullName}
        initialTimezone={data.timezone}
        initialPrivacyRadiusM={data.privacyRadiusM}
        initialHealthConsent={data.hasActiveHealthConsent}
        latestAnamnesisVersion={data.latestAnamnesisVersion}
        goals={data.goals}
      />
      <GarminConnectCard
        initialConnected={garmin.connected}
        providerMode={garmin.providerMode}
      />
      <PushPreferencesPanel />
    </div>
  );
}
