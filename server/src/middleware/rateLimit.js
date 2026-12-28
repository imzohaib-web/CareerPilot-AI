import { env } from '../config/env.js';
import { RateLimitError } from '../utils/errors.js';

/**
 * Lightweight sliding-window rate limiter middleware for the Express API gateway.
 * Keys by verified user ID when authenticated, or client IP otherwise.
 *
 * @param {object} [options]
 * @param {number} [options.windowMs=60000]
 * @param {number} [options.maxRequests=120]
 * @param {boolean} [options.enabled]
 */
export function createRateLimiter(options = {}) {
  const windowMs = options.windowMs ?? 60_000;
  const maxRequests = options.maxRequests ?? 120;
  const enabled = options.enabled ?? !env.isTest;
  const buckets = new Map();

  return function rateLimitMiddleware(req, res, next) {
    if (!enabled || req.path === '/api/health/ping') {
      return next();
    }

    const key = req.authUser?.id ? `user:${req.authUser.id}` : `ip:${req.ip || '127.0.0.1'}`;
    const now = Date.now();
    const cutoff = now - windowMs;

    const timestamps = (buckets.get(key) ?? []).filter((t) => t > cutoff);
    if (timestamps.length >= maxRequests) {
      const retryAfter = Math.max(1, Math.ceil((timestamps[0] + windowMs - now) / 1000));
      res.setHeader('X-RateLimit-Limit', String(maxRequests));
      res.setHeader('X-RateLimit-Remaining', '0');
      return next(
        new RateLimitError('Too many requests. Please slow down.', retryAfter)
      );
    }

    timestamps.push(now);
    buckets.set(key, timestamps);
    res.setHeader('X-RateLimit-Limit', String(maxRequests));
    res.setHeader('X-RateLimit-Remaining', String(Math.max(0, maxRequests - timestamps.length)));
    return next();
  };
}
