'use server';

import { z } from 'zod';
import { isAppError } from '@/lib/errors';
import {
  registerByInvitation,
  requestPasswordReset,
  sendMagicLink,
  signInWithPassword,
} from './service';

const passwordLoginSchema = z.object({
  email: z.string().email(),
  password: z.string().min(8),
});

const emailOnlySchema = z.object({
  email: z.string().email(),
});

const registerInviteSchema = z.object({
  token: z.string().min(16),
  fullName: z.string().trim().min(2).max(120),
  email: z.string().email(),
  password: z.string().min(8).max(128),
  birthDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  termsAccepted: z.boolean(),
  healthDataAccepted: z.boolean(),
});

export type ActionResult<T = undefined> =
  | { ok: true; data?: T; message?: string }
  | { ok: false; code: string; message: string };

function mapError(error: unknown): ActionResult {
  if (isAppError(error)) {
    return { ok: false, code: error.code, message: error.message };
  }
  return {
    ok: false,
    code: 'INTERNAL_ERROR',
    message: 'Ocorreu um erro inesperado. Tente novamente.',
  };
}

export async function signInWithPasswordAction(raw: unknown): Promise<ActionResult> {
  const parsed = passwordLoginSchema.safeParse(raw);
  if (!parsed.success) {
    return { ok: false, code: 'VALIDATION_ERROR', message: 'Verifique e-mail e senha.' };
  }
  try {
    await signInWithPassword(parsed.data);
    return { ok: true };
  } catch (error) {
    return mapError(error);
  }
}

export async function sendMagicLinkAction(raw: unknown): Promise<ActionResult> {
  const parsed = emailOnlySchema.safeParse(raw);
  if (!parsed.success) {
    return { ok: false, code: 'VALIDATION_ERROR', message: 'Informe um e-mail válido.' };
  }
  try {
    await sendMagicLink(parsed.data);
    return { ok: true, message: 'Link mágico enviado. Confira sua caixa de entrada.' };
  } catch (error) {
    return mapError(error);
  }
}

export async function requestPasswordResetAction(raw: unknown): Promise<ActionResult> {
  const parsed = emailOnlySchema.safeParse(raw);
  if (!parsed.success) {
    return { ok: false, code: 'VALIDATION_ERROR', message: 'Informe um e-mail válido.' };
  }
  try {
    await requestPasswordReset(parsed.data);
    return { ok: true, message: 'Se o e-mail existir, enviamos instruções de recuperação.' };
  } catch (error) {
    return mapError(error);
  }
}

export async function registerByInvitationAction(
  raw: unknown,
): Promise<ActionResult<{ orgId: string }>> {
  const parsed = registerInviteSchema.safeParse(raw);
  if (!parsed.success) {
    return {
      ok: false,
      code: 'VALIDATION_ERROR',
      message: 'Preencha todos os campos obrigatórios corretamente.',
    };
  }
  try {
    const result = await registerByInvitation(parsed.data);
    return { ok: true, data: { orgId: result.orgId } };
  } catch (error) {
    return mapError(error);
  }
}
