import { computeStoryExpiresAt } from '@/domain/community/rules';
import { ForbiddenError, ValidationError } from '@/lib/errors';
import { createSupabaseServerClient } from '@/lib/supabase/server';

const SIGNED_MEDIA_TTL_S = 120;

export interface StoryItem {
  id: string;
  authorName: string;
  caption: string | null;
  mediaUrl: string | null;
  createdAt: string;
  expiresAt: string;
  reactionsCount: number;
}

export async function listActiveOrgStories(): Promise<{
  orgName: string;
  stories: StoryItem[];
}> {
  const supabase = await createSupabaseServerClient();
  const { data: authData } = await supabase.auth.getUser();
  if (!authData.user) return { orgName: 'Cadência', stories: [] };

  const { data: m } = await supabase
    .from('memberships')
    .select('org_id, organizations:org_id(name)')
    .eq('user_id', authData.user.id)
    .eq('status', 'active')
    .limit(1)
    .maybeSingle();

  if (!m) return { orgName: 'Cadência', stories: [] };
  const org = Array.isArray(m.organizations) ? m.organizations[0] : m.organizations;
  const orgName = org && 'name' in org ? String(org.name) : 'Cadência';

  const { data: rows } = await supabase
    .from('posts')
    .select('id, caption, media_path, created_at, expires_at, profiles:author_id(full_name), post_reactions(id)')
    .eq('org_id', m.org_id)
    .gt('expires_at', new Date().toISOString())
    .order('created_at', { ascending: false })
    .limit(30);

  const stories: StoryItem[] = [];
  for (const row of rows ?? []) {
    const profile = Array.isArray(row.profiles) ? row.profiles[0] : row.profiles;
    let mediaUrl: string | null = null;
    if (row.media_path) {
      const { data: signed } = await supabase.storage
        .from('story-media')
        .createSignedUrl(String(row.media_path), SIGNED_MEDIA_TTL_S);
      mediaUrl = signed?.signedUrl ?? null;
    }

    stories.push({
      id: String(row.id),
      authorName:
        profile && typeof profile === 'object' && 'full_name' in profile
          ? String(profile.full_name)
          : 'Atleta',
      caption: row.caption ? String(row.caption) : null,
      mediaUrl,
      createdAt: String(row.created_at),
      expiresAt: String(row.expires_at),
      reactionsCount: Array.isArray(row.post_reactions) ? row.post_reactions.length : 0,
    });
  }

  return { orgName, stories };
}

export async function createStory(input: { caption: string; mediaPath?: string | null }) {
  const supabase = await createSupabaseServerClient();
  const { data: authData } = await supabase.auth.getUser();
  if (!authData.user) throw new ForbiddenError();

  const { data: m } = await supabase
    .from('memberships')
    .select('org_id')
    .eq('user_id', authData.user.id)
    .eq('status', 'active')
    .limit(1)
    .maybeSingle();
  if (!m) throw new ForbiddenError();

  const expiresAt = computeStoryExpiresAt(new Date()).toISOString();
  const { error } = await supabase.from('posts').insert({
    org_id: m.org_id,
    author_id: authData.user.id,
    caption: input.caption.trim(),
    media_path: input.mediaPath ?? null,
    expires_at: expiresAt,
  });
  if (error) {
    throw new ForbiddenError('Não foi possível publicar o story (verifique permissões).');
  }
}

export async function reactToStory(input: {
  postId: string;
  reaction: 'clap' | 'fire' | 'strong';
}) {
  const supabase = await createSupabaseServerClient();
  const { data: authData } = await supabase.auth.getUser();
  if (!authData.user) throw new ForbiddenError();

  const { data: m } = await supabase
    .from('memberships')
    .select('org_id')
    .eq('user_id', authData.user.id)
    .eq('status', 'active')
    .limit(1)
    .maybeSingle();
  if (!m) throw new ForbiddenError();

  const { error } = await supabase.from('post_reactions').upsert(
    {
      org_id: m.org_id,
      post_id: input.postId,
      user_id: authData.user.id,
      reaction: input.reaction,
    },
    { onConflict: 'post_id,user_id' },
  );
  if (error) throw new ValidationError('Não foi possível reagir ao story.');
}
