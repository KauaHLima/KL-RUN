const SENSITIVE_KEY_RE =
  /(email|phone|telefone|\bcpf\b|\brg\b|document|anamnes|health|saude|\blat\b|\blng\b|latitude|longitude|coord|\broute\b|token|password|senha|secret|authorization|cookie)/i;

function scrubUnknown(value: unknown, depth = 0): unknown {
  if (depth > 5 || value === null || value === undefined) return value;
  if (Array.isArray(value)) return value.map((item) => scrubUnknown(item, depth + 1));
  if (typeof value === 'object') {
    const out: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(value as Record<string, unknown>)) {
      out[k] = SENSITIVE_KEY_RE.test(k) ? '[REDACTED]' : scrubUnknown(v, depth + 1);
    }
    return out;
  }
  return value;
}

export function scrubSentryEvent<T extends Record<string, unknown>>(event: T): T {
  const clone: Record<string, unknown> = { ...event };
  if ('user' in clone && clone.user && typeof clone.user === 'object') {
    const u = clone.user as Record<string, unknown>;
    clone.user = u.id ? { id: u.id } : undefined;
  }
  if ('request' in clone && clone.request && typeof clone.request === 'object') {
    const req = { ...(clone.request as Record<string, unknown>) };
    delete req.cookies;
    if (req.headers) req.headers = scrubUnknown(req.headers);
    if (req.data) req.data = scrubUnknown(req.data);
    clone.request = req;
  }
  if ('extra' in clone && clone.extra) {
    clone.extra = scrubUnknown(clone.extra);
  }
  if ('contexts' in clone && clone.contexts) {
    clone.contexts = scrubUnknown(clone.contexts);
  }
  return clone as T;
}
