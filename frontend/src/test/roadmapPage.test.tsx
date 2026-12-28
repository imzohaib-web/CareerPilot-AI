import { describe, it, expect, vi, beforeEach } from 'vitest'
import { render, screen, fireEvent, waitFor } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'

import {
  deduplicateSources,
  findCurrentPhaseAndTask,
  getSliderPercent,
} from '../utils/roadmapInsights'
import type { RoadmapResponse, SkillGapResponse } from '../types'
import { RoadmapPage } from '../pages/RoadmapPage'
import * as roadmapService from '../services/roadmap'
import * as skillGapService from '../services/skillGap'
import * as profileService from '../services/profile'

vi.mock('../services/roadmap', () => ({
  fetchLatestRoadmap: vi.fn(),
  generateRoadmap: vi.fn(),
}))

vi.mock('../services/skillGap', () => ({
  fetchLatestSkillGap: vi.fn(),
}))

vi.mock('../services/profile', () => ({
  fetchProfile: vi.fn(),
}))

const SAMPLE_GAP: SkillGapResponse = {
  id: 'gap-1',
  user_id: 'user-1',
  target_role: 'Ai Engineer',
  target_job_description: 'Python, PyTorch, Hugging Face, asyncio',
  created_at: '2026-11-29T12:00:00Z',
  analysis: {
    match_score: 65,
    summary: 'Solid Python base.',
    missing_technical_skills: ['PyTorch', 'Hugging Face', 'asyncio'],
    missing_soft_skills: [],
    required_proficiencies: [],
  },
}

const SAMPLE_ROADMAP: RoadmapResponse = {
  id: 'rm-1',
  user_id: 'user-1',
  target_role: 'Ai Engineer',
  time_frame_weeks: 8,
  weekly_hours: 10,
  completed_tasks: [],
  created_at: '2026-11-29T12:30:00Z',
  roadmap: {
    title: 'AI Engineer Roadmap',
    target_role: 'Ai Engineer',
    total_duration_weeks: 8,
    summary: 'A phased plan to close PyTorch, Hugging Face, and async Python gaps.',
    phases: [
      {
        phase_number: 1,
        name: 'Phase 1: Async Python & PyTorch Foundations',
        duration_weeks: 4,
        focus: 'Core async services and tensor fundamentals',
        tasks: [
          {
            id: 'task-1',
            title: 'Build async FastAPI service with asyncio',
            skill: 'asyncio',
            description: 'Practice non-blocking endpoints and background tasks.',
            action: 'Implement an async worker queue.',
            resource: 'https://docs.python.org/3/library/asyncio.html',
            milestone: 'Async API passes concurrent load test',
            estimated_hours: 8,
            source_refs: ['Python asyncio docs'],
          },
        ],
      },
      {
        phase_number: 2,
        name: 'Phase 2: Hugging Face Transformers',
        duration_weeks: 4,
        focus: 'Fine-tuning and inference',
        tasks: [
          {
            id: 'task-2',
            title: 'Fine-tune a classifier with Hugging Face',
            skill: 'Hugging Face',
            description: 'Train and evaluate a transformer model.',
            action: 'Publish evaluation notebook.',
            resource: 'Hugging Face Course',
            milestone: 'Evaluation F1 >= 0.85',
            estimated_hours: 12,
            source_refs: ['Hugging Face Docs'],
          },
        ],
      },
    ],
  },
  sources: [
    {
      id: 1,
      source_id: 'src-1',
      document_title: 'AI & ML Engineer Role Guide',
      section_title: 'Core Stack',
      scope: 'global',
      similarity: 0.91,
      snippet: 'See https://pytorch.org/docs/ for tensor fundamentals.',
    },
    {
      id: 2,
      source_id: 'src-2',
      document_title: 'AI & ML Engineer Role Guide',
      section_title: 'Core Stack',
      scope: 'global',
      similarity: 0.88,
      snippet: 'Duplicate chunk that should be deduplicated.',
    },
  ],
}

