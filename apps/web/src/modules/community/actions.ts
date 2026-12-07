'use server';

import { revalidatePath } from 'next/cache';
import { z } from 'zod';
import { isAppError } from '@/lib/errors';
import { createStory, reactToStory } from './service';

const storySchema = z.object({
  caption: z.string().trim().min(1).max(280),
  mediaPath: z.string().max(300).nullable().optional(),
});

const reactSchema = z.object({
  postId: z.string().uuid(),
  reaction: z.enum(['clap', 'fire', 'strong']),
});

export type CommunityActionResult =
  | { ok: true }
  | { ok: false; code: string; message: string };

export async function createStoryAction(raw: unknown): Promise<CommunityActionResult> {
  const parsed = storySchema.safeParse(raw);
  if (!parsed.success) return { ok: false, code: 'VALIDATION_ERROR', message: 'Escreva uma legenda.' };
  try {
    await createStory(parsed.data);
    revalidatePath('/comunidade');
    return { ok: true };
  } catch (error) {
    if (isAppError(error)) return { ok: false, code: error.code, message: error.message };
    return { ok: false, code: 'INTERNAL_ERROR', message: 'Erro ao publicar story.' };
  }
}

export async function reactToStoryAction(raw: unknown): Promise<CommunityActionResult> {
  const parsed = reactSchema.safeParse(raw);
  if (!parsed.success) return { ok: false, code: 'VALIDATION_ERROR', message: 'Reação inválida.' };
  try {
    await reactToStory(parsed.data);
    revalidatePath('/comunidade');
    return { ok: true };
  } catch (error) {
    if (isAppError(error)) return { ok: false, code: error.code, message: error.message };
    return { ok: false, code: 'INTERNAL_ERROR', message: 'Erro ao reagir.' };
  }
}
