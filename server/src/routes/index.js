import { Router } from 'express';
import { aiIntegrationRouter } from './ai.routes.js';
import { appRouter } from './app.routes.js';
import { healthRouter } from './health.routes.js';
import { usersRouter } from './users.routes.js';

export const apiRouter = Router();

apiRouter.use('/health', healthRouter);
apiRouter.use('/users', usersRouter);
apiRouter.use('/', appRouter);
apiRouter.use('/', aiIntegrationRouter);
