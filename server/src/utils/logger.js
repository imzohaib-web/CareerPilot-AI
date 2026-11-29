import { env } from '../config/env.js';

const SENSITIVE_KEYS = new Set([
  'authorization',
  'x-internal-service-key',
  'api_key',
  'apikey',
  'secret',
  'token',
  'password',
  'password_hash',
  'resume_data',
  'extracted_text',
  'content',
  'answers',
]);

/**
 * Recursively redact sensitive fields before logging.
 *
 * @param {unknown} value
 * @returns {unknown}
 */
export function redactSensitive(value) {
  if (value === null || value === undefined) return value;
  if (Array.isArray(value)) return value.map(redactSensitive);
  if (typeof value !== 'object') return value;

  const out = {};
  for (const [key, val] of Object.entries(value)) {
    if (SENSITIVE_KEYS.has(key.toLowerCase())) {
      out[key] = '[REDACTED]';
    } else if (typeof val === 'object' && val !== null) {
      out[key] = redactSensitive(val);
    } else {
      out[key] = val;
    }
  }
  return out;
}

function writeLog(level, message, meta = {}) {
  if (env.isTest && level !== 'error') {
    return;
  }
  const entry = {
    timestamp: new Date().toISOString(),
    level,
    message,
    ...redactSensitive(meta),
  };
  const line = JSON.stringify(entry);
  if (level === 'error') {
    console.error(line);
  } else if (level === 'warn') {
    console.warn(line);
  } else {
    console.log(line);
  }
}

export const logger = {
  info: (message, meta) => writeLog('info', message, meta),
  warn: (message, meta) => writeLog('warn', message, meta),
  error: (message, meta) => writeLog('error', message, meta),
};
