import { beforeEach, describe, expect, it, vi } from 'vitest'
import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'

import * as learningService from '../services/learning'
import * as roadmapService from '../services/roadmap'
import { StudyCalendarPage } from '../pages/StudyCalendarPage'
import type { StudyCalendarResponse } from '../types'
import {
  calculateCurrentStreak,
  calculateWeeklyProgress,
  validateStudyMinutes,
} from '../utils/studyCalendarInsights'

vi.mock('../services/learning', () => ({
  fetchStudyCalendar: vi.fn(),
  updateStudyDay: vi.fn(),
  updateStudyPreferences: vi.fn(),
  fetchLearningAlerts: vi.fn(),
  markLearningAlertRead: vi.fn(),
}))

vi.mock('../services/roadmap', () => ({
  fetchLatestRoadmap: vi.fn(),
}))

function currentDayKey(): string {
  const today = new Date()
  return `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, '0')}-${String(
    today.getDate()
  ).padStart(2, '0')}`
}

const calendar: StudyCalendarResponse = {
  roadmap_id: 'roadmap-1',
  roadmap_title: 'Backend Engineer Roadmap',
  roadmap_start_date: currentDayKey(),
  month: '',
  timezone: 'UTC',
  storage_mode: 'mongodb',
  days: [],
  missed_day_threshold: 2,
  active_missed_days: 0,
  missed_alert: null,
}

describe('studyCalendarInsights utilities', () => {
  it('validates zero, negative, and unusually large durations', () => {
    expect(validateStudyMinutes('0').valid).toBe(false)
    expect(validateStudyMinutes('-15').valid).toBe(false)
    expect(validateStudyMinutes('2000').valid).toBe(false)
    expect(validateStudyMinutes('60')).toEqual({ valid: true, minutes: 60, error: null })
  })

  it('computes current streak and weekly progress accurately', () => {
    const today = currentDayKey()
    const streak = calculateCurrentStreak(
      [{ date: today, minutes: 90, note: '', updated_at: '' }],
      today,
      today
    )
    expect(streak).toBe(1)

    const weekly = calculateWeeklyProgress(
      [{ date: today, minutes: 90, note: '', updated_at: '' }],
      today,
      {
        id: 'rm-1',
        user_id: 'u-1',
        target_role: 'AI Engineer',
        time_frame_weeks: 8,
        weekly_hours: 10,
        completed_tasks: [],
        created_at: '',
        roadmap: {
          title: 'AI Engineer',
          target_role: 'AI Engineer',
          total_duration_weeks: 8,
          summary: '',
          phases: [],
        },
      }
    )
    expect(weekly.loggedHours).toBe(1.5)
    expect(weekly.goalHours).toBe(10)
    expect(weekly.percentage).toBe(15)
  })
})

describe('StudyCalendarPage', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    vi.mocked(learningService.fetchStudyCalendar).mockResolvedValue(calendar)
    vi.mocked(learningService.updateStudyDay).mockResolvedValue()
    vi.mocked(learningService.updateStudyPreferences).mockResolvedValue({
      missed_day_threshold: 3,
      timezone: 'UTC',
    })
    vi.mocked(learningService.fetchLearningAlerts).mockResolvedValue({
      alerts: [],
      unread_count: 0,
    })
    vi.mocked(roadmapService.fetchLatestRoadmap).mockResolvedValue(null)
  })

  it('logs a completed day with the selected minutes and note', async () => {
    render(
      <MemoryRouter>
        <StudyCalendarPage />
      </MemoryRouter>
    )

    await screen.findByText('Backend Engineer Roadmap')
    expect(screen.getByRole('heading', { name: 'Study calendar' })).toBeInTheDocument()
    expect(screen.getByText('Current streak')).toBeInTheDocument()

    fireEvent.change(screen.getByLabelText('Learning time (minutes)'), {
      target: { value: '45' },
    })
    fireEvent.change(screen.getByLabelText(/Note/), {
      target: { value: 'Read API documentation' },
    })
    fireEvent.click(screen.getByRole('button', { name: 'Mark day complete' }))

    await waitFor(() => {
      expect(learningService.updateStudyDay).toHaveBeenCalledWith(currentDayKey(), {
        completed: true,
        minutes: 45,
        note: 'Read API documentation',
      })
    })
  })

  it('rejects invalid zero or negative durations without calling updateStudyDay', async () => {
    render(
      <MemoryRouter>
        <StudyCalendarPage />
      </MemoryRouter>
    )

    await screen.findByText('Backend Engineer Roadmap')
    fireEvent.change(screen.getByLabelText('Learning time (minutes)'), {
      target: { value: '0' },
    })
    fireEvent.click(screen.getByRole('button', { name: 'Mark day complete' }))

    expect(await screen.findByText('Duration must be at least 1 minute.')).toBeInTheDocument()
    expect(learningService.updateStudyDay).not.toHaveBeenCalled()
  })

  it('saves a user-selected missed-day alert threshold', async () => {
    render(
      <MemoryRouter>
        <StudyCalendarPage />
      </MemoryRouter>
    )

    await screen.findByText('Backend Engineer Roadmap')
    fireEvent.change(screen.getByLabelText('Missed days before alert'), {
      target: { value: '3' },
    })

    await waitFor(() => {
      expect(learningService.updateStudyPreferences).toHaveBeenCalledWith(
        expect.objectContaining({ missed_day_threshold: 3 })
      )
    })
  })
})
