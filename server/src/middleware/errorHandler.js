import { env } from '../config/env.js';
import { AppError, RateLimitError } from '../utils/errors.js';
import { logger } from '../utils/logger.js';

/**
 * Centralized Express error-handling middleware.
 * Never leaks internal stack traces, AI URLs, secrets, or DB details to clients.
 *
 * @type {import('express').ErrorRequestHandler}
 */
export function errorHandler(err, req, res, _next) {
  const isOperational = err instanceof AppError;
  const statusCode = isOperational
    ? err.statusCode
    : typeof err?.status === 'number'
      ? err.status
      : 500;

  if (err?.type === 'entity.parse.failed') {
    return res.status(400).json({
      detail: 'Malformed JSON request body',
    });
  }

  // Handle multer file size / upload errors cleanly
  if (err?.name === 'MulterError') {
    const code = err.code === 'LIMIT_FILE_SIZE' ? 413 : 400;
    return res.status(code).json({
      detail: err.code === 'LIMIT_FILE_SIZE'
        ? 'Uploaded PDF exceeds maximum allowed size.'
        : err.message || 'Invalid file upload',
    });
  }

  if (err instanceof RateLimitError) {
    res.setHeader('Retry-After', String(err.retryAfter ?? 60));
    return res.status(429).json({
      detail: err.message,
      ...(err.resetAt ? { reset_at: err.resetAt } : {}),
    });
  }

  if (!isOperational && statusCode >= 500) {
    logger.error('unhandled_error', {
      correlationId: req?.correlationId,
      errorName: err?.name || 'Error',
      message: err?.message || 'Unexpected error',
    });
  }

  const payload = {
    detail:
      statusCode >= 500 && !isOperational
        ? 'Internal server error'
        : err?.message || 'Request failed',
  };

  if (isOperational && err.details !== undefined) {
    payload.errors = err.details;
  }

  if (!env.isProduction && !isOperational && err?.name) {
    payload.error_type = err.name;
  }

  return res.status(statusCode).json(payload);
}
