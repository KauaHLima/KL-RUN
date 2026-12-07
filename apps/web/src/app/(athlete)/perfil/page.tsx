import messages from '@/messages/pt-BR.json';
import { PRIVACY_RADIUS_LIMITS } from '@/domain/athlete/anamnesis';
import { getAthleteProfileSettings } from '@/modules/athlete/service';
import { ProfileSettingsPanel } from '@/modules/athlete/ui/profile-settings-panel';
import { getGarminConnectionStatus } from '@/modules/garmin/service';
import { GarminConnectCard } from '@/modules/garmin/ui/garmin-connect-card';
import { PushPreferencesPanel } from '@/modules/notifications/ui/push-preferences-panel';

export default async function AthleteProfilePage() {
  const [data, garmin] = await Promise.all([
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
  ]);

  return (
    <div className="space-y-6">
      <header>
        <h1 className="text-2xl font-bold tracking-tight">
          {messages.pages.athleteProfile.title}
        </h1>
      </header>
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
