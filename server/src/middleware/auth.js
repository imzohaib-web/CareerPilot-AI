import { clerkMiddleware, getAuth } from '@clerk/express';
import { env } from '../config/env.js';
import { userService as defaultUserService } from '../services/user.service.js';
import { ForbiddenError, UnauthorizedError } from '../utils/errors.js';

/**
 * Attach Clerk session parsing middleware when Clerk keys are configured.
 */
export function createClerkAuthMiddleware(config = env) {
  if (!config.clerkSecretKey || !config.clerkPublishableKey) {
    return (_req, _res, next) => next();
  }
  return clerkMiddleware({
    publishableKey: config.clerkPublishableKey,
    secretKey: config.clerkSecretKey,
  });
}

/**
 * Reusable authentication middleware.
 * Verifies the Clerk session via `getAuth(req)` (never client-supplied IDs),
 * synchronizes the user with MongoDB, and attaches `req.authUser`.
 *
 * @param {object} [deps]
 * @param {(req: import('express').Request) => { isAuthenticated?: boolean, userId?: string | null }} [deps.getAuthFn]
 * @param {typeof defaultUserService} [deps.userService]
 */
export function createRequireAuth(deps = {}) {
  const getAuthFn = deps.getAuthFn ?? getAuth;
  const userService = deps.userService ?? defaultUserService;

  return async function requireAuth(req, _res, next) {
    try {
      const auth = getAuthFn(req);
      if (!auth?.isAuthenticated || !auth?.userId) {
        return next(new UnauthorizedError('Not authenticated'));
      }

      const user = await userService.syncClerkUser(auth.userId);
      req.clerkUserId = auth.userId;
      req.authUser = user;
      return next();
    } catch (err) {
      return next(err);
    }
  };
}

/**
 * Authorization middleware ensuring the authenticated user can only access
 * their own resource (by internal `id`, `clerkUserId`, or `'me'`).
 *
 * @param {string} [paramName='userId']
 */
export function requireSelf(paramName = 'userId') {
  return function authorizeSelf(req, _res, next) {
    if (!req.authUser) {
      return next(new UnauthorizedError('Not authenticated'));
    }

    const targetId = req.params?.[paramName];
    if (!targetId) {
      return next(new ForbiddenError('Access denied'));
    }

    const isOwner =
      targetId === 'me' ||
      targetId === req.authUser.id ||
      targetId === req.authUser.clerkUserId;

    if (!isOwner) {
      return next(
        new ForbiddenError('You do not have permission to access this resource')
      );
    }

    return next();
  };
}

export const requireAuth = createRequireAuth();
