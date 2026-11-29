import { learningService as defaultLearningService } from '../services/learning.service.js';
import { studyTrackerService as defaultStudyTracker } from '../services/studyTracker.service.js';
import { asyncHandler } from '../utils/asyncHandler.js';

export function createLearningController(
  learningService = defaultLearningService,
  studyTracker = defaultStudyTracker
) {
  return {
    getCalendar: asyncHandler(async (req, res) => {
      const result = await studyTracker.getCalendar(
        req.authUser.id,
        req.query.month,
        req.query.timezone
      );
      res.status(200).json(result);
    }),

    updatePreferences: asyncHandler(async (req, res) => {
      const result = await studyTracker.updatePreferences(req.authUser.id, req.body);
      res.status(200).json(result);
    }),

    updateStudyDay: asyncHandler(async (req, res) => {
      await studyTracker.updateStudyDay(
        req.authUser.id,
        req.params.studyDate,
        req.body
      );
      res.status(204).send();
    }),

    submitQuiz: asyncHandler(async (req, res) => {
      const result = await learningService.submitQuiz(
        req.authUser.id,
        req.params.assessmentId,
        req.body.answers
      );
      res.status(200).json(result);
    }),

    getAlerts: asyncHandler(async (req, res) => {
      const result = await learningService.getAlerts(req.authUser.id);
      res.status(200).json(result);
    }),

    markAlertRead: asyncHandler(async (req, res) => {
      const result = await learningService.markAlertRead(
        req.authUser.id,
        req.params.alertId
      );
      res.status(200).json(result);
    }),
  };
}
