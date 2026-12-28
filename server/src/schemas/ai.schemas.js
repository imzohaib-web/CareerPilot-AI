import { z } from 'zod';

const citationRefSchema = z.object({
  id: z.number().int().optional(),
  source_id: z.string().optional(),
  document_title: z.string().optional(),
  title: z.string().optional(),
  section_title: z.string().nullable().optional(),
  heading_path: z.string().nullable().optional(),
  snippet: z.string().optional(),
  similarity: z.number().optional(),
  scope: z.string().optional(),
}).passthrough();

// ── AI Connectivity Test ───────────────────────────────────────────────────
export const aiTestRequestSchema = z.object({
  message: z.string().trim().min(1).max(1000),
});

export const aiTestResponseSchema = z.object({
  success: z.boolean(),
  message: z.string(),
  model: z.string(),
});

// ── Resume Analysis ────────────────────────────────────────────────────────
export const resumeAnalysisResponseSchema = z.object({
  id: z.string(),
  user_id: z.string(),
  filename: z.string(),
  extracted_text_length: z.number().int().nonnegative(),
  analysis: z.object({
    score: z.number().min(0).max(100),
    summary: z.string(),
    strengths: z.array(z.string()),
    weaknesses: z.array(z.string()),
    missing_info: z.array(z.string()),
    improvements: z.array(z.string()),
    skills_detected: z.array(z.string()),
    sections: z.object({
      education: z.array(z.any()),
      experience: z.array(z.any()),
      projects: z.array(z.any()),
      certifications: z.array(z.string()),
    }),
  }),
  analyzed_at: z.string(),
  model: z.string(),
});

// ── Skill Gap Analysis ─────────────────────────────────────────────────────
export const skillGapRequestSchema = z.object({
  resume_data: z.string().trim().min(1),
  target_role: z.string().trim().min(1),
  target_job_description: z.string().trim().min(1),
});

export const skillGapResponseSchema = z.object({
  id: z.string(),
  user_id: z.string(),
  target_role: z.string(),
  target_job_description: z.string(),
  analysis: z.object({
    summary: z.string(),
    missing_technical_skills: z.array(z.string()),
    missing_soft_skills: z.array(z.string()),
    required_proficiencies: z.array(
      z.object({
        area: z.string(),
        skills: z.array(z.string()),
      })
    ),
    match_score: z.number().min(0).max(100),
  }),
  sources: z.array(citationRefSchema).optional(),
  model: z.string().optional(),
  created_at: z.string(),
});

// ── Roadmap Generation ─────────────────────────────────────────────────────
export const roadmapRequestSchema = z.object({
  target_role: z.string().trim().min(1),
  skill_gaps: z.array(z.string()).default([]),
  time_frame_weeks: z.coerce.number().int().min(1).max(52).default(8),
  weekly_hours: z.coerce.number().int().min(1).max(80).default(10),
});

export const roadmapResponseSchema = z.object({
  id: z.string(),
  user_id: z.string(),
  target_role: z.string(),
  time_frame_weeks: z.number().int(),
  weekly_hours: z.number().int(),
  roadmap: z.object({
    title: z.string(),
    target_role: z.string(),
    total_duration_weeks: z.number().int(),
    summary: z.string(),
    phases: z.array(z.any()),
  }),
  completed_tasks: z.array(z.string()).default([]),
  verified_tasks: z.array(z.string()).optional(),
  sources: z.array(citationRefSchema).optional(),
  model: z.string().optional(),
  created_at: z.string(),
});

// ── Learning Quiz Generation ───────────────────────────────────────────────
export const quizParamsSchema = z.object({
  roadmapId: z.string().trim().min(1),
  taskId: z.string().trim().min(1),
});

export const quizResponseSchema = z.object({
  id: z.string(),
  roadmap_id: z.string(),
  task_id: z.string(),
  skill: z.string(),
  questions: z.array(
    z.object({
      id: z.string(),
      question: z.string(),
      options: z.array(z.string()),
    })
  ),
  status: z.string().optional(),
  model: z.string().optional(),
  created_at: z.string().optional(),
});

