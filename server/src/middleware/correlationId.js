import crypto from 'node:crypto';
import { logger } from '../utils/logger.js';

/**
 * Attach a request correlation ID (X-Request-Id) and emit structured completion logs.
 *
 * @type {import('express').RequestHandler}
 */
export function correlationIdMiddleware(req, res, next) {
  const incoming = req.headers['x-request-id'];
  const correlationId =
    typeof incoming === 'string' && incoming.trim()
      ? incoming.trim().slice(0, 128)
      : crypto.randomUUID();

  req.correlationId = correlationId;
  res.setHeader('X-Request-Id', correlationId);

  const startedAt = process.hrtime.bigint();
  res.on('finish', () => {
    const durationMs = Number(process.hrtime.bigint() - startedAt) / 1_000_000;
    logger.info('http_request', {
      correlationId,
      method: req.method,
      path: req.originalUrl,
      status: res.statusCode,
      durationMs: Math.round(durationMs * 100) / 100,
    });
  });

  next();
}
