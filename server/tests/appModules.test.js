import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import express from 'express';
import { ObjectId } from 'mongodb';
import request from 'supertest';
import { createArtifactsController } from '../src/controllers/artifacts.controller.js';
import { createLearningController } from '../src/controllers/learning.controller.js';
import { createProfileController } from '../src/controllers/profile.controller.js';
import { createProgressController } from '../src/controllers/progress.controller.js';
import { errorHandler } from '../src/middleware/errorHandler.js';
import { createAppRouter } from '../src/routes/app.routes.js';
import { createArtifactsService } from '../src/services/artifacts.service.js';
import { createLearningService } from '../src/services/learning.service.js';
import { createProfileService } from '../src/services/profile.service.js';
import { createProgressService } from '../src/services/progress.service.js';
import { createStudyTrackerService } from '../src/services/studyTracker.service.js';

function matchesFilter(doc, filter) {
  for (const [key, val] of Object.entries(filter)) {
    if (key === '$or') {
      if (!val.some((clause) => matchesFilter(doc, clause))) return false;
      continue;
    }
    const docVal = doc[key];
    if (val instanceof ObjectId) {
      if (String(docVal) !== String(val)) return false;
    } else if (docVal instanceof ObjectId) {
      if (String(docVal) !== String(val)) return false;
    } else if (docVal !== val) {
      return false;
    }
  }
  return true;
}

function createInMemoryMongoManager() {
  const store = new Map();
  const getList = (name) => {
    if (!store.has(name)) store.set(name, []);
    return store.get(name);
  };

  function makeCollection(name) {
    const list = getList(name);
    return {
      async findOne(filter = {}, opts = {}) {
        let items = list.filter((d) => matchesFilter(d, filter));
        if (opts.sort) {
          const [[k, dir]] = Object.entries(opts.sort);
          items.sort((a, b) => ((a[k] ?? 0) > (b[k] ?? 0) ? dir : -dir));
        }
        return items[0] ? { ...items[0] } : null;
      },
      find(filter = {}) {
        let items = list.filter((d) => matchesFilter(d, filter)).map((d) => ({ ...d }));
        const cursor = {
          sort(sortObj) {
            const [[k, dir]] = Object.entries(sortObj);
            items.sort((a, b) => ((a[k] ?? 0) > (b[k] ?? 0) ? dir : -dir));
            return cursor;
          },
          limit(n) {
            items = items.slice(0, n);
            return cursor;
          },
          async toArray() {
            return items;
          },
        };
        return cursor;
      },
      async countDocuments(filter = {}) {
        return list.filter((d) => matchesFilter(d, filter)).length;
      },
      async insertOne(doc) {
        list.push({ ...doc });
        return { insertedId: doc._id };
      },
      async deleteOne(filter) {
        const idx = list.findIndex((d) => matchesFilter(d, filter));
        if (idx === -1) return { deletedCount: 0 };
        list.splice(idx, 1);
        return { deletedCount: 1 };
      },
      async updateOne(filter, update, opts = {}) {
        const idx = list.findIndex((d) => matchesFilter(d, filter));
        if (idx === -1) {
          if (!opts.upsert) return { modifiedCount: 0 };
          const base = { ...(update.$setOnInsert ?? {}), ...(update.$set ?? {}) };
          list.push(base);
          return { modifiedCount: 0, upsertedCount: 1 };
        }
        const doc = list[idx];
        if (update.$set) Object.assign(doc, update.$set);
        if (update.$addToSet) {
          for (const [k, v] of Object.entries(update.$addToSet)) {
            const arr = Array.isArray(doc[k]) ? doc[k] : [];
            if (!arr.includes(v)) arr.push(v);
            doc[k] = arr;
          }
        }
        return { modifiedCount: 1 };
      },
      async findOneAndUpdate(filter, update, opts = {}) {
        let idx = list.findIndex((d) => matchesFilter(d, filter));
        if (idx === -1) {
          if (!opts.upsert) return null;
          const base = { ...(update.$setOnInsert ?? {}), ...(update.$set ?? {}) };
          list.push(base);
          return { ...base };
        }
        const doc = list[idx];
        if (update.$set) Object.assign(doc, update.$set);
        if (update.$addToSet) {
          for (const [k, v] of Object.entries(update.$addToSet)) {
            const arr = Array.isArray(doc[k]) ? doc[k] : [];
            if (!arr.includes(v)) arr.push(v);
            doc[k] = arr;
          }
        }
        if (update.$pull) {
          for (const [k, v] of Object.entries(update.$pull)) {
            const arr = Array.isArray(doc[k]) ? doc[k] : [];
            doc[k] = arr.filter((item) => item !== v);
          }
        }
        return { ...doc };
      },
    };
  }

  return {
    store,
    isConnected: () => true,
    connectDb: async () => true,
    getDb: () => ({ collection: makeCollection }),
  };
}

