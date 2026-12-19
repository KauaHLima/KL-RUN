import { getServerSession } from '@/lib/auth/session';
import { ForbiddenError, ValidationError } from '@/lib/errors';
import { enqueueFeedPostIndex } from '@/lib/rag/indexer';
import { createSupabaseAdminClient } from '@/lib/supabase/admin';
import { createSupabaseServerClient } from '@/lib/supabase/server';

export interface FeedCommentItem {
  id: string;
  postId: string;
  userId: string;
  authorName: string;
  content: string;
  createdAt: string;
}

export interface FeedPostItem {
  id: string;
  orgId: string;
  athleteId: string;
  athleteName: string;
  caption: string | null;
  photoUrl: string | null;
  distanceM: number;
  durationS: number;
  avgHr: number | null;
  performedAt: string;
  createdAt: string;
  steps: unknown[] | null;
  routePoints: [number, number][] | null;
  rpe: number | null;
  hasPain: boolean;
  painNotes: string | null;
  coachFeedback: string | null;
  coachFeedbackAt: string | null;
  likesCount: number;
  likedByMe: boolean;
  comments: FeedCommentItem[];
}

export async function listTeamFeedPosts(): Promise<{
  currentUserId: string;
  currentUserName: string;
  currentRole: string;
  posts: FeedPostItem[];
}> {
  const [session, supabase] = await Promise.all([
    getServerSession(),
    createSupabaseServerClient(),
  ]);
  if (!session || !session.membership) {
    throw new ForbiddenError();
  }

  const { data } = await supabase
    .from('feed_posts')
    .select(
      'id, org_id, athlete_id, caption, photo_url, distance_m, duration_s, avg_hr, performed_at, created_at, steps, route_points, rpe, has_pain, pain_notes, coach_feedback, coach_feedback_by, coach_feedback_at, profiles:athlete_id(full_name), feed_likes(user_id)',
    )
    .eq('org_id', session.membership.orgId)
    .order('created_at', { ascending: false })
    .limit(50);

  const rows = data ?? [];
  const postIds = rows.map((r) => String(r.id));

  const { data: commentsData } =
    postIds.length > 0
      ? await supabase
          .from('feed_comments')
          .select('id, post_id, user_id, content, created_at')
          .in('post_id', postIds)
          .order('created_at', { ascending: true })
      : { data: [] };

  const profileIds = Array.from(
    new Set([
      session.user.id,
      ...(commentsData ?? []).map((c) => String(c.user_id)),
    ]),
  );

  const { data: profilesData } =
    profileIds.length > 0
      ? await supabase
          .from('profiles')
          .select('id, full_name')
          .in('id', profileIds)
      : { data: [] };

  const nameById = new Map<string, string>();
  for (const p of profilesData ?? []) {
    if (p.id && p.full_name) nameById.set(String(p.id), String(p.full_name));
  }

  const commentsByPost = new Map<string, FeedCommentItem[]>();
  for (const c of commentsData ?? []) {
    const pid = String(c.post_id);
    const uid = String(c.user_id);
    const list = commentsByPost.get(pid) ?? [];
    list.push({
      id: String(c.id),
      postId: pid,
      userId: uid,
      authorName: nameById.get(uid) ?? 'Atleta',
      content: String(c.content ?? ''),
      createdAt: String(c.created_at),
    });
    commentsByPost.set(pid, list);
  }

  const posts: FeedPostItem[] = rows.map((row) => {
    const profile = Array.isArray(row.profiles) ? row.profiles[0] : row.profiles;
    const likes = Array.isArray(row.feed_likes) ? row.feed_likes : [];
    const likedByMe = likes.some(
      (l) => typeof l === 'object' && l !== null && 'user_id' in l && l.user_id === session.user.id,
    );
    const postId = String(row.id);

    return {
      id: postId,
      orgId: String(row.org_id),
      athleteId: String(row.athlete_id),
      athleteName:
        profile && typeof profile === 'object' && 'full_name' in profile
          ? String(profile.full_name)
          : 'Atleta',
      caption: row.caption ? String(row.caption) : null,
      photoUrl: row.photo_url ? String(row.photo_url) : null,
      distanceM: Number(row.distance_m ?? 0),
      durationS: Number(row.duration_s ?? 0),
      avgHr: row.avg_hr !== null ? Number(row.avg_hr) : null,
      performedAt: String(row.performed_at),
      createdAt: String(row.created_at),
      steps: Array.isArray(row.steps) && row.steps.length > 0 ? row.steps : null,
      routePoints: Array.isArray(row.route_points) && row.route_points.length >= 2
        ? (row.route_points as unknown[])
            .filter(
              (pt): pt is [number, number] =>
                Array.isArray(pt) &&
                pt.length >= 2 &&
                typeof pt[0] === 'number' &&
                typeof pt[1] === 'number',
            )
        : null,
      rpe: row.rpe !== null && row.rpe !== undefined ? Number(row.rpe) : null,
      hasPain: Boolean(row.has_pain),
      painNotes: row.pain_notes ? String(row.pain_notes) : null,
      coachFeedback: row.coach_feedback ? String(row.coach_feedback) : null,
      coachFeedbackAt: row.coach_feedback_at ? String(row.coach_feedback_at) : null,
      likesCount: likes.length,
      likedByMe,
      comments: commentsByPost.get(postId) ?? [],
    };
  });

  return {
    currentUserId: session.user.id,
    currentUserName: nameById.get(session.user.id) ?? 'Você',
    currentRole: session.membership.role,
    posts,
  };
}

