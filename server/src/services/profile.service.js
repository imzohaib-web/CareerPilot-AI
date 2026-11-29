import { ObjectId } from 'mongodb';
import { dbManager as defaultDbManager } from '../config/database.js';
import { COLLECTIONS } from '../models/collections.js';
import { ConflictError } from '../utils/errors.js';

function serializeProfile(doc) {
  return {
    id: String(doc._id),
    user_id: String(doc.user_id),
    education: doc.education ?? '',
    university: doc.university ?? '',
    experience_level: doc.experience_level ?? 'student',
    target_role: doc.target_role ?? '',
    career_goal: doc.career_goal ?? '',
    skills: Array.isArray(doc.skills) ? doc.skills : [],
    created_at:
      doc.created_at instanceof Date ? doc.created_at.toISOString() : doc.created_at,
    updated_at:
      doc.updated_at instanceof Date ? doc.updated_at.toISOString() : doc.updated_at,
  };
}

/**
 * Career profile service owning `career_profiles`.
 */
export function createProfileService(dbManager = defaultDbManager) {
  const offlineProfiles = new Map();

  async function getProfile(userId) {
    if (!dbManager.isConnected()) {
      const cached = offlineProfiles.get(userId);
      return cached ? serializeProfile(cached) : null;
    }

    const col = dbManager.getDb().collection(COLLECTIONS.CAREER_PROFILES);
    const doc = await col.findOne({ user_id: new ObjectId(userId) });
    return doc ? serializeProfile(doc) : null;
  }

  async function createProfile(userId, payload) {
    const existing = await getProfile(userId);
    if (existing) {
      throw new ConflictError('Career profile already exists; use PUT to update it');
    }
    return upsertProfile(userId, payload);
  }

  async function upsertProfile(userId, payload) {
    const now = new Date();
    const fields = {
      education: payload.education,
      university: payload.university,
      experience_level: payload.experience_level,
      target_role: payload.target_role,
      career_goal: payload.career_goal,
      skills: payload.skills,
      updated_at: now,
    };

    if (!dbManager.isConnected()) {
      const existing = offlineProfiles.get(userId);
      const doc = existing
        ? { ...existing, ...fields }
        : {
            _id: new ObjectId(),
            user_id: new ObjectId(userId),
            ...fields,
            created_at: now,
          };
      offlineProfiles.set(userId, doc);
      return serializeProfile(doc);
    }

    const col = dbManager.getDb().collection(COLLECTIONS.CAREER_PROFILES);
    const oid = new ObjectId(userId);
    const doc = await col.findOneAndUpdate(
      { user_id: oid },
      {
        $set: fields,
        $setOnInsert: { _id: new ObjectId(), user_id: oid, created_at: now },
      },
      { upsert: true, returnDocument: 'after' }
    );
    return serializeProfile(doc);
  }

  return {
    getProfile,
    createProfile,
    upsertProfile,
  };
}

export const profileService = createProfileService();
