import Link from 'next/link';
import { getAthleteProfileSettings } from '@/modules/athlete/service';
import { AnamnesisWizard } from '@/modules/athlete/ui/anamnesis-wizard';

export default async function AthleteAnamnesisPage() {
  const data = await getAthleteProfileSettings().catch(() => ({
    latestAnamnesisVersion: 0,
    latestAnamnesisAnswers: null,
  }));

  return (
    <div className="space-y-6">
      <header>
        <Link href="/perfil" className="text-xs text-muted-foreground hover:underline">
          ← Voltar para perfil
        </Link>
        <h1 className="mt-1 text-2xl font-bold tracking-tight">Anamnese</h1>
      </header>
      <AnamnesisWizard
        initialVersion={data.latestAnamnesisVersion}
        initialAnswers={data.latestAnamnesisAnswers}
      />
    </div>
  );
}
