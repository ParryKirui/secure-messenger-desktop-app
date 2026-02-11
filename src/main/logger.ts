type LogLevel = 'info' | 'warn' | 'error' | 'debug'

const SENSITIVE_KEYS = new Set(['body', 'messageBody', 'plaintext', 'ciphertext'])

function redact(value: unknown): unknown {
  if (value && typeof value === 'object') {
    if (Array.isArray(value)) return value.map(redact)
    const out: Record<string, unknown> = {}
    for (const [k, v] of Object.entries(value as Record<string, unknown>)) {
      out[k] = SENSITIVE_KEYS.has(k) ? '[REDACTED]' : redact(v)
    }
    return out
  }
  return value
}

export function log(level: LogLevel, msg: string, meta?: Record<string, unknown>) {
  // Never log message bodies; redact if accidentally passed.
  const safeMeta = meta ? redact(meta) : undefined
  const line = safeMeta ? `${msg} ${JSON.stringify(safeMeta)}` : msg
  // eslint-disable-next-line no-console
  console[level === 'debug' ? 'log' : level](line)
}

export const logger = {
  info: (m: string, meta?: Record<string, unknown>) => log('info', m, meta),
  warn: (m: string, meta?: Record<string, unknown>) => log('warn', m, meta),
  error: (m: string, meta?: Record<string, unknown>) => log('error', m, meta),
  debug: (m: string, meta?: Record<string, unknown>) => log('debug', m, meta)
}
