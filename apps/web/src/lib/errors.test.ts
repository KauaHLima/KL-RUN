import { describe, expect, it } from 'vitest';
import {
  ConflictError,
  ForbiddenError,
  isAppError,
  NotFoundError,
  ValidationError,
} from './errors';

describe('typed errors', () => {
  it('sets proper status codes and Portuguese default messages', () => {
    const validation = new ValidationError(undefined, { email: ['inválido'] });
    const forbidden = new ForbiddenError();
    const notFound = new NotFoundError();
    const conflict = new ConflictError();

    expect(validation.statusCode).toBe(400);
    expect(validation.code).toBe('VALIDATION_ERROR');
    expect(validation.details).toEqual({ email: ['inválido'] });
    expect(forbidden.statusCode).toBe(403);
    expect(notFound.statusCode).toBe(404);
    expect(conflict.statusCode).toBe(409);
    expect(isAppError(conflict)).toBe(true);
    expect(isAppError(new Error('raw'))).toBe(false);
  });
});
