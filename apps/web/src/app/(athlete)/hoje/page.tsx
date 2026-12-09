import messages from '@/messages/pt-BR.json';
import { getAthleteTodayData } from '@/modules/athlete/service';
import { TodayWorkoutView } from '@/modules/athlete/ui/today-workout-view';

export const dynamic = 'force-dynamic';

export default async function AthleteTodayPage() {
  const data = await getAthleteTodayData().catch(() => ({
    todayIso: new Date().toISOString().slice(0, 10),
    timezone: 'America/Sao_Paulo',
    workout: null,
    nextGoal: null,
    anamnesisPending: false,
    garminConnected: false,
  }));

  return (
    <div className="space-y-5">
      <header>
        <h1 className="text-2xl font-bold tracking-tight">
          {messages.pages.athleteToday.title}
        </h1>
      </header>
      <TodayWorkoutView
        todayIso={data.todayIso}
        workout={data.workout}
        nextGoal={data.nextGoal}
        anamnesisPending={data.anamnesisPending}
        garminConnected={data.garminConnected}
      />
    </div>
  );
}
