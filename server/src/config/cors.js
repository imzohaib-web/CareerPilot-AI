import cors from 'cors';
import { env } from './env.js';

/**
 * Create CORS middleware matching CareerPilot AI's exact-origin policy.
 *
 * @param {string[]} [allowedOrigins]
 */
export function createCorsMiddleware(allowedOrigins = env.corsOrigins) {
  const originSet = new Set(allowedOrigins);

  return cors({
    origin(requestOrigin, callback) {
      // Allow non-browser requests (curl, server-to-server, health checks)
      if (!requestOrigin) {
        return callback(null, true);
      }
      const normalized = requestOrigin.trim().replace(/\/+$/, '').toLowerCase();
      if (originSet.has(normalized)) {
        return callback(null, true);
      }
      return callback(null, false);
    },
    credentials: false,
    methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
    allowedHeaders: ['Authorization', 'Content-Type'],
    maxAge: 600,
  });
}