describe('roadmapInsights utilities', () => {
  it('deduplicates identical document_title + section_title sources', () => {
    const deduped = deduplicateSources(SAMPLE_ROADMAP.sources)
    expect(deduped).toHaveLength(1)
  })

  it('calculates exact slider percentage offsets', () => {
    expect(getSliderPercent(5, 5, 40)).toBe(0)
    expect(getSliderPercent(40, 5, 40)).toBe(100)
    expect(Math.round(getSliderPercent(15, 5, 40))).toBe(29)
  })

  it('finds current phase and first uncompleted task', () => {
    const focus = findCurrentPhaseAndTask(SAMPLE_ROADMAP)
    expect(focus.currentPhaseNumber).toBe(1)
    expect(focus.currentTask?.id).toBe('task-1')
  })
})

describe('RoadmapPage', () => {
  beforeEach(() => {
    vi.clearAllMocks()
  })

  it('renders 0% empty progress bar, compact params, current task, collapsed upcoming phases, deduplicated sources, and focus areas', async () => {
    vi.mocked(roadmapService.fetchLatestRoadmap).mockResolvedValueOnce(SAMPLE_ROADMAP)
    vi.mocked(skillGapService.fetchLatestSkillGap).mockResolvedValueOnce(SAMPLE_GAP)
    vi.mocked(profileService.fetchProfile).mockResolvedValueOnce({
      id: 'p-1',
      user_id: 'user-1',
      education: 'BS CS',
      university: 'FAST',
      experience_level: 'early-career',
      target_role: 'AI Engineer',
      career_goal: 'AI Engineer',
      skills: ['Python'],
      created_at: '2026-11-01T00:00:00Z',
      updated_at: '2026-11-01T00:00:00Z',
    })

    render(
      <MemoryRouter>
        <RoadmapPage />
      </MemoryRouter>
    )

    expect(await screen.findByRole('heading', { name: 'Roadmap' })).toBeInTheDocument()
    expect(screen.getByText('AI Engineer')).toBeInTheDocument()
    expect(screen.getByText('Early career')).toBeInTheDocument()
    expect(screen.getByText('0%')).toBeInTheDocument()

    // 0% progress bar fill must be 0%
    const progressBar = screen.getByRole('progressbar', { name: 'Overall roadmap completion' })
    expect(progressBar.firstElementChild).toHaveStyle({ width: '0%' })

    // Compact params row
    expect(screen.getByText('8 weeks')).toBeInTheDocument()
    expect(screen.getByText('10 h/week')).toBeInTheDocument()

    // Phase 1 expanded, Phase 2 collapsed
    const phase1Btn = screen.getByRole('button', { name: /Phase 1: Async Python/i })
    const phase2Btn = screen.getByRole('button', { name: /Phase 2: Hugging Face/i })
    expect(phase1Btn).toHaveAttribute('aria-expanded', 'true')
    expect(phase2Btn).toHaveAttribute('aria-expanded', 'false')

    // Deduplicated learning sources (1 instead of 2) & no "Verified Learning Paths"
    expect(screen.getByText('Learning sources')).toBeInTheDocument()
    expect(screen.queryByText(/Verified Learning Paths/i)).not.toBeInTheDocument()

    // Focus areas populated from Skill Gap
    expect(screen.getByText('PyTorch')).toBeInTheDocument()
    expect(screen.getByText('Hugging Face')).toBeInTheDocument()
    expect(screen.getAllByText('asyncio').length).toBeGreaterThan(0)

    // Clicking Edit opens parameters with regeneration warning
    fireEvent.click(screen.getByRole('button', { name: /^Edit$/i }))
    await waitFor(() => {
      expect(screen.getByText(/Regenerating will replace your current roadmap/i)).toBeInTheDocument()
    })
  })
})
