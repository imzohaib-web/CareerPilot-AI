import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import type { InternalAxiosRequestConfig } from 'axios'

import {
  apiClient,
  registerTokenProvider,
  registerUnauthorizedHandler,
} from '../services/apiClient'
import * as profileService from '../services/profile'
import * as resumeService from '../services/resume'
import * as skillGapService from '../services/skillGap'
import * as roadmapService from '../services/roadmap'
import * as learningService from '../services/learning'
import * as chatService from '../services/chat'
import * as interviewService from '../services/interview'
import * as ragService from '../services/rag'
import * as progressService from '../services/progress'

describe('Hybrid Express API Migration — All Frontend Journeys', () => {
  const capturedRequests: Array<{
    method?: string
    url?: string
    baseURL?: string
    auth?: unknown
    contentType?: unknown
  }> = []

  let originalAdapter: typeof apiClient.defaults.adapter

  beforeEach(() => {
    capturedRequests.length = 0
    registerTokenProvider(async () => 'clerk-session-jwt-123')
    registerUnauthorizedHandler(null)

    originalAdapter = apiClient.defaults.adapter
    apiClient.defaults.adapter = async (config: InternalAxiosRequestConfig) => {
      capturedRequests.push({
        method: config.method?.toUpperCase(),
        url: config.url,
        baseURL: config.baseURL,
        auth: config.headers?.Authorization,
        contentType: config.headers?.['Content-Type'],
      })

      // Return minimal valid payloads for normalizers
      let data: unknown = { ok: true }
      if (config.url?.includes('/api/rag/knowledge-base/stats')) {
        data = {
          total_documents: 34,
          total_chunks: 200,
          global_documents: 34,
          global_chunks: 200,
          user_documents: 0,
          user_chunks: 0,
          categories: {},
          chunks_by_category: {},
          retrieval_backend: 'atlas',
          status: 'ready',
        }
      } else if (config.url?.includes('/api/rag/query')) {
        data = { query: 'test', chunks: [], total_retrieved: 0, status: 'no_context' }
      } else if (config.url?.includes('/api/rag/chat')) {
        data = {
          reply: 'Grounded reply',
          sources: [],
          citations: [],
          retrieval_status: 'grounded',
          model_used: 'qwen-plus',
        }
      } else if (config.url?.includes('/api/rag/documents') && config.method === 'get') {
        data = []
      } else if (config.url?.includes('/api/learning/calendar')) {
        data = {
          roadmap_id: 'rm-1',
          roadmap_title: 'Backend',
          roadmap_start_date: '2026-11-01',
          month: '2026-11',
          timezone: 'UTC',
          storage_mode: 'mongodb',
          days: [],
          missed_day_threshold: 3,
          active_missed_days: 0,
          missed_alert: null,
        }
      } else if (config.url?.includes('/api/alerts')) {
        data = { alerts: [], unread_count: 0 }
      }

      return {
        data,
        status: 200,
        statusText: 'OK',
        headers: {},
        config,
      }
    }
  })

  afterEach(() => {
    apiClient.defaults.adapter = originalAdapter
    registerTokenProvider(null)
    registerUnauthorizedHandler(null)
    vi.restoreAllMocks()
  })

  it('routes all 10 major user journeys through Express with Clerk JWT attached', async () => {
    // 1. Profile
    await profileService.fetchProfile()
    await profileService.createProfile({
      education: 'BS CS',
      university: 'FAST',
      experience_level: 'student',
      target_role: 'Backend Engineer',
      career_goal: 'Build APIs',
      skills: ['TypeScript'],
    })
    await profileService.updateProfile({
      education: 'BS CS',
      university: 'FAST',
      experience_level: 'student',
      target_role: 'Backend Engineer',
      career_goal: 'Build APIs',
      skills: ['TypeScript', 'Express'],
    })

    // 2. Resume Analyzer (PDF multipart upload + latest)
    const pdf = new File(['%PDF-1.4 mock'], 'resume.pdf', { type: 'application/pdf' })
    await resumeService.analyzeResume(pdf)
    await resumeService.fetchLatestResume()

    // 3. Skill Gap
    await skillGapService.analyzeSkillGap({
      resume_data: 'TypeScript Express',
      target_role: 'Backend Engineer',
      target_job_description: 'Express, MongoDB',
    })
    await skillGapService.fetchLatestSkillGap()

    // 4. Learning Roadmap
    await roadmapService.generateRoadmap({
      target_role: 'Backend Engineer',
      skill_gaps: ['MongoDB'],
      time_frame_weeks: 4,
      weekly_hours: 10,
    })
    await roadmapService.fetchLatestRoadmap()
    await roadmapService.toggleRoadmapTask('rm-1', 'task-1', true)

    // 5. Skill Assessments, Study Calendar & Learning Alerts
    await learningService.startSkillQuiz('rm-1', 'task-1')
    await learningService.submitSkillQuiz('assess-1', [
      { question_id: 'q-1', selected_option: 0 },
    ])
    await learningService.fetchStudyCalendar('2026-11', 'UTC')
    await learningService.updateStudyDay('2026-11-29', {
      completed: true,
      minutes: 30,
      note: 'Studied Express',
    })
    await learningService.updateStudyPreferences({
      missed_day_threshold: 3,
      timezone: 'UTC',
    })
    await learningService.fetchLearningAlerts()
    await learningService.markLearningAlertRead('alert-1')

    // 6. Career Mentor
    await chatService.sendMentorMessage('What next?')
    await chatService.fetchMentorHistory()

    // 7. Mock Interview
    await interviewService.startInterview({ target_role: 'Backend Engineer', focus_skills: ['Express'], question_count: 3 })
    await interviewService.submitInterview('int-1', {
      answers: [{ question_id: 'q-1', answer: 'REST uses HTTP.' }],
    })
    await interviewService.fetchLatestInterview()

    // 8. RAG Knowledge Base
    await ragService.uploadDocument({
      title: 'Rubric',
      content: 'Use connection pooling in MongoDB.',
      category: 'role_matrix',
    })
    await ragService.fetchDocuments()
    await ragService.queryKnowledgeBase({ query: 'pooling', top_k: 3 })
    await ragService.sendRagChat({ message: 'How to pool?', top_k: 3 })
    await ragService.fetchKnowledgeBaseStats()
    await ragService.deleteDocument('doc-1')

    // 9. Progress Dashboard
    await progressService.fetchDashboard()

    expect(capturedRequests.length).toBe(29)
    for (const req of capturedRequests) {
      expect(req.auth).toBe('Bearer clerk-session-jwt-123')
      expect(req.baseURL).not.toContain(':8000')
    }

    const pdfUpload = capturedRequests.find((r) => r.url === '/api/resume/analyze')
    expect(pdfUpload?.method).toBe('POST')
    expect(String(pdfUpload?.contentType)).toContain('multipart/form-data')
  })
})
