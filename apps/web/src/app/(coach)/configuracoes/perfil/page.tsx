import { getProfileHubData } from '@/modules/profile/service';
import { AthleteProfileHub } from '@/modules/profile/ui/athlete-profile-hub';
import { CoachProfileHub } from '@/modules/profile/ui/coach-profile-hub';

export default async function CoachProfilePage() {
  const data = await getProfileHubData();

  return (
    <div className="space-y-6">
      <header>
        <h1 className="text-2xl font-bold tracking-tight">Perfil</h1>
      </header>
      {data.role === 'coach' || data.role === 'owner' ? (
        <CoachProfileHub data={data} />
      ) : (
        <AthleteProfileHub data={data} />
      )}
    </div>
  );
}