// ── Mock Interview ─────────────────────────────────────────────────────────
export const interviewStartRequestSchema = z.object({
  target_role: z.string().trim().min(1),
  experience_level: z.string().trim().optional(),
  focus_skills: z.array(z.string()).optional(),
  question_count: z.coerce.number().int().min(1).max(10).default(5),
});

export const interviewSubmitRequestSchema = z.object({
  answers: z
    .array(
      z.object({
        question_id: z.string().trim().min(1),
        answer: z.string().trim().default(''),
      })
    )
    .min(1),
});

export const interviewIdParamsSchema = z.object({
  interviewId: z.string().trim().min(1),
});

export const interviewResponseSchema = z.object({
  id: z.string(),
  user_id: z.string(),
  target_role: z.string(),
  experience_level: z.string(),
  questions: z.array(z.any()),
  answers: z.array(z.any()).default([]),
  feedback: z.any().nullable().optional(),
  status: z.string().optional(),
  model: z.string().optional(),
  created_at: z.string().optional(),
  completed_at: z.string().nullable().optional(),
});

// ── Career Mentor Chat ─────────────────────────────────────────────────────
export const mentorChatRequestSchema = z.object({
  message: z.string().trim().min(1).max(4000),
  conversation_id: z.string().trim().max(64).nullable().optional(),
});

export const mentorChatResponseSchema = z.object({
  conversation_id: z.string(),
  message: z.object({
    role: z.string(),
    content: z.string(),
    created_at: z.string(),
  }),
  model: z.string(),
  citations: z.array(citationRefSchema).default([]),
});

// ── RAG & Knowledge Base ───────────────────────────────────────────────────
export const ragDocumentUploadSchema = z.object({
  title: z.string().trim().min(1).max(200),
  content: z.string().trim().min(10),
  category: z.string().trim().default('job_description'),
  metadata: z.record(z.any()).optional(),
});

export const ragDocumentUploadResponseSchema = z.object({
  document_id: z.string(),
  title: z.string(),
  chunk_count: z.number().int().nonnegative(),
  message: z.string(),
});

export const ragDocumentIdParamsSchema = z.object({
  documentId: z.string().trim().min(1),
});

export const ragQueryRequestSchema = z.object({
  query: z.string().trim().min(2),
  top_k: z.coerce.number().int().min(1).max(10).default(5),
  category_filter: z.string().trim().nullable().optional(),
});

export const ragRetrievalResultSchema = z.object({
  query: z.string(),
  chunks: z.array(z.any()),
  total_retrieved: z.number().int().nonnegative(),
  status: z.enum(['grounded', 'weak', 'no_context']),
  retrieval_backend: z.enum(['atlas', 'memory']).optional(),
});

export const ragChatRequestSchema = z.object({
  message: z.string().trim().min(1).max(4000),
  top_k: z.coerce.number().int().min(1).max(10).default(5),
  document_ids: z.array(z.string()).nullable().optional(),
  allow_general_knowledge: z.boolean().default(false),
});

export const ragChatResponseSchema = z.object({
  reply: z.string(),
  answer: z.string().optional(),
  sources: z.array(z.any()).default([]),
  citations: z.array(citationRefSchema).default([]),
  retrieval_status: z.enum(['grounded', 'weak', 'no_context']),
  status: z.enum(['grounded', 'weak', 'no_context']).optional(),
  model_used: z.string(),
  used_general_knowledge: z.boolean().optional(),
});

export const ragKnowledgeBaseStatsSchema = z.object({
  total_documents: z.number().int(),
  total_chunks: z.number().int(),
  global_documents: z.number().int().optional(),
  global_chunks: z.number().int().optional(),
  user_documents: z.number().int(),
  user_chunks: z.number().int(),
  categories: z.record(z.number()),
  category_list: z.array(z.string()).optional(),
  chunks_by_category: z.record(z.number()),
  embedding_model: z.string().optional(),
  vector_dimension: z.number().int().optional(),
  retrieval_backend: z.string(),
  storage_mode: z.string().optional(),
  database_name: z.string().nullable().optional(),
  status: z.string(),
}).passthrough();
