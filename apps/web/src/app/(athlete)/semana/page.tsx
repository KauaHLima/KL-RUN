import messages from '@/messages/pt-BR.json';
import { getAthleteScheduleData } from '@/modules/athlete/service';
import { WeekMonthSchedule } from '@/modules/athlete/ui/week-month-schedule';

export default async function AthleteWeekPage() {
  const data = await getAthleteScheduleData().catch(() => ({
    todayIso: new Date().toISOString().slice(0, 10),
    weekStartIso: new Date().toISOString().slice(0, 10),
    timezone: 'America/Sao_Paulo',
    weekWorkouts: [],
    monthWorkouts: [],
  }));

  return (
    <div className="space-y-6">
      <header>
        <h1 className="text-2xl font-bold tracking-tight">
          {messages.pages.athleteWeek.title}
        </h1>
      </header>
      <WeekMonthSchedule
        weekStartIso={data.weekStartIso}
        initialWeekWorkouts={data.weekWorkouts}
        initialMonthWorkouts={data.monthWorkouts}
      />
    </div>
  );
}
