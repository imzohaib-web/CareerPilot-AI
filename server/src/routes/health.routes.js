import { Router } from 'express';
import { getHealth, ping } from '../controllers/health.controller.js';

export const healthRouter = Router();

healthRouter.get('/ping', ping);
healthRouter.get('/', getHealth);
