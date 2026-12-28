import { Router } from 'express';
import { createArtifactsController } from '../controllers/artifacts.controller.js';
import { createLearningController } from '../controllers/learning.controller.js';
import { createProfileController } from '../controllers/profile.controller.js';
import { createProgressController } from '../controllers/progress.controller.js';
import { requireAuth } from '../middleware/auth.js';
import { validate } from '../middleware/validate.js';
import {
  alertIdParamsSchema,
  assessmentIdParamsSchema,
  calendarQuerySchema,
  profileUpsertSchema,
  skillQuizSubmissionSchema,
  studyDateParamsSchema,
  studyDayUpdateSchema,
  studyPreferencesUpdateSchema,
  taskToggleBodySchema,
  taskToggleParamsSchema,
} from '../schemas/app.schemas.js';

/**
 * Create Express application-level CRUD, learning, study tracker, and progress routes.
 */
export function createAppRouter({
  authMiddleware = requireAuth,
  profileController = createProfileController(),
  artifactsController = createArtifactsController(),
  learningController = createLearningController(),
  progressController = createProgressController(),
} = {}) {
  const router = Router();

  // Career Profile CRUD
  router.get('/profile', authMiddleware, profileController.getProfile);
  router.post(
    '/profile',
    authMiddleware,
    validate({ body: profileUpsertSchema }),
    profileController.createProfile
  );
  router.put(
    '/profile',
    authMiddleware,
    validate({ body: profileUpsertSchema }),
    profileController.updateProfile
  );

  // Owned Artifact Reads & Roadmap Task Toggle
  router.get('/resume/latest', authMiddleware, artifactsController.getLatestResume);
  router.get('/analyze-gap/latest', authMiddleware, artifactsController.getLatestSkillGap);
  router.get('/roadmap/latest', authMiddleware, artifactsController.getLatestRoadmap);
  router.put(
    '/roadmap/:roadmapId/tasks/:taskId/toggle',
    authMiddleware,
    validate({ params: taskToggleParamsSchema, body: taskToggleBodySchema }),
    artifactsController.toggleRoadmapTask
  );
  router.get('/interview/latest', authMiddleware, artifactsController.getLatestInterview);
  router.get('/interview/:interviewId', authMiddleware, artifactsController.getInterviewById);
  router.get('/chat/history', authMiddleware, artifactsController.getChatHistory);
  router.get('/rag/documents', authMiddleware, artifactsController.listRagDocuments);

  // Learning Progress, Quizzes, Study Calendar & Alerts
  router.get(
    '/learning/calendar',
    authMiddleware,
    validate({ query: calendarQuerySchema }),
    learningController.getCalendar
  );
  router.put(
    '/learning/calendar/preferences',
    authMiddleware,
    validate({ body: studyPreferencesUpdateSchema }),
    learningController.updatePreferences
  );
  router.put(
    '/learning/calendar/:studyDate',
    authMiddleware,
    validate({ params: studyDateParamsSchema, body: studyDayUpdateSchema }),
    learningController.updateStudyDay
  );
  router.post(
    '/learning/assessments/:assessmentId/submit',
    authMiddleware,
    validate({ params: assessmentIdParamsSchema, body: skillQuizSubmissionSchema }),
    learningController.submitQuiz
  );
  router.get('/alerts', authMiddleware, learningController.getAlerts);
  router.put(
    '/alerts/:alertId/read',
    authMiddleware,
    validate({ params: alertIdParamsSchema }),
    learningController.markAlertRead
  );

  // Progress Dashboard Aggregation
  router.get('/progress', authMiddleware, progressController.getDashboard);

  return router;
}

export const appRouter = createAppRouter();
