import crypto from 'node:crypto';

export type LogLevel = 'info' | 'warn' | 'error';

const SENSITIVE_KEY_PATTERN =
  /(email|phone|telefone|celular|\bcpf\b|\brg\b|document|documento|anamnes|health|saude|\blat\b|\blng\b|latitude|longitude|coord|\broute\b|\brota\b|\bgpx\b|\bfit\b|token|password|senha|secret|authorization|cookie|apikey|api_key)/i;

const MASKED = '[REDACTED]';

function sanitizeValue(value: unknown, depth = 0): unknown {
  if (depth > 5) return '[TRUNCATED]';
  if (value === null || value === undefined) return value;
  if (Array.isArray(value)) {
    return value.map((item) => sanitizeValue(item, depth + 1));
  }
  if (typeof value === 'object') {
    const clean: Record<string, unknown> = {};
    for (const [key, entry] of Object.entries(value as Record<string, unknown>)) {
      clean[key] = SENSITIVE_KEY_PATTERN.test(key)
        ? MASKED
        : sanitizeValue(entry, depth + 1);
    }
    return clean;
  }
  return value;
}

export interface LogEntry {
  timestamp: string;
  level: LogLevel;
  requestId: string;
  message: string;
  context?: Record<string, unknown>;
}

export interface Logger {
  requestId: string;
  info(message: string, context?: Record<string, unknown>): void;
  warn(message: string, context?: Record<string, unknown>): void;
  error(message: string, context?: Record<string, unknown>): void;
}

export function formatLogEntry(
  level: LogLevel,
  requestId: string,
  message: string,
  context?: Record<string, unknown>,
): string {
  const entry: LogEntry = {
    timestamp: new Date().toISOString(),
    level,
    requestId,
    message,
    ...(context ? { context: sanitizeValue(context) as Record<string, unknown> } : {}),
  };
  return JSON.stringify(entry);
}

export function createLogger(
  requestId: string = crypto.randomUUID(),
  sink: (line: string) => void = (line) => process.stdout.write(`${line}\n`),
): Logger {
  return {
    requestId,
    info(message, context) {
      sink(formatLogEntry('info', requestId, message, context));
    },
    warn(message, context) {
      sink(formatLogEntry('warn', requestId, message, context));
    },
    error(message, context) {
      sink(formatLogEntry('error', requestId, message, context));
    },
  };
}
