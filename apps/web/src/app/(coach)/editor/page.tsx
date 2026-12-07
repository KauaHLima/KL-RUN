import messages from '@/messages/pt-BR.json';
import { WorkoutEditor } from '@/modules/plans/ui/workout-editor';

export default function CoachEditorPage() {
  const today = new Date().toISOString().slice(0, 10);
  return (
    <div className="space-y-6">
      <header>
        <h1 className="text-2xl font-bold tracking-tight">
          {messages.pages.coachEditor.title}
        </h1>
      </header>
      <WorkoutEditor defaultDate={today} />
    </div>
  );
}
