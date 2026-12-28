import morgan from 'morgan';
import { env } from '../config/env.js';

/**
 * Request logging middleware.
 * Disabled during automated tests to keep test output clean.
 */
export function createRequestLogger() {
  if (env.isTest) {
    return (_req, _res, next) => next();
  }
  const format = env.isProduction ? 'combined' : 'dev';
  return morgan(format);
}
