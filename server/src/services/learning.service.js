import { ObjectId } from 'mongodb';
import { dbManager as defaultDbManager } from '../config/database.js';
import { COLLECTIONS } from '../models/collections.js';
import { BadRequestError, ConflictError, NotFoundError } from '../utils/errors.js';
import { studyTrackerService as defaultStudyTracker } from './studyTracker.service.js';

export const PASS_THRESHOLD = 70;

function serializeAlert(doc) {
  return {
    id: String(doc._id),
    title: doc.title ?? '',
    message: doc.message ?? '',
    category: doc.category ?? 'general',
    is_read: Boolean(doc.is_read),
    email_status: doc.email_status ?? 'not_configured',
    created_at:
      doc.created_at instanceof Date ? doc.created_at.toISOString() : String(doc.created_at),
  };
}

/**
 * Learning assessments (grading), verified skills, and learning alerts service.
 */
export function createLearningService(
  dbManager = defaultDbManager,
  studyTracker = defaultStudyTracker
) {
  async function submitQuiz(userId, assessmentId, answers) {
    if (!ObjectId.isValid(assessmentId) || !dbManager.isConnected()) {
      throw new NotFoundError('Assessment not found.');
    }

    const db = dbManager.getDb();
    const userOid = new ObjectId(userId);
    const assessmentOid = new ObjectId(assessmentId);

    const document = await db
      .collection(COLLECTIONS.LEARNING_ASSESSMENTS)
      .findOne({ _id: assessmentOid, user_id: userOid });

    if (!document) {
      throw new NotFoundError('Assessment not found.');
    }
    if (document.status !== 'in_progress') {
      throw new ConflictError('Assessment already submitted.');
    }

    const questions = document.questions ?? [];
    const expectedIds = new Set(questions.map((q) => q.id));
    const answerMap = new Map();
    for (const ans of answers) {
      if (answerMap.has(ans.question_id) || !expectedIds.has(ans.question_id)) {
        throw new BadRequestError('Answers must match every assessment question exactly once.');
      }
      answerMap.set(ans.question_id, ans.selected_option);
    }
    if (answerMap.size !== expectedIds.size) {
      throw new BadRequestError('Answers must match every assessment question exactly once.');
    }

    const correctCount = questions.filter(
      (q) => answerMap.get(q.id) === q.correct_option
    ).length;
    const score = Math.round((correctCount / questions.length) * 100);
    const passed = score >= PASS_THRESHOLD;
    const completedAt = new Date();

    const updateRes = await db.collection(COLLECTIONS.LEARNING_ASSESSMENTS).updateOne(
      { _id: assessmentOid, user_id: userOid, status: 'in_progress' },
      {
        $set: {
          status: 'completed',
          score,
          passed,
          correct_answers: correctCount,
          total_questions: questions.length,
          completed_at: completedAt,
        },
      }
    );
    if (updateRes.modifiedCount === 0) {
      throw new ConflictError('Assessment already submitted.');
    }

    const skill = document.skill ?? 'Roadmap skill';
    if (passed) {
      if (document.roadmap_id) {
        await db.collection(COLLECTIONS.ROADMAPS).updateOne(
          { _id: new ObjectId(document.roadmap_id), user_id: userOid },
          {
            $addToSet: {
              completed_tasks: document.task_id,
              verified_tasks: document.task_id,
            },
          }
        );
      }

      const skillKey = skill.trim().toLowerCase();
      await db.collection(COLLECTIONS.VERIFIED_SKILLS).updateOne(
        { user_id: userOid, skill_key: skillKey },
        {
          $set: {
            name: skill,
            score,
            verified_at: completedAt,
          },
          $setOnInsert: {
            _id: new ObjectId(),
            user_id: userOid,
            skill_key: skillKey,
          },
        },
        { upsert: true }
      );
    }

    await db.collection(COLLECTIONS.LEARNING_ALERTS).insertOne({
      _id: new ObjectId(),
      user_id: userOid,
      title: passed ? `Skill verified: ${skill}` : `Keep learning: ${skill}`,
      message: passed
        ? `You scored ${score}% on your ${skill} skill check. The roadmap task is complete and your dashboard now shows this verified skill.`
        : `You scored ${score}% on your ${skill} skill check. Review the roadmap resources and try again; ${PASS_THRESHOLD}% is required to pass.`,
      category: passed ? 'skill_verified' : 'assessment_retry',
      is_read: false,
      email_status: 'not_configured',
      created_at: completedAt,
    });

    return {
      id: assessmentId,
      task_id: document.task_id,
      skill,
      score,
      passed,
      correct_answers: correctCount,
      total_questions: questions.length,
      completed_at: completedAt.toISOString(),
    };
  }

  async function getVerifiedSkills(userId) {
    if (!dbManager.isConnected()) return [];
    const docs = await dbManager
      .getDb()
      .collection(COLLECTIONS.VERIFIED_SKILLS)
      .find({ user_id: new ObjectId(userId) })
      .sort({ verified_at: -1 })
      .limit(100)
      .toArray();

    return docs
      .filter((d) => d.name && (d.score ?? 0) >= PASS_THRESHOLD)
      .map((d) => ({
        name: d.name,
        score: d.score,
        verified_at:
          d.verified_at instanceof Date
            ? d.verified_at.toISOString()
            : String(d.verified_at),
      }));
  }

  async function getAlerts(userId) {
    await studyTracker.refreshMissedAlert(userId);
    if (!dbManager.isConnected()) {
      return { alerts: [], unread_count: 0 };
    }

    const docs = await dbManager
      .getDb()
      .collection(COLLECTIONS.LEARNING_ALERTS)
      .find({ user_id: new ObjectId(userId) })
      .sort({ created_at: -1 })
      .limit(50)
      .toArray();

    const alerts = docs.map(serializeAlert);
    return {
      alerts,
      unread_count: alerts.filter((a) => !a.is_read).length,
    };
  }

  async function markAlertRead(userId, alertId) {
    if (!ObjectId.isValid(alertId) || !dbManager.isConnected()) {
      throw new NotFoundError('Alert not found.');
    }

    const doc = await dbManager
      .getDb()
      .collection(COLLECTIONS.LEARNING_ALERTS)
      .findOneAndUpdate(
        { _id: new ObjectId(alertId), user_id: new ObjectId(userId) },
        { $set: { is_read: true } },
        { returnDocument: 'after' }
      );

    if (!doc) {
      throw new NotFoundError('Alert not found.');
    }
    return serializeAlert(doc);
  }

  return {
    submitQuiz,
    getVerifiedSkills,
    getAlerts,
    markAlertRead,
  };
}

export const learningService = createLearningService();
