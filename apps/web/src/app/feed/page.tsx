import { listTeamFeedPosts } from '@/modules/feed/service';
import { TeamFeed } from '@/modules/feed/ui/team-feed';

export const dynamic = 'force-dynamic';

export default async function TeamFeedPage() {
  const data = await listTeamFeedPosts();
  return (
    <TeamFeed
      currentUserId={data.currentUserId}
      currentUserName={data.currentUserName}
      currentRole={data.currentRole}
      initialPosts={data.posts}
    />
  );
}
