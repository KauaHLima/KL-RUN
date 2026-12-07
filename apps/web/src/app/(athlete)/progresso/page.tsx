import messages from '@/messages/pt-BR.json';
import { getAthleteProgressData } from '@/modules/progress/service';
import { AthleteProgressView } from '@/modules/progress/ui/athlete-progress-view';

export default async function AthleteProgressPage() {
  const data = await getAthleteProgressData().catch(() => ({
    volume: { weeklyDistanceM: 0, weeklyDurationS: 0, monthlyDistanceM: 0, monthlyDurationS: 0 },
    avgPaceSecPerKm: null,
    adherence: { planned: 0, completed: 0, ratePercent: 0 },
    nextGoal: null,
    threeKmEvolution: [],
    currentRecords: { '5K': null, '10K': null, '21.1K': null, '42.2K': null },
    recordHistory: [],
  }));

  return (
    <div className="space-y-6">
      <header>
        <h1 className="text-2xl font-bold tracking-tight">
          {messages.pages.athleteProgress.title}
        </h1>
      </header>
      <AthleteProgressView
        weeklyDistanceM={data.volume.weeklyDistanceM}
        monthlyDistanceM={data.volume.monthlyDistanceM}
        avgPaceSecPerKm={data.avgPaceSecPerKm}
        adherencePercent={data.adherence.ratePercent}
        nextGoal={data.nextGoal}
        threeKmEvolution={data.threeKmEvolution}
        currentRecords={data.currentRecords}
        recordHistory={data.recordHistory}
      />
    </div>
  );
}
