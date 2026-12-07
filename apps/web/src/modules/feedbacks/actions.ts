'use server';

import { revalidatePath } from 'next/cache';
import { z } from 'zod';
import { isAppError } from '@/lib/errors';
import {
  markFeedbackAsRead,
  replyToFeedback,
  requestFeedbackPhotoUploadUrl,
  submitWorkoutFeedback,
} from './service';

const feedbackSchema = z.object({
  workoutId: z.string().uuid(),
  feeling: z.number().int().min(1).max(6),
  rpe: z.number().int().min(1).max(10).nullable().optional(),
  note: z.string().max(1000).nullable().optional(),
  photoPath: z.string().max(300).nullable().optional(),
});

const photoUploadSchema = z.object({
  mimeType: z.enum(['image/jpeg', 'image/png', 'image/webp']),
  sizeBytes: z.number().int().positive(),
});

const replySchema = z.object({
  feedbackId: z.string().uuid(),
  body: z.string().trim().min(1).max(1000),
});

export type FeedbackActionResult<T = undefined> =
  | { ok: true; data?: T }
  | { ok: false; code: string; message: string };

function mapError(error: unknown): FeedbackActionResult {
  if (isAppError(error)) return { ok: false, code: error.code, message: error.message };
  return { ok: false, code: 'INTERNAL_ERROR', message: 'Erro inesperado no feedback.' };
}

export async function requestFeedbackPhotoUploadUrlAction(
  raw: unknown,
): Promise<FeedbackActionResult<{ storagePath: string; signedUrl: string }>> {
  const parsed = photoUploadSchema.safeParse(raw);
  if (!parsed.success) {
    return { ok: false, code: 'VALIDATION_ERROR', message: 'Use imagem JPG, PNG ou WebP até 5 MB.' };
  }
  try {
    const data = await requestFeedbackPhotoUploadUrl(parsed.data);
    return { ok: true, data };
  } catch (error) {
    return mapError(error);
  }
}

export async function submitWorkoutFeedbackAction(
  raw: unknown,
): Promise<FeedbackActionResult<{ id: string }>> {
  const parsed = feedbackSchema.safeParse(raw);
  if (!parsed.success) {
    return { ok: false, code: 'VALIDATION_ERROR', message: 'Verifique sensação (1–6) e esforço (1–10).' };
  }
  try {
    const data = await submitWorkoutFeedback(parsed.data);
    revalidatePath('/feedbacks');
    return { ok: true, data };
  } catch (error) {
    return mapError(error);
  }
}

export async function replyToFeedbackAction(raw: unknown): Promise<FeedbackActionResult> {
  const parsed = replySchema.safeParse(raw);
  if (!parsed.success) {
    return { ok: false, code: 'VALIDATION_ERROR', message: 'Escreva uma resposta antes de enviar.' };
  }
  try {
    await replyToFeedback(parsed.data);
    revalidatePath('/feedbacks');
    return { ok: true };
  } catch (error) {
    return mapError(error);
  }
}

export async function markFeedbackAsReadAction(raw: unknown): Promise<FeedbackActionResult> {
  const parsed = z.object({ feedbackId: z.string().uuid() }).safeParse(raw);
  if (!parsed.success) {
    return { ok: false, code: 'VALIDATION_ERROR', message: 'Feedback inválido.' };
  }
  try {
    await markFeedbackAsRead(parsed.data.feedbackId);
    revalidatePath('/feedbacks');
    return { ok: true };
  } catch (error) {
    return mapError(error);
  }
}
