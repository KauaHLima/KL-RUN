'use server';

import { z } from 'zod';
import { isAppError } from '@/lib/errors';
import { createInvitation, createOrganization } from './service';

const createOrgSchema = z.object({
  name: z.string().trim().min(2).max(120),
  slug: z
    .string()
    .trim()
    .toLowerCase()
    .regex(/^[a-z0-9-]+$/),
});

const inviteSchema = z.object({
  orgId: z.string().uuid(),
  email: z.string().email(),
  role: z.enum(['coach', 'athlete']),
});

export type OrgActionResult<T = undefined> =
  | { ok: true; data?: T }
  | { ok: false; code: string; message: string };

function mapError(error: unknown): OrgActionResult {
  if (isAppError(error)) {
    return { ok: false, code: error.code, message: error.message };
  }
  return {
    ok: false,
    code: 'INTERNAL_ERROR',
    message: 'Não foi possível concluir a operação.',
  };
}

export async function createOrganizationAction(
  raw: unknown,
): Promise<OrgActionResult<{ orgId: string }>> {
  const parsed = createOrgSchema.safeParse(raw);
  if (!parsed.success) {
    return {
      ok: false,
      code: 'VALIDATION_ERROR',
      message: 'Informe um nome e um identificador (apenas letras minúsculas, números e hífen).',
    };
  }
  try {
    const data = await createOrganization(parsed.data);
    return { ok: true, data };
  } catch (error) {
    return mapError(error);
  }
}

export async function createInvitationAction(
  raw: unknown,
): Promise<OrgActionResult<{ inviteUrl: string; expiresAt: string }>> {
  const parsed = inviteSchema.safeParse(raw);
  if (!parsed.success) {
    return {
      ok: false,
      code: 'VALIDATION_ERROR',
      message: 'Informe um e-mail válido e uma assessoria ativa.',
    };
  }
  try {
    const data = await createInvitation(parsed.data);
    return { ok: true, data };
  } catch (error) {
    return mapError(error);
  }
}
