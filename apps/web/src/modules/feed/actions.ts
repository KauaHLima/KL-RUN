'use server';

import { revalidatePath } from 'next/cache';
import { z } from 'zod';
import { isAppError } from '@/lib/errors';
import {
  addFeedComment,
  createFeedPost,
  deleteFeedComment,
  deleteFeedPost,
  replyToFeedPost,
  toggleFeedLike,
} from './service';

const createPostSchema = z.object({
  caption: z.string().max(500).nullable().optional(),
  photoUrl: z.string().url().nullable().optional(),
  distanceM: z.number().int().min(100).max(300000),
  durationS: z.number().int().min(10).max(86400),
  avgHr: z.number().int().min(30).max(240).nullable().optional(),
  performedAtIso: z.string().datetime(),
  steps: z.array(z.unknown()).nullable().optional(),
  routePoints: z.array(z.tuple([z.number(), z.number()])).max(200).nullable().optional(),
  rpe: z.number().int().min(1).max(10).nullable().optional(),
  hasPain: z.boolean().optional(),
  painNotes: z.string().max(300).nullable().optional(),
});

const replyPostSchema = z.object({
  postId: z.string().uuid(),
  feedback: z.string().trim().min(1).max(600),
});

const commentPostSchema = z.object({
  postId: z.string().uuid(),
  content: z.string().trim().min(1).max(500),
});

export type FeedActionResult<T = undefined> =
  | { ok: true; data?: T }
  | { ok: false; message: string };

function mapError(error: unknown): FeedActionResult {
  if (isAppError(error)) return { ok: false, message: error.message };
  return { ok: false, message: 'Erro inesperado no feed.' };
}

export async function createFeedPostAction(
  raw: unknown,
): Promise<FeedActionResult<{ id: string }>> {
  const parsed = createPostSchema.safeParse(raw);
  if (!parsed.success) {
    return { ok: false, message: 'Dados inválidos para publicação no feed.' };
  }
  try {
    const data = await createFeedPost(parsed.data);
    revalidatePath('/feed');
    return { ok: true, data };
  } catch (error) {
    return mapError(error);
  }
}

export async function toggleFeedLikeAction(
  postId: string,
): Promise<FeedActionResult<{ liked: boolean }>> {
  if (!z.string().uuid().safeParse(postId).success) {
    return { ok: false, message: 'Post inválido.' };
  }
  try {
    const data = await toggleFeedLike(postId);
    revalidatePath('/feed');
    return { ok: true, data };
  } catch (error) {
    return mapError(error);
  }
}

export async function deleteFeedPostAction(postId: string): Promise<FeedActionResult> {
  if (!z.string().uuid().safeParse(postId).success) {
    return { ok: false, message: 'Post inválido.' };
  }
  try {
    await deleteFeedPost(postId);
    revalidatePath('/feed');
    return { ok: true };
  } catch (error) {
    return mapError(error);
  }
}

export async function replyToFeedPostAction(
  raw: unknown,
): Promise<FeedActionResult<{ coachFeedback: string; coachFeedbackAt: string }>> {
  const parsed = replyPostSchema.safeParse(raw);
  if (!parsed.success) {
    return { ok: false, message: 'Escreva um feedback válido para enviar.' };
  }
  try {
    const data = await replyToFeedPost(parsed.data);
    revalidatePath('/feed');
    return { ok: true, data };
  } catch (error) {
    return mapError(error);
  }
}

export async function addFeedCommentAction(
  raw: unknown,
): Promise<FeedActionResult<{ id: string; createdAt: string }>> {
  const parsed = commentPostSchema.safeParse(raw);
  if (!parsed.success) {
    return { ok: false, message: 'Escreva um comentário válido.' };
  }
  try {
    const data = await addFeedComment(parsed.data);
    revalidatePath('/feed');
    return { ok: true, data };
  } catch (error) {
    return mapError(error);
  }
}

export async function deleteFeedCommentAction(commentId: string): Promise<FeedActionResult> {
  if (!z.string().uuid().safeParse(commentId).success) {
    return { ok: false, message: 'Comentário inválido.' };
  }
  try {
    await deleteFeedComment(commentId);
    revalidatePath('/feed');
    return { ok: true };
  } catch (error) {
    return mapError(error);
  }
}
