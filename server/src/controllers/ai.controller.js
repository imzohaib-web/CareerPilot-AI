import { aiServiceClient as defaultAiClient } from '../clients/aiServiceClient.js';
import {
  aiTestResponseSchema,
  interviewResponseSchema,
  mentorChatResponseSchema,
  quizResponseSchema,
  ragChatResponseSchema,
  ragDocumentUploadResponseSchema,
  ragKnowledgeBaseStatsSchema,
  ragRetrievalResultSchema,
  resumeAnalysisResponseSchema,
  roadmapResponseSchema,
  skillGapResponseSchema,
} from '../schemas/ai.schemas.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import { BadRequestError } from '../utils/errors.js';

/**
 * Create Express AI integration controllers with injectable AI client for testing.
 *
 * @param {typeof defaultAiClient} [aiClient]
 */
export function createAiController(aiClient = defaultAiClient) {
  return {
    testAi: asyncHandler(async (req, res) => {
      const data = await aiClient.request('/internal/ai/test', {
        method: 'POST',
        userId: req.authUser.id,
        body: { message: req.body.message },
        correlationId: req.correlationId,
        responseSchema: aiTestResponseSchema,
      });
      res.status(200).json(data);
    }),

    analyzeResume: asyncHandler(async (req, res) => {
      if (!req.file) {
        throw new BadRequestError('No PDF file was uploaded');
      }
      const filename = (req.file.originalname || '').trim();
      if (!filename.toLowerCase().endsWith('.pdf')) {
        throw new BadRequestError('Only PDF files are accepted. Please upload a .pdf file.');
      }
      const header = req.file.buffer?.subarray(0, 16).toString('utf8').trimStart() || '';
      if (!header.startsWith('%PDF')) {
        throw new BadRequestError('The file does not appear to be a valid PDF (invalid header).');
      }
      const formData = new FormData();
      const blob = new Blob([req.file.buffer], {
        type: req.file.mimetype || 'application/pdf',
      });
      formData.append('file', blob, filename || 'resume.pdf');

      const data = await aiClient.request('/internal/resume/analyze', {
        method: 'POST',
        userId: req.authUser.id,
        formData,
        correlationId: req.correlationId,
        responseSchema: resumeAnalysisResponseSchema,
      });
      res.status(200).json(data);
    }),

    analyzeSkillGap: asyncHandler(async (req, res) => {
      const data = await aiClient.request('/internal/skill-gap/analyze', {
        method: 'POST',
        userId: req.authUser.id,
        body: {
          resume_data: req.body.resume_data,
          target_role: req.body.target_role,
          target_job_description: req.body.target_job_description,
        },
        correlationId: req.correlationId,
        responseSchema: skillGapResponseSchema,
      });
      res.status(200).json(data);
    }),

    generateRoadmap: asyncHandler(async (req, res) => {
      const data = await aiClient.request('/internal/roadmap/generate', {
        method: 'POST',
        userId: req.authUser.id,
        body: {
          target_role: req.body.target_role,
          skill_gaps: req.body.skill_gaps,
          time_frame_weeks: req.body.time_frame_weeks,
          weekly_hours: req.body.weekly_hours,
        },
        correlationId: req.correlationId,
        responseSchema: roadmapResponseSchema,
      });
      res.status(200).json(data);
    }),

    generateQuiz: asyncHandler(async (req, res) => {
      const { roadmapId, taskId } = req.params;
      const data = await aiClient.request(
        `/internal/learning/roadmaps/${encodeURIComponent(roadmapId)}/tasks/${encodeURIComponent(taskId)}/assessment`,
        {
          method: 'POST',
          userId: req.authUser.id,
          correlationId: req.correlationId,
          responseSchema: quizResponseSchema,
        }
      );
      res.status(200).json(data);
    }),

    startInterview: asyncHandler(async (req, res) => {
      const data = await aiClient.request('/internal/interview/start', {
        method: 'POST',
        userId: req.authUser.id,
        body: {
          target_role: req.body.target_role,
          experience_level: req.body.experience_level,
          focus_skills: req.body.focus_skills,
          question_count: req.body.question_count,
        },
        correlationId: req.correlationId,
        responseSchema: interviewResponseSchema,
      });
      res.status(200).json(data);
    }),

    submitInterview: asyncHandler(async (req, res) => {
      const { interviewId } = req.params;
      const data = await aiClient.request(
        `/internal/interview/${encodeURIComponent(interviewId)}/submit`,
        {
          method: 'POST',
          userId: req.authUser.id,
          body: { answers: req.body.answers },
          correlationId: req.correlationId,
          responseSchema: interviewResponseSchema,
        }
      );
      res.status(200).json(data);
    }),

    chatMessage: asyncHandler(async (req, res) => {
      const data = await aiClient.request('/internal/chat/message', {
        method: 'POST',
        userId: req.authUser.id,
        body: {
          message: req.body.message,
          conversation_id: req.body.conversation_id ?? null,
        },
        correlationId: req.correlationId,
        responseSchema: mentorChatResponseSchema,
      });
      res.status(200).json(data);
    }),

    chatStream: asyncHandler(async (req, res) => {
      await aiClient.streamSse('/internal/chat/message/stream', {
        userId: req.authUser.id,
        body: {
          message: req.body.message,
          conversation_id: req.body.conversation_id ?? null,
        },
        correlationId: req.correlationId,
        req,
        res,
      });
    }),

    ragUploadDocument: asyncHandler(async (req, res) => {
      const data = await aiClient.request('/internal/rag/documents/upload', {
        method: 'POST',
        userId: req.authUser.id,
        body: {
          title: req.body.title,
          content: req.body.content,
          category: req.body.category,
          metadata: req.body.metadata ?? {},
        },
        correlationId: req.correlationId,
        responseSchema: ragDocumentUploadResponseSchema,
      });
      res.status(201).json(data);
    }),

    ragDeleteDocument: asyncHandler(async (req, res) => {
      await aiClient.request(
        `/internal/rag/documents/${encodeURIComponent(req.params.documentId)}`,
        {
          method: 'DELETE',
          userId: req.authUser.id,
          correlationId: req.correlationId,
        }
      );
      res.status(204).send();
    }),

    ragQuery: asyncHandler(async (req, res) => {
      const data = await aiClient.request('/internal/rag/query', {
        method: 'POST',
        userId: req.authUser.id,
        body: {
          query: req.body.query,
          top_k: req.body.top_k,
          category_filter: req.body.category_filter ?? null,
        },
        correlationId: req.correlationId,
        responseSchema: ragRetrievalResultSchema,
      });
      res.status(200).json(data);
    }),

    ragChat: asyncHandler(async (req, res) => {
      const data = await aiClient.request('/internal/rag/chat', {
        method: 'POST',
        userId: req.authUser.id,
        body: {
          message: req.body.message,
          top_k: req.body.top_k,
          document_ids: req.body.document_ids ?? null,
          allow_general_knowledge: req.body.allow_general_knowledge,
        },
        correlationId: req.correlationId,
        responseSchema: ragChatResponseSchema,
      });
      res.status(200).json(data);
    }),

    ragStream: asyncHandler(async (req, res) => {
      await aiClient.streamSse('/internal/rag/chat/stream', {
        userId: req.authUser.id,
        body: {
          message: req.body.message,
          top_k: req.body.top_k,
          document_ids: req.body.document_ids ?? null,
          allow_general_knowledge: req.body.allow_general_knowledge,
        },
        correlationId: req.correlationId,
        req,
        res,
      });
    }),

    ragStats: asyncHandler(async (req, res) => {
      const data = await aiClient.request('/internal/rag/knowledge-base/stats', {
        method: 'GET',
        userId: req.authUser.id,
        correlationId: req.correlationId,
        responseSchema: ragKnowledgeBaseStatsSchema,
      });
      res.status(200).json(data);
    }),
  };
}

export const aiController = createAiController();
