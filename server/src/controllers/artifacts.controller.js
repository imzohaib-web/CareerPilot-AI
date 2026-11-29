import { artifactsService as defaultArtifactsService } from '../services/artifacts.service.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import { NotFoundError } from '../utils/errors.js';

export function createArtifactsController(artifactsService = defaultArtifactsService) {
  return {
    getLatestResume: asyncHandler(async (req, res) => {
      const result = await artifactsService.getLatestResume(req.authUser.id);
      if (!result) {
        throw new NotFoundError('No resume analysis found. Upload a resume first.');
      }
      res.status(200).json(result);
    }),

    getLatestSkillGap: asyncHandler(async (req, res) => {
      const result = await artifactsService.getLatestSkillGap(req.authUser.id);
      if (!result) {
        throw new NotFoundError('No skill gap analysis found.');
      }
      res.status(200).json(result);
    }),

    getLatestRoadmap: asyncHandler(async (req, res) => {
      const result = await artifactsService.getLatestRoadmap(req.authUser.id);
      if (!result) {
        throw new NotFoundError('No roadmap found.');
      }
      res.status(200).json(result);
    }),

    toggleRoadmapTask: asyncHandler(async (req, res) => {
      const { roadmapId, taskId } = req.params;
      const result = await artifactsService.toggleRoadmapTask(
        req.authUser.id,
        roadmapId,
        taskId,
        req.body.completed
      );
      res.status(200).json(result);
    }),

    getLatestInterview: asyncHandler(async (req, res) => {
      const result = await artifactsService.getLatestInterview(req.authUser.id);
      if (!result) {
        throw new NotFoundError('No mock interview found.');
      }
      res.status(200).json(result);
    }),

    getInterviewById: asyncHandler(async (req, res) => {
      const result = await artifactsService.getInterviewById(
        req.authUser.id,
        req.params.interviewId
      );
      if (!result) {
        throw new NotFoundError('Interview session not found.');
      }
      res.status(200).json(result);
    }),

    getChatHistory: asyncHandler(async (req, res) => {
      const conversationId =
        typeof req.query.conversation_id === 'string'
          ? req.query.conversation_id
          : null;
      const result = await artifactsService.getChatHistory(
        req.authUser.id,
        conversationId
      );
      res.status(200).json(result);
    }),

    listRagDocuments: asyncHandler(async (req, res) => {
      const docs = await artifactsService.listRagDocuments(req.authUser.id);
      res.status(200).json(docs);
    }),
  };
}
