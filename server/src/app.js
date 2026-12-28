import express from 'express';
import helmet from 'helmet';
import { createCorsMiddleware } from './config/cors.js';
import { createClerkAuthMiddleware } from './middleware/auth.js';
import { correlationIdMiddleware } from './middleware/correlationId.js';
import { errorHandler } from './middleware/errorHandler.js';
import { notFoundHandler } from './middleware/notFound.js';
import { createRateLimiter } from './middleware/rateLimit.js';
import { createRequestLogger } from './middleware/requestLogger.js';
import { apiRouter } from './routes/index.js';

/**
 * Create and configure the Express application without binding to a network port.
 */
export function createApp() {
  const app = express();

  app.disable('x-powered-by');
  app.set('trust proxy', 1);

  // Security & transport middleware
  app.use(helmet());
  app.use(correlationIdMiddleware);
  app.use(createCorsMiddleware());
  app.use(createRequestLogger());
  app.use(express.json({ limit: '1mb' }));
  app.use(express.urlencoded({ extended: false, limit: '1mb' }));
  app.use(createClerkAuthMiddleware());
  app.use(createRateLimiter());

  // API routes
  app.use('/api', apiRouter);

  // 404 & centralized error handling
  app.use(notFoundHandler);
  app.use(errorHandler);

  return app;
}
