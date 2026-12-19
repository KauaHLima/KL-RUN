import { KloopCopilotDrawer } from '@/components/KloopCopilotDrawer';
import { getServerSession } from '@/lib/auth/session';
import messages from '@/messages/pt-BR.json';
import { getAthleteTodayData } from '@/modules/athlete/service';
import { TodayWorkoutView } from '@/modules/athlete/ui/today-workout-view';

export const dynamic = 'force-dynamic';

export default async function AthleteTodayPage() {
  const [session, data] = await Promise.all([
    getServerSession(),
    getAthleteTodayData().catch(() => ({
      todayIso: new Date().toISOString().slice(0, 10),
      timezone: 'America/Sao_Paulo',
      workout: null,
      nextGoal: null,
      anamnesisPending: false,
      garminConnected: false,
    })),
  ]);

  return (
    <div className="space-y-5">
      <header className="flex flex-wrap items-center justify-between gap-2">
        <h1 className="text-2xl font-bold tracking-tight">
          {messages.pages.athleteToday.title}
        </h1>
        {session?.membership ? (
          <KloopCopilotDrawer
            athleteId={session.user.id}
            athleteName={session.profile.fullName}
            role="athlete"
          />
        ) : null}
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
