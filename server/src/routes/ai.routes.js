import { Router } from 'express';
import multer from 'multer';
import { env } from '../config/env.js';
import { createAiController } from '../controllers/ai.controller.js';
import { requireAuth } from '../middleware/auth.js';
import { validate } from '../middleware/validate.js';
import {
  aiTestRequestSchema,
  interviewIdParamsSchema,
  interviewStartRequestSchema,
  interviewSubmitRequestSchema,
  mentorChatRequestSchema,
  quizParamsSchema,
  ragChatRequestSchema,
  ragDocumentIdParamsSchema,
  ragDocumentUploadSchema,
  ragQueryRequestSchema,
  roadmapRequestSchema,
  skillGapRequestSchema,
} from '../schemas/ai.schemas.js';

/**
 * Create Express integration routes for all Python AI capabilities.
 * Every route enforces Clerk authentication before forwarding to FastAPI.
 */
export function createAiIntegrationRouter({
  authMiddleware = requireAuth,
  controller = createAiController(),
} = {}) {
  const router = Router();
  const upload = multer({
    storage: multer.memoryStorage(),
    limits: { fileSize: env.resumeMaxSizeBytes },
  });

  // Connectivity test
  router.post(
    '/ai/test',
    authMiddleware,
    validate({ body: aiTestRequestSchema }),
    controller.testAi
  );

  // Resume PDF parsing + AI analysis
  router.post(
    '/resume/analyze',
    authMiddleware,
    upload.single('file'),
    controller.analyzeResume
  );

  // Skill gap analysis
  router.post(
    '/analyze-gap',
    authMiddleware,
    validate({ body: skillGapRequestSchema }),
    controller.analyzeSkillGap
  );

  // Roadmap generation
  router.post(
    '/roadmap/generate',
    authMiddleware,
    validate({ body: roadmapRequestSchema }),
    controller.generateRoadmap
  );

  // Quiz generation
  router.post(
    '/learning/roadmaps/:roadmapId/tasks/:taskId/assessment',
    authMiddleware,
    validate({ params: quizParamsSchema }),
    controller.generateQuiz
  );

  // Mock interview
  router.post(
    '/interview/start',
    authMiddleware,
    validate({ body: interviewStartRequestSchema }),
    controller.startInterview
  );
  router.post(
    '/interview/:interviewId/submit',
    authMiddleware,
    validate({ params: interviewIdParamsSchema, body: interviewSubmitRequestSchema }),
    controller.submitInterview
  );

  // Career mentor chat (sync + SSE)
  router.post(
    '/chat/message',
    authMiddleware,
    validate({ body: mentorChatRequestSchema }),
    controller.chatMessage
  );
  router.post(
    '/chat/message/stream',
    authMiddleware,
    validate({ body: mentorChatRequestSchema }),
    controller.chatStream
  );

  // RAG & Knowledge Base
  router.post(
    '/rag/documents/upload',
    authMiddleware,
    validate({ body: ragDocumentUploadSchema }),
    controller.ragUploadDocument
  );
  router.delete(
    '/rag/documents/:documentId',
    authMiddleware,
    validate({ params: ragDocumentIdParamsSchema }),
    controller.ragDeleteDocument
  );
  router.post(
    '/rag/query',
    authMiddleware,
    validate({ body: ragQueryRequestSchema }),
    controller.ragQuery
  );
  router.post(
    '/rag/chat',
    authMiddleware,
    validate({ body: ragChatRequestSchema }),
    controller.ragChat
  );
  router.post(
    '/rag/chat/stream',
    authMiddleware,
    validate({ body: ragChatRequestSchema }),
    controller.ragStream
  );
  router.get(
    '/rag/knowledge-base/stats',
    authMiddleware,
    controller.ragStats
  );

  return router;
}

export const aiIntegrationRouter = createAiIntegrationRouter();