export async function createFeedPost(input: {
  caption?: string | null;
  photoUrl?: string | null;
  distanceM: number;
  durationS: number;
  avgHr?: number | null;
  performedAtIso: string;
  steps?: unknown[] | null;
  routePoints?: [number, number][] | null;
  rpe?: number | null;
  hasPain?: boolean;
  painNotes?: string | null;
}) {
  const [session, supabase] = await Promise.all([
    getServerSession(),
    createSupabaseServerClient(),
  ]);
  if (!session || !session.membership) {
    throw new ForbiddenError('Vincule-se a uma assessoria para publicar no feed.');
  }

  const { data, error } = await supabase
    .from('feed_posts')
    .insert({
      org_id: session.membership.orgId,
      athlete_id: session.user.id,
      caption: input.caption?.trim() || null,
      photo_url: input.photoUrl || null,
      distance_m: input.distanceM,
      duration_s: input.durationS,
      avg_hr: input.avgHr ?? null,
      performed_at: input.performedAtIso,
      steps: input.steps ?? null,
      route_points: input.routePoints ?? null,
      rpe: input.rpe ?? null,
      has_pain: Boolean(input.hasPain),
      pain_notes: input.hasPain ? input.painNotes?.trim() || null : null,
    })
    .select('id')
    .single();

  if (error || !data) {
    throw new ValidationError(`Não foi possível publicar no feed: ${error?.message ?? 'erro'}`);
  }
  const postId = String(data.id);
  enqueueFeedPostIndex({ postId, orgId: session.membership.orgId });
  return { id: postId };
}

export async function toggleFeedLike(postId: string) {
  const [session, supabase] = await Promise.all([
    getServerSession(),
    createSupabaseServerClient(),
  ]);
  if (!session) throw new ForbiddenError();

  const { data: existing } = await supabase
    .from('feed_likes')
    .select('post_id')
    .eq('post_id', postId)
    .eq('user_id', session.user.id)
    .maybeSingle();

  if (existing) {
    await supabase
      .from('feed_likes')
      .delete()
      .eq('post_id', postId)
      .eq('user_id', session.user.id);
    return { liked: false };
  }

  const { error } = await supabase.from('feed_likes').insert({
    post_id: postId,
    user_id: session.user.id,
  });
  if (error) throw new ValidationError('Não foi possível curtir o post.');
  return { liked: true };
}

export async function deleteFeedPost(postId: string) {
  const [session, supabase] = await Promise.all([
    getServerSession(),
    createSupabaseServerClient(),
  ]);
  if (!session) throw new ForbiddenError();

  const { error } = await supabase
    .from('feed_posts')
    .delete()
    .eq('id', postId)
    .eq('athlete_id', session.user.id);
  if (error) throw new ValidationError('Não foi possível excluir o post.');
  return { ok: true as const };
}

export async function replyToFeedPost(input: { postId: string; feedback: string }) {
  const session = await getServerSession();
  if (!session || !session.membership) throw new ForbiddenError();
  if (session.membership.role !== 'coach' && session.membership.role !== 'owner') {
    throw new ForbiddenError('Apenas treinadores podem responder no feed.');
  }
  const text = input.feedback.trim();
  if (!text) {
    throw new ValidationError('Escreva um feedback antes de enviar.');
  }

  const nowIso = new Date().toISOString();
  const admin = createSupabaseAdminClient();
  const { error } = await admin
    .from('feed_posts')
    .update({
      coach_feedback: text,
      coach_feedback_by: session.user.id,
      coach_feedback_at: nowIso,
    })
    .eq('id', input.postId)
    .eq('org_id', session.membership.orgId);

  if (error) {
    throw new ValidationError(`Não foi possível salvar feedback: ${error.message}`);
  }
  enqueueFeedPostIndex({ postId: input.postId, orgId: session.membership.orgId });
  return { coachFeedback: text, coachFeedbackAt: nowIso };
}

export async function addFeedComment(input: { postId: string; content: string }) {
  const [session, supabase] = await Promise.all([
    getServerSession(),
    createSupabaseServerClient(),
  ]);
  if (!session || !session.membership) throw new ForbiddenError();

  const text = input.content.trim();
  if (!text) throw new ValidationError('Escreva um comentário.');

  const { data, error } = await supabase
    .from('feed_comments')
    .insert({
      post_id: input.postId,
      user_id: session.user.id,
      content: text,
    })
    .select('id, created_at')
    .single();

  if (error || !data) {
    throw new ValidationError(`Não foi possível comentar: ${error?.message ?? 'erro'}`);
  }

  return {
    id: String(data.id),
    createdAt: String(data.created_at),
  };
}

export async function deleteFeedComment(commentId: string) {
  const [session, supabase] = await Promise.all([
    getServerSession(),
    createSupabaseServerClient(),
  ]);
  if (!session) throw new ForbiddenError();

  const { error } = await supabase
    .from('feed_comments')
    .delete()
    .eq('id', commentId)
    .eq('user_id', session.user.id);

  if (error) {
    throw new ValidationError('Não foi possível excluir o comentário.');
  }
  return { ok: true as const };
}
