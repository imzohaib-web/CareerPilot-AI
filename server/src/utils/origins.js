/**
 * Normalize a comma-separated CORS origin list.
 * Rejects wildcards (*) because authenticated APIs require exact-origin matching.
 *
 * @param {string} raw
 * @returns {string[]}
 */
export function parseOrigins(raw = '') {
  const cleaned = raw.trim().replace(/^\[|\]$/g, '');
  const origins = [];

  for (const part of cleaned.split(',')) {
    const origin = part
      .trim()
      .replace(/^["']|["']$/g, '')
      .replace(/\/+$/, '')
      .trim()
      .toLowerCase();

    if (!origin || origin === '*') {
      continue;
    }
    if (!origins.includes(origin)) {
      origins.push(origin);
    }
  }

  return origins;
}