function buildApp(dbManager) {
  const profileService = createProfileService(dbManager);
  const artifactsService = createArtifactsService(dbManager);
  const studyTrackerService = createStudyTrackerService(dbManager);
  const learningService = createLearningService(dbManager, studyTrackerService);
  const progressService = createProgressService(dbManager, learningService);

  const authMw = (req, _res, next) => {
    const uid = req.headers['x-test-user-id'];
    if (!uid) {
      const err = new Error('Not authenticated');
      err.status = 401;
      return next(err);
    }
    req.authUser = { id: String(uid) };
    return next();
  };

  const app = express();
  app.use(express.json());
  app.use(
    '/api',
    createAppRouter({
      authMiddleware: authMw,
      profileController: createProfileController(profileService),
      artifactsController: createArtifactsController(artifactsService),
      learningController: createLearningController(learningService, studyTrackerService),
      progressController: createProgressController(progressService),
    })
  );
  app.use(errorHandler);
  return app;
}

describe('Migrated Express Application Modules', () => {
  const aliceId = new ObjectId().toHexString();
  const bobId = new ObjectId().toHexString();

  it('handles Career Profile CRUD with 404, 201, 409, and 200', async () => {
    const db = createInMemoryMongoManager();
    const app = buildApp(db);

    const missing = await request(app).get('/api/profile').set('x-test-user-id', aliceId);
    assert.equal(missing.status, 404);

    const bad = await request(app)
      .post('/api/profile')
      .set('x-test-user-id', aliceId)
      .send({ experience_level: 'ceo' });
    assert.equal(bad.status, 400);

    const created = await request(app)
      .post('/api/profile')
      .set('x-test-user-id', aliceId)
      .send({
        education: 'BS CS',
        university: 'FAST',
        experience_level: 'student',
        target_role: 'Backend Engineer',
        career_goal: 'Build scalable APIs',
        skills: ['Node.js', 'Python'],
      });
    assert.equal(created.status, 201);
    assert.equal(created.body.target_role, 'Backend Engineer');

    const dup = await request(app)
      .post('/api/profile')
      .set('x-test-user-id', aliceId)
      .send({ target_role: 'ML Engineer' });
    assert.equal(dup.status, 409);

    const updated = await request(app)
      .put('/api/profile')
      .set('x-test-user-id', aliceId)
      .send({
        education: 'BS CS',
        university: 'FAST',
        experience_level: 'fresh-graduate',
        target_role: 'Full-Stack Engineer',
        career_goal: 'Ship products',
        skills: ['TypeScript', 'Express'],
      });
    assert.equal(updated.status, 200);
    assert.equal(updated.body.experience_level, 'fresh-graduate');
  });

  it('handles Roadmap task toggling, Quiz grading, Study Calendar, Alerts, and Progress Dashboard', async () => {
    const db = createInMemoryMongoManager();
    const app = buildApp(db);
    const aliceOid = new ObjectId(aliceId);
    const roadmapOid = new ObjectId();
    const assessmentOid = new ObjectId();
    const now = new Date();

    // Seed profile, resume, roadmap, assessment, interview
    await db.getDb().collection('career_profiles').insertOne({
      _id: new ObjectId(),
      user_id: aliceOid,
      education: 'BS CS',
      university: 'FAST',
      experience_level: 'student',
      target_role: 'Backend Engineer',
      career_goal: 'Build APIs',
      skills: ['Node.js'],
      created_at: now,
      updated_at: now,
    });
    await db.getDb().collection('resumes').insertOne({
      _id: new ObjectId(),
      user_id: aliceOid,
      filename: 'alice.pdf',
      extracted_text_length: 500,
      analysis: { score: 80, skills_detected: ['Node.js'], improvements: ['Add metrics'] },
      analyzed_at: now,
      model: 'qwen-plus',
    });
    await db.getDb().collection('roadmaps').insertOne({
      _id: roadmapOid,
      user_id: aliceOid,
      target_role: 'Backend Engineer',
      time_frame_weeks: 4,
      weekly_hours: 10,
      roadmap: {
        title: 'Backend Path',
        phases: [{ phase_number: 1, tasks: [{ id: 'task-1', title: 'Express' }, { id: 'task-2', title: 'MongoDB' }] }],
      },
      completed_tasks: [],
      verified_tasks: [],
      created_at: now,
    });
    await db.getDb().collection('learning_assessments').insertOne({
      _id: assessmentOid,
      user_id: aliceOid,
      roadmap_id: roadmapOid,
      task_id: 'task-1',
      skill: 'Express.js',
      status: 'in_progress',
      questions: Array.from({ length: 10 }, (_, i) => ({
        id: `q-${i + 1}`,
        question: `Q${i + 1}`,
        options: ['A', 'B', 'C', 'D'],
        correct_option: 0,
      })),
    });

    // 1. Toggle task-2
    const toggle = await request(app)
      .put(`/api/roadmap/${roadmapOid.toHexString()}/tasks/task-2/toggle`)
      .set('x-test-user-id', aliceId)
      .send({ completed: true });
    assert.equal(toggle.status, 200);
    assert.deepEqual(toggle.body.completed_tasks, ['task-2']);

    // Cross-user isolation on roadmap toggle
    const bobToggle = await request(app)
      .put(`/api/roadmap/${roadmapOid.toHexString()}/tasks/task-2/toggle`)
      .set('x-test-user-id', bobId)
      .send({ completed: false });
    assert.equal(bobToggle.status, 404);

    // 2. Submit quiz (9/10 -> 90% -> passed)
    const answers = Array.from({ length: 10 }, (_, i) => ({
      question_id: `q-${i + 1}`,
      selected_option: i < 9 ? 0 : 1,
    }));
    const quizRes = await request(app)
      .post(`/api/learning/assessments/${assessmentOid.toHexString()}/submit`)
      .set('x-test-user-id', aliceId)
      .send({ answers });
    assert.equal(quizRes.status, 200);
    assert.equal(quizRes.body.passed, true);
    assert.equal(quizRes.body.score, 90);

    // 3. Alerts created and mark read
    const alertsRes = await request(app).get('/api/alerts').set('x-test-user-id', aliceId);
    assert.equal(alertsRes.status, 200);
    assert.equal(alertsRes.body.unread_count, 1);
    const alertId = alertsRes.body.alerts[0].id;

    // Bob cannot mark Alice's alert read
    const bobAlert = await request(app)
      .put(`/api/alerts/${alertId}/read`)
      .set('x-test-user-id', bobId);
    assert.equal(bobAlert.status, 404);

    const readAlert = await request(app)
      .put(`/api/alerts/${alertId}/read`)
      .set('x-test-user-id', aliceId);
    assert.equal(readAlert.status, 200);
    assert.equal(readAlert.body.is_read, true);

    // 4. Study Calendar & Preferences
    const prefRes = await request(app)
      .put('/api/learning/calendar/preferences')
      .set('x-test-user-id', aliceId)
      .send({ missed_day_threshold: 2, timezone: 'UTC' });
    assert.equal(prefRes.status, 200);

    const dayStr = now.toISOString().slice(0, 10);
    const monthStr = dayStr.slice(0, 7);
    const dayRes = await request(app)
      .put(`/api/learning/calendar/${dayStr}`)
      .set('x-test-user-id', aliceId)
      .send({ completed: true, minutes: 45, note: 'Practiced Express' });
    assert.equal(dayRes.status, 204);

    const calRes = await request(app)
      .get(`/api/learning/calendar?month=${monthStr}&timezone=UTC`)
      .set('x-test-user-id', aliceId);
    assert.equal(calRes.status, 200);
    assert.equal(calRes.body.days.length, 1);
    assert.equal(calRes.body.days[0].minutes, 45);

    // 5. Progress Dashboard Aggregation
    const progRes = await request(app).get('/api/progress').set('x-test-user-id', aliceId);
    assert.equal(progRes.status, 200);
    assert.equal(progRes.body.profile.completeness, 100);
    assert.equal(progRes.body.resume.score, 80);
    assert.equal(progRes.body.roadmap.completion_percentage, 100);
    assert.equal(progRes.body.verified_skills.length, 1);
    assert.equal(progRes.body.verified_skills[0].name, 'Express.js');
    assert.equal(progRes.body.readiness_score, 73);
  });
});
