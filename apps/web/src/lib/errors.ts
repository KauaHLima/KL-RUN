export type AppErrorCode =
  | 'VALIDATION_ERROR'
  | 'FORBIDDEN'
  | 'NOT_FOUND'
  | 'CONFLICT'
  | 'INTERNAL_ERROR';

export class AppError extends Error {
  public readonly code: AppErrorCode;
  public readonly statusCode: number;
  public readonly details?: Record<string, string[]>;

  constructor(
    code: AppErrorCode,
    statusCode: number,
    message: string,
    details?: Record<string, string[]>,
  ) {
    super(message);
    this.name = new.target.name;
    this.code = code;
    this.statusCode = statusCode;
    this.details = details;
  }
}

export class ValidationError extends AppError {
  constructor(
    message = 'Os dados informados são inválidos.',
    details?: Record<string, string[]>,
  ) {
    super('VALIDATION_ERROR', 400, message, details);
  }
}

export class ForbiddenError extends AppError {
  constructor(message = 'Você não tem permissão para realizar esta ação.') {
    super('FORBIDDEN', 403, message);
  }
}

export class NotFoundError extends AppError {
  constructor(message = 'O recurso solicitado não foi encontrado.') {
    super('NOT_FOUND', 404, message);
  }
}

export class ConflictError extends AppError {
  constructor(message = 'Esta operação entra em conflito com um registro existente.') {
    super('CONFLICT', 409, message);
  }
}

export function isAppError(error: unknown): error is AppError {
  return error instanceof AppError;
}
