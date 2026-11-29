import { ObjectId } from 'mongodb';
import { dbManager as defaultDbManager } from '../config/database.js';
import { COLLECTIONS } from '../models/collections.js';
import { NotFoundError } from '../utils/errors.js';

function isoDate(val) {
  if (!val) return null;
  return val instanceof Date ? val.toISOString() : String(val);
}

/**
 * Service for Express-owned read endpoints and roadmap task completion.
 */
export function createArtifactsService(dbManager = defaultDbManager) {
  async function getLatestResume(userId) {
    if (!dbManager.isConnected()) return null;
    const doc = await dbManager
      .getDb()
      .collection(COLLECTIONS.RESUMES)
      .findOne({ user_id: new ObjectId(userId) }, { sort: { analyzed_at: -1 } });
    if (!doc) return null;

    return {
      id: String(doc._id),
      user_id: String(doc.user_id),
      filename: doc.filename ?? '',
      extracted_text_length: doc.extracted_text_length ?? 0,
      analysis: doc.analysis,
      analyzed_at: isoDate(doc.analyzed_at),
      model: doc.model ?? '',
    };
  }

  async function getLatestSkillGap(userId) {
    if (!dbManager.isConnected()) return null;
    const doc = await dbManager
      .getDb()
      .collection(COLLECTIONS.SKILL_GAP_ANALYSES)
      .findOne({ user_id: new ObjectId(userId) }, { sort: { created_at: -1 } });
    if (!doc) return null;

    return {
      id: String(doc._id),
      user_id: String(doc.user_id),
      target_role: doc.target_role ?? '',
      target_job_description: doc.target_job_description ?? '',
      analysis: doc.analysis,
      sources: doc.sources ?? [],
      model: doc.model ?? '',
      created_at: isoDate(doc.created_at),
    };
  }

  function serializeRoadmap(doc) {
    return {
      id: String(doc._id),
      user_id: String(doc.user_id),
      target_role: doc.target_role ?? '',
      time_frame_weeks: doc.time_frame_weeks ?? 8,
      weekly_hours: doc.weekly_hours ?? 10,
      roadmap: doc.roadmap,
      completed_tasks: Array.isArray(doc.completed_tasks) ? doc.completed_tasks : [],
      verified_tasks: Array.isArray(doc.verified_tasks) ? doc.verified_tasks : [],
      sources: doc.sources ?? [],
      model: doc.model ?? '',
      created_at: isoDate(doc.created_at),
    };
  }

  async function getLatestRoadmap(userId) {
    if (!dbManager.isConnected()) return null;
    const doc = await dbManager
      .getDb()
      .collection(COLLECTIONS.ROADMAPS)
      .findOne({ user_id: new ObjectId(userId) }, { sort: { created_at: -1 } });
    return doc ? serializeRoadmap(doc) : null;
  }

  async function toggleRoadmapTask(userId, roadmapId, taskId, completed) {
    if (!ObjectId.isValid(roadmapId)) {
      throw new NotFoundError('Roadmap not found');
    }
    if (!dbManager.isConnected()) {
      throw new NotFoundError('Roadmap not found');
    }

    const col = dbManager.getDb().collection(COLLECTIONS.ROADMAPS);
    const filter = {
      _id: new ObjectId(roadmapId),
      user_id: new ObjectId(userId),
    };
    const existing = await col.findOne(filter);
    if (!existing) {
      throw new NotFoundError('Roadmap not found');
    }

    const phases = existing.roadmap?.phases ?? [];
    const taskExists = phases.some((p) =>
      (p.tasks ?? []).some((t) => t.id === taskId)
    );
    if (!taskExists) {
      throw new NotFoundError(`Task '${taskId}' not found in roadmap`);
    }

    const update = completed
      ? { $addToSet: { completed_tasks: taskId } }
      : { $pull: { completed_tasks: taskId } };

    const updated = await col.findOneAndUpdate(filter, update, {
      returnDocument: 'after',
    });
    return serializeRoadmap(updated);
  }

  function serializeInterview(doc) {
    return {
      id: String(doc._id),
      user_id: String(doc.user_id),
      target_role: doc.target_role ?? '',
      experience_level: doc.experience_level ?? 'student',
      questions: doc.questions ?? [],
      answers: doc.answers ?? [],
      feedback: doc.feedback ?? null,
      status: doc.status ?? 'in_progress',
      model: doc.model ?? '',
      created_at: isoDate(doc.created_at),
      completed_at: isoDate(doc.completed_at),
    };
  }

  async function getLatestInterview(userId) {
    if (!dbManager.isConnected()) return null;
    const doc = await dbManager
      .getDb()
      .collection(COLLECTIONS.INTERVIEWS)
      .findOne({ user_id: new ObjectId(userId) }, { sort: { created_at: -1 } });
    return doc ? serializeInterview(doc) : null;
  }

  async function getInterviewById(userId, interviewId) {
    if (!ObjectId.isValid(interviewId) || !dbManager.isConnected()) {
      return null;
    }
    const doc = await dbManager
      .getDb()
      .collection(COLLECTIONS.INTERVIEWS)
      .findOne({
        _id: new ObjectId(interviewId),
        user_id: new ObjectId(userId),
      });
    return doc ? serializeInterview(doc) : null;
  }

  async function getChatHistory(userId, conversationId = null) {
    if (!dbManager.isConnected()) {
      return { conversation_id: null, messages: [], created_at: null, updated_at: null };
    }
    const col = dbManager.getDb().collection(COLLECTIONS.CONVERSATIONS);
    const oid = new ObjectId(userId);
    let doc = null;

    if (conversationId) {
      if (!ObjectId.isValid(conversationId)) {
        throw new NotFoundError('Conversation not found');
      }
      doc = await col.findOne({ _id: new ObjectId(conversationId), user_id: oid });
      if (!doc) {
        throw new NotFoundError('Conversation not found');
      }
    } else {
      doc = await col.findOne({ user_id: oid }, { sort: { updated_at: -1 } });
    }

    if (!doc) {
      return { conversation_id: null, messages: [], created_at: null, updated_at: null };
    }

    return {
      conversation_id: String(doc._id),
      messages: (doc.messages ?? []).map((m) => ({
        role: m.role,
        content: m.content,
        created_at: isoDate(m.created_at),
      })),
      created_at: isoDate(doc.created_at),
      updated_at: isoDate(doc.updated_at),
    };
  }

  async function listRagDocuments(userId) {
    if (!dbManager.isConnected()) return [];
    const col = dbManager.getDb().collection(COLLECTIONS.RAG_DOCUMENTS);
    const docs = await col
      .find({
        $or: [{ scope: 'global' }, { user_id: new ObjectId(userId) }],
      })
      .sort({ created_at: -1 })
      .toArray();

    return docs.map((d) => ({
      id: String(d._id),
      user_id: d.user_id ? String(d.user_id) : null,
      title: d.title ?? 'Untitled',
      category: d.category ?? 'general',
      chunk_count: d.chunk_count ?? 0,
      content_length: d.content_length ?? 0,
      scope: d.scope ?? 'user',
      created_at: isoDate(d.created_at),
      deletable: d.scope !== 'global' && String(d.user_id) === userId,
    }));
  }

  return {
    getLatestResume,
    getLatestSkillGap,
    getLatestRoadmap,
    toggleRoadmapTask,
    getLatestInterview,
    getInterviewById,
    getChatHistory,
    listRagDocuments,
  };
}

export const artifactsService = createArtifactsService();
