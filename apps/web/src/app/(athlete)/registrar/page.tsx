import messages from '@/messages/pt-BR.json';
import { RegisterActivityPanel } from '@/modules/activities/ui/register-activity-panel';

export default async function AthleteLogPage({
  searchParams,
}: {
  searchParams: Promise<{ workoutId?: string }>;
}) {
  const { workoutId } = await searchParams;

  return (
    <div className="space-y-6">
      <header>
        <h1 className="text-2xl font-bold tracking-tight">
          {messages.pages.athleteLog.title}
        </h1>
      </header>
      <RegisterActivityPanel initialWorkoutId={workoutId} />
    </div>
  );
}
