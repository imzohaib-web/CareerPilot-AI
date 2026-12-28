import { describe, expect, it } from 'vitest'
import {
  buildEvidenceSkillInventory,
  buildJourneyStages,
  getModuleCompletionMap,
  isInterviewCompleted,
  pluralize,
  summarizeLearningConsistency,
} from '../utils/dashboardStatus'
import { MOCK_FULL_DATA, MOCK_NEW_USER_DATA, MOCK_PARTIAL_DATA } from '../utils/dashboardMockData'

describe('dashboardStatus shared source of truth', () => {
  it('treats in-progress interview as not completed even if has_interview is true', () => {
    const dash = {
      ...MOCK_FULL_DATA.dashboard,
      interview: {
        has_interview: true,
        latest_score: 0,
        total_interviews: 1,
        target_role: 'Senior AI Engineer',
      },
    }
    const inProgressInterview = {
      ...MOCK_FULL_DATA.interview!,
      status: 'in_progress' as const,
      completed_at: null,
    }

    expect(isInterviewCompleted(dash, inProgressInterview)).toBe(false)
    const map = getModuleCompletionMap(dash, MOCK_FULL_DATA.roadmap, MOCK_FULL_DATA.skillGap, inProgressInterview)
    expect(map.interview).toBe('in_progress')
  })

  it('distinguishes not_started, in_progress, completed, and needs_attention in journey stages', () => {
    const partialStages = buildJourneyStages(
      MOCK_PARTIAL_DATA.dashboard,
      MOCK_PARTIAL_DATA.roadmap,
      MOCK_PARTIAL_DATA.skillGap,
      MOCK_PARTIAL_DATA.interview,
    )

    expect(partialStages.find((s) => s.key === 'profile')?.status).toBe('completed')
    expect(partialStages.find((s) => s.key === 'resume')?.status).toBe('needs_attention')
    expect(partialStages.find((s) => s.key === 'skillgap')?.status).toBe('completed')
    expect(partialStages.find((s) => s.key === 'roadmap')?.status).toBe('not_started')
    expect(partialStages.find((s) => s.key === 'interview')?.status).toBe('not_started')

    const newStages = buildJourneyStages(
      MOCK_NEW_USER_DATA.dashboard,
      null,
      null,
      null,
    )
    expect(newStages.every((s) => s.status === 'not_started')).toBe(true)
  })

  it('categorizes and deduplicates skills across verified, resume, and claimed tiers', () => {
    const skills = buildEvidenceSkillInventory(MOCK_FULL_DATA.dashboard)
    const python = skills.find((s) => s.name === 'Python')
    const ts = skills.find((s) => s.name === 'TypeScript')
    const rag = skills.find((s) => s.name === 'RAG')

    expect(python?.source).toBe('verified')
    expect(python?.score).toBe(92)
    expect(ts?.source).toBe('resume')
    expect(rag?.source).toBe('claimed')
    // No duplicates
    expect(new Set(skills.map((s) => s.name.toLowerCase())).size).toBe(skills.length)
  })

  it('formats singular and plural labels accurately', () => {
    expect(pluralize(1, 'task')).toBe('1 task')
    expect(pluralize(3, 'task')).toBe('3 tasks')
    expect(pluralize(0, 'day')).toBe('0 days')
    expect(pluralize(1, 'day')).toBe('1 day')
  })

  it('summarizes learning consistency accurately for empty and populated calendars', () => {
    expect(summarizeLearningConsistency(null).hasData).toBe(false)
    const summary = summarizeLearningConsistency({
      roadmap_id: 'r1',
      roadmap_title: 'Test',
      roadmap_start_date: '2026-10-01',
      month: '2026-10',
      timezone: 'UTC',
      storage_mode: 'mongodb',
      days: [
        { date: '2026-10-01', minutes: 45, note: 'RAG', updated_at: '2026-10-01T10:00:00Z' },
        { date: '2026-10-02', minutes: 0, note: '', updated_at: '2026-10-02T10:00:00Z' },
        { date: '2026-10-03', minutes: 30, note: 'Eval', updated_at: '2026-10-03T10:00:00Z' },
      ],
      missed_day_threshold: 1,
      active_missed_days: 0,
      missed_alert: null,
    })

    expect(summary.hasData).toBe(true)
    expect(summary.activeDays).toBe(2)
    expect(summary.totalMinutes).toBe(75)
  })
})
