import messages from '@/messages/pt-BR.json';
import { listPendingCoachFeedbacks } from '@/modules/feedbacks/service';
import { CoachFeedbacksQueue } from '@/modules/feedbacks/ui/coach-feedbacks-queue';

export default async function CoachFeedbacksPage() {
  const items = await listPendingCoachFeedbacks().catch(() => []);

  return (
    <div className="space-y-6">
      <header>
        <h1 className="text-2xl font-bold tracking-tight">
          {messages.pages.coachFeedbacks.title}
        </h1>
      </header>
      <CoachFeedbacksQueue items={items} />
    </div>
  );
}
