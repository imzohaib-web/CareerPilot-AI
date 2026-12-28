import { Router } from 'express';
import { getMe } from '../controllers/users.controller.js';
import { requireAuth, requireSelf } from '../middleware/auth.js';

export function createUsersRouter(authMiddleware = requireAuth) {
  const router = Router();

  router.get('/me', authMiddleware, getMe);
  router.get('/:userId', authMiddleware, requireSelf('userId'), getMe);

  return router;
}

export const usersRouter = createUsersRouter();
