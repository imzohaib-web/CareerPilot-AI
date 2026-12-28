import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import express from 'express';
import { ObjectId } from 'mongodb';
import request from 'supertest';
import { errorHandler } from '../src/middleware/errorHandler.js';
import { createRequireAuth } from '../src/middleware/auth.js';
import { createUsersRouter } from '../src/routes/users.routes.js';
import { createUserService } from '../src/services/user.service.js';

function createMockDbManager(initialUsers = []) {
  const docs = initialUsers.map((u) => ({ ...u }));
  let connected = true;

  const usersCollection = {
    async findOne(query) {
      if (query.clerkUserId) {
        return docs.find((d) => d.clerkUserId === query.clerkUserId) ?? null;
      }
      return null;
    },
    async findOneAndUpdate(filter, update) {
      const idx = docs.findIndex((d) => {
        const emailMatch = d.email === filter.email;
        const unlinked = d.clerkUserId === undefined || d.clerkUserId === null;
        return emailMatch && unlinked;
      });
      if (idx === -1) return null;
      docs[idx] = { ...docs[idx], ...update.$set };
      return docs[idx];
    },
    async insertOne(doc) {
      if (docs.some((d) => d.clerkUserId && d.clerkUserId === doc.clerkUserId)) {
        const err = new Error('Duplicate key');
        err.code = 11000;
        throw err;
      }
      docs.push({ ...doc });
      return { insertedId: doc._id };
    },
  };

  return {
    docs,
    isConnected: () => connected,
    connectDb: async () => connected,
    getDb: () => ({
      collection(name) {
        assert.equal(name, 'users');
        return usersCollection;
      },
    }),
  };
}

function buildTestApp({ authHeaderMap, dbManager, clerkUsers }) {
  const userService = createUserService({
    dbManager,
    clerkClient: {
      users: {
        async getUser(id) {
          if (!clerkUsers[id]) throw new Error('Not found');
          return clerkUsers[id];
        },
      },
    },
  });

  const requireAuth = createRequireAuth({
    getAuthFn(req) {
      const header = req.headers.authorization;
      if (!header || !header.startsWith('Bearer ')) {
        return { isAuthenticated: false, userId: null };
      }
      const token = header.slice(7);
      const clerkUserId = authHeaderMap[token];
      if (!clerkUserId) {
        return { isAuthenticated: false, userId: null };
      }
      return { isAuthenticated: true, userId: clerkUserId };
    },
    userService,
  });

  const app = express();
  app.use(express.json());
  app.use('/api/users', createUsersRouter(requireAuth));
  app.use(errorHandler);
  return app;
}

describe('Clerk authentication, MongoDB user sync, and user isolation', () => {
  const clerkUsers = {
    user_clerk_alice: {
      id: 'user_clerk_alice',
      firstName: 'Alice',
      lastName: 'Dev',
      primaryEmailAddressId: 'em_1',
      emailAddresses: [{ id: 'em_1', emailAddress: 'alice@example.com' }],
      imageUrl: 'https://img.example.com/alice.png',
    },
    user_clerk_bob: {
      id: 'user_clerk_bob',
      firstName: 'Bob',
      lastName: 'Ops',
      primaryEmailAddressId: 'em_2',
      emailAddresses: [{ id: 'em_2', emailAddress: 'bob@example.com' }],
      imageUrl: null,
    },
  };

  it('rejects unauthenticated or invalid-token requests with 401', async () => {
    const dbManager = createMockDbManager();
    const app = buildTestApp({
      authHeaderMap: { 'token-alice': 'user_clerk_alice' },
      dbManager,
      clerkUsers,
    });

    const noToken = await request(app).get('/api/users/me');
    assert.equal(noToken.status, 401);
    assert.equal(noToken.body.detail, 'Not authenticated');

    const badToken = await request(app)
      .get('/api/users/me')
      .set('Authorization', 'Bearer expired-or-forged-token');
    assert.equal(badToken.status, 401);
  });

  it('syncs new Clerk user to MongoDB without storing passwords and returns /api/users/me', async () => {
    const dbManager = createMockDbManager();
    const app = buildTestApp({
      authHeaderMap: { 'token-alice': 'user_clerk_alice' },
      dbManager,
      clerkUsers,
    });

    // Even if client tries to spoof userId in query/headers, verified token wins
    const res = await request(app)
      .get('/api/users/me?userId=user_clerk_bob')
      .set('Authorization', 'Bearer token-alice')
      .set('X-User-Id', 'user_clerk_bob');

    assert.equal(res.status, 200);
    assert.equal(res.body.clerkUserId, 'user_clerk_alice');
    assert.equal(res.body.email, 'alice@example.com');
    assert.equal(res.body.name, 'Alice Dev');
    assert.equal(dbManager.docs.length, 1);
    assert.equal('password_hash' in dbManager.docs[0], false);
    assert.equal('password' in dbManager.docs[0], false);
  });

  it('preserves legacy MongoDB user _id and profile when linking by verified email', async () => {
    const legacyId = new ObjectId();
    const dbManager = createMockDbManager([
      {
        _id: legacyId,
        name: 'Alice Legacy',
        email: 'alice@example.com',
        created_at: new Date('2025-01-01T00:00:00Z'),
      },
    ]);
    const app = buildTestApp({
      authHeaderMap: { 'token-alice': 'user_clerk_alice' },
      dbManager,
      clerkUsers,
    });

    const res = await request(app)
      .get('/api/users/me')
      .set('Authorization', 'Bearer token-alice');

    assert.equal(res.status, 200);
    assert.equal(res.body.id, String(legacyId));
    assert.equal(res.body.clerkUserId, 'user_clerk_alice');
    assert.equal(res.body.name, 'Alice Legacy');
    assert.equal(dbManager.docs.length, 1);
  });

  it('enforces user isolation with 403 Forbidden when accessing another user resource', async () => {
    const dbManager = createMockDbManager();
    const app = buildTestApp({
      authHeaderMap: {
        'token-alice': 'user_clerk_alice',
        'token-bob': 'user_clerk_bob',
      },
      dbManager,
      clerkUsers,
    });

    const aliceMe = await request(app)
      .get('/api/users/me')
      .set('Authorization', 'Bearer token-alice');
    assert.equal(aliceMe.status, 200);

    // Alice accessing her own record by internal id and clerkUserId succeeds
    const ownById = await request(app)
      .get(`/api/users/${aliceMe.body.id}`)
      .set('Authorization', 'Bearer token-alice');
    assert.equal(ownById.status, 200);

    // Bob attempting to access Alice's user endpoint is forbidden (403)
    const bobAccessAlice = await request(app)
      .get(`/api/users/${aliceMe.body.id}`)
      .set('Authorization', 'Bearer token-bob');
    assert.equal(bobAccessAlice.status, 403);
    assert.match(bobAccessAlice.body.detail, /permission/i);
  });
});
