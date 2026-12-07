import { listActiveOrgStories } from '@/modules/community/service';
import { StoriesFeed } from '@/modules/community/ui/stories-feed';
import { StickerGenerator } from '@/modules/community/ui/sticker-generator';
import { listPartnersAndProfessionals } from '@/modules/partners/service';
import { PartnersDirectory } from '@/modules/partners/ui/partners-directory';

export default async function AthleteCommunityPage() {
  const [community, directory] = await Promise.all([
    listActiveOrgStories().catch(() => ({ orgName: 'Cadência', stories: [] })),
    listPartnersAndProfessionals().catch(() => ({ partners: [], professionals: [] })),
  ]);

  return (
    <div className="space-y-6">
      <header>
        <h1 className="text-2xl font-bold tracking-tight">Comunidade</h1>
      </header>
      <StoriesFeed stories={community.stories} />
      <StickerGenerator
        orgName={community.orgName}
        distanceM={10000}
        durationS={2750}
        paceSecPerKm={275}
        dateLabel={new Date().toLocaleDateString('pt-BR')}
      />
      <PartnersDirectory
        partners={directory.partners}
        professionals={directory.professionals}
      />
    </div>
  );
}
