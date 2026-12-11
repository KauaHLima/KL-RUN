import { redirect } from 'next/navigation';
import AthleteLayout from '@/app/(athlete)/layout';
import CoachLayout from '@/app/(coach)/layout';
import { getServerSession } from '@/lib/auth/session';

export default async function FeedLayout({ children }: { children: React.ReactNode }) {
  const session = await getServerSession();
  if (!session) {
    redirect('/login');
  }
  if (!session.membership) {
    redirect('/onboarding');
  }

  if (session.membership.role === 'coach' || session.membership.role === 'owner') {
    return <CoachLayout>{children}</CoachLayout>;
  }

  return <AthleteLayout>{children}</AthleteLayout>;
}
