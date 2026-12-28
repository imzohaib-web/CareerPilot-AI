import { clerkClient as defaultClerkClient } from '@clerk/express';
import { ObjectId } from 'mongodb';
import { dbManager as defaultDbManager } from '../config/database.js';
import { COLLECTIONS } from '../models/collections.js';
import { serializeUser } from '../models/user.model.js';

/**
 * Extract primary email and display name from a Clerk User object.
 *
 * @param {any} clerkUser
 */
function extractClerkProfile(clerkUser) {
  const emails = Array.isArray(clerkUser?.emailAddresses)
    ? clerkUser.emailAddresses
    : [];
  const primary =
    emails.find((e) => e.id === clerkUser?.primaryEmailAddressId) ?? emails[0];
  const email = (primary?.emailAddress ?? '').trim().toLowerCase();

  const fullName = [clerkUser?.firstName, clerkUser?.lastName]
    .filter(Boolean)
    .join(' ')
    .trim();
  const name = fullName || clerkUser?.username || (email ? email.split('@')[0] : 'CareerPilot User');

  return {
    email,
    name,
    imageUrl: clerkUser?.imageUrl ?? null,
  };
}

/**
 * Create user service with injectable dbManager and clerkClient for testability.
 *
 * @param {object} [deps]
 * @param {typeof defaultDbManager} [deps.dbManager]
 * @param {typeof defaultClerkClient} [deps.clerkClient]
 */
export function createUserService(deps = {}) {
  const dbManager = deps.dbManager ?? defaultDbManager;
  const clerkClient = deps.clerkClient ?? defaultClerkClient;

  // In-memory fallback store when MongoDB is disconnected (dev/offline mode)
  const offlineUsers = new Map();

  async function fetchClerkDetails(clerkUserId) {
    try {
      const clerkUser = await clerkClient.users.getUser(clerkUserId);
      return extractClerkProfile(clerkUser);
    } catch {
      return {
        email: '',
        name: 'CareerPilot User',
        imageUrl: null,
      };
    }
  }

  /**
   * Synchronize an authenticated Clerk user with MongoDB using `clerkUserId`.
   * Preserves existing legacy user records matched by email without overwriting profile data.
   *
   * @param {string} clerkUserId
   */
  async function syncClerkUser(clerkUserId) {
    if (!clerkUserId) {
      throw new Error('clerkUserId is required');
    }

    if (!dbManager.isConnected()) {
      await dbManager.connectDb();
    }

    if (!dbManager.isConnected()) {
      if (offlineUsers.has(clerkUserId)) {
        return serializeUser(offlineUsers.get(clerkUserId));
      }
      const profile = await fetchClerkDetails(clerkUserId);
      const now = new Date();
      const doc = {
        _id: new ObjectId(),
        clerkUserId,
        name: profile.name,
        email: profile.email,
        imageUrl: profile.imageUrl,
        created_at: now,
        updated_at: now,
      };
      offlineUsers.set(clerkUserId, doc);
      return serializeUser(doc);
    }

    const users = dbManager.getDb().collection(COLLECTIONS.USERS);

    // 1. Fast path: existing user linked to this clerkUserId
    const existingByClerk = await users.findOne({ clerkUserId });
    if (existingByClerk) {
      return serializeUser(existingByClerk);
    }

    // 2. Fetch identity metadata from Clerk (never store passwords or secrets)
    const profile = await fetchClerkDetails(clerkUserId);
    const now = new Date();

    // 3. Link legacy user record if one already exists with the same verified email
    if (profile.email) {
      const linked = await users.findOneAndUpdate(
        {
          email: profile.email,
          $or: [{ clerkUserId: { $exists: false } }, { clerkUserId: null }],
        },
        {
          $set: {
            clerkUserId,
            imageUrl: profile.imageUrl,
            updated_at: now,
          },
        },
        { returnDocument: 'after' }
      );
      if (linked) {
        return serializeUser(linked);
      }
    }

    // 4. Create new application user record keyed by clerkUserId
    const newDoc = {
      _id: new ObjectId(),
      clerkUserId,
      name: profile.name,
      email: profile.email,
      imageUrl: profile.imageUrl,
      created_at: now,
      updated_at: now,
    };

    try {
      await users.insertOne(newDoc);
      return serializeUser(newDoc);
    } catch (err) {
      // Handle concurrent first-request race on unique clerkUserId index
      if (err?.code === 11000) {
        const winner = await users.findOne({ clerkUserId });
        if (winner) {
          return serializeUser(winner);
        }
      }
      throw err;
    }
  }

  async function getUserByClerkId(clerkUserId) {
    if (!dbManager.isConnected()) {
      const doc = offlineUsers.get(clerkUserId);
      return doc ? serializeUser(doc) : null;
    }
    const users = dbManager.getDb().collection(COLLECTIONS.USERS);
    const doc = await users.findOne({ clerkUserId });
    return doc ? serializeUser(doc) : null;
  }

  return {
    syncClerkUser,
    getUserByClerkId,
  };
}

export const userService = createUserService();

