import { describe, it, expect, vi, beforeEach } from 'vitest'
import { render, screen, fireEvent, waitFor } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'

import {
  buildMatchBreakdown,
  formatRoleTitle,
  formatSkillGapDate,
  normalizeSecondPerson,
  reconcileSkillGaps,
} from '../utils/skillGapInsights'
import type { ResumeAnalysisResponse, SkillGapResponse } from '../types'
import { SkillGapPage } from '../pages/SkillGapPage'
import * as skillGapService from '../services/skillGap'
import * as resumeService from '../services/resume'
import * as profileService from '../services/profile'

vi.mock('../services/skillGap', () => ({
  fetchLatestSkillGap: vi.fn(),
  analyzeSkillGap: vi.fn(),
}))

vi.mock('../services/resume', () => ({
  fetchLatestResume: vi.fn(),
}))

vi.mock('../services/profile', () => ({
  fetchProfile: vi.fn(),
}))

const SAMPLE_RESUME: ResumeAnalysisResponse = {
  id: 'res-1',
  user_id: 'user-1',
  filename: 'Resume.pdf',
  extracted_text_length: 3000,
  analyzed_at: '2026-11-29T10:00:00Z',
  model: 'qwen3.7-plus',
  analysis: {
    score: 88,
    summary: 'Strong Python and FastAPI developer.',
    strengths: ['Backend APIs'],
    weaknesses: [],
    missing_info: [],
    improvements: [],
    skills_detected: ['Python', 'FastAPI', 'Docker', 'PostgreSQL'],
    sections: { education: [], experience: [], projects: [], certifications: [] },
  },
}

const SAMPLE_GAP: SkillGapResponse = {
  id: 'gap-1',
  user_id: 'user-1',
  target_role: 'Ai Engineer',
  target_job_description:
    'Looking for an AI Engineer with Python, FastAPI, PyTorch, Hugging Face, asyncio, and observability mindset.',
  created_at: '2026-11-29T12:00:00Z',
  analysis: {
    match_score: 65,
    summary: 'The candidate has strong Python and FastAPI foundations but lacks PyTorch and Hugging Face.',
    missing_technical_skills: ['PyTorch', 'Hugging Face', 'asyncio'],
    missing_soft_skills: ['Observability mindset'],
    required_proficiencies: [
      { area: 'Backend & APIs', skills: ['Python', 'FastAPI', 'asyncio'] },
      { area: 'AI & ML', skills: ['PyTorch', 'Hugging Face'] },
    ],
  },
  sources: [
    {
      id: 1,
      source_id: 'src-1',
      document_title: 'AI & ML Engineer Role Guide',
      section_title: 'Core Stack',
      scope: 'global',
      similarity: 0.89,
      snippet: 'Production AI engineers use Python, PyTorch, Hugging Face, and async services.',
    },
  ],
}

describe('skillGapInsights utilities', () => {
  it('fixes role casing and formats dates as "29 Nov 2026"', () => {
    expect(formatRoleTitle('Ai Engineer')).toBe('AI Engineer')
    expect(formatSkillGapDate('2026-11-29T12:00:00Z')).toBe('29 Nov 2026')
    expect(normalizeSecondPerson('The candidate built strong APIs.')).toBe('You built strong APIs.')
  })

  it('reconciles all skills including PyTorch, Hugging Face, asyncio and marks soft skills as not shown', () => {
    const items = reconcileSkillGaps(
      SAMPLE_GAP,
      SAMPLE_RESUME,
      'Skills: Python, FastAPI, Docker, PostgreSQL'
    )
    const names = items.map((i) => i.skill)
    expect(names).toContain('PyTorch')
    expect(names).toContain('Hugging Face')
    expect(names).toContain('asyncio')
    expect(names).toContain('Python')
    expect(names).toContain('FastAPI')
    expect(names).toContain('Observability mindset')

    const soft = items.find((i) => i.skill === 'Observability mindset')
    expect(soft?.status).toBe('not_shown')
    expect(soft?.evidence).toBe('Not shown in resume.')

    const breakdown = buildMatchBreakdown(65, items)
    expect(breakdown.matched).toBe(2) // Python, FastAPI
    expect(breakdown.missing).toBe(3) // PyTorch, Hugging Face, asyncio
    expect(breakdown.notShown).toBe(1) // Observability mindset
  })
})

describe('SkillGapPage', () => {
  beforeEach(() => {
    vi.clearAllMocks()
  })

  it('renders empty state with resume prefill banner and disabled explanation', async () => {
    vi.mocked(skillGapService.fetchLatestSkillGap).mockResolvedValueOnce(null)
    vi.mocked(resumeService.fetchLatestResume).mockResolvedValueOnce(SAMPLE_RESUME)
    vi.mocked(profileService.fetchProfile).mockResolvedValueOnce(null)

    render(
      <MemoryRouter>
        <SkillGapPage />
      </MemoryRouter>
    )

    expect(await screen.findByText('Skills filled from your latest resume')).toBeInTheDocument()
    expect(screen.getByText('Add a role and job description to run.')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: /Run gap analysis/i })).toBeDisabled()
  })

  it('renders compact context, 65% breakdown, unified ranked skill list, roadmap CTA, and requirement sources', async () => {
    vi.mocked(skillGapService.fetchLatestSkillGap).mockResolvedValueOnce(SAMPLE_GAP)
    vi.mocked(resumeService.fetchLatestResume).mockResolvedValueOnce(SAMPLE_RESUME)
    vi.mocked(profileService.fetchProfile).mockResolvedValueOnce(null)

    render(
      <MemoryRouter>
        <SkillGapPage />
      </MemoryRouter>
    )

    expect(await screen.findByText('AI Engineer')).toBeInTheDocument()
    expect(screen.getByText('29 Nov 2026')).toBeInTheDocument()
    expect(screen.getByText('65')).toBeInTheDocument()
    expect(screen.getByText('PyTorch')).toBeInTheDocument()
    expect(screen.getByText('Hugging Face')).toBeInTheDocument()
    expect(screen.getByText('asyncio')).toBeInTheDocument()
    expect(screen.getAllByText('Not shown in resume').length).toBeGreaterThan(0)
    expect(screen.getByRole('button', { name: /Generate roadmap/i })).toBeInTheDocument()
    expect(screen.getByText('Requirement sources')).toBeInTheDocument()
    expect(screen.queryByText(/Verified Role Matrix/i)).not.toBeInTheDocument()

    // Clicking Edit expands form with synced role and job description
    fireEvent.click(screen.getByRole('button', { name: /Edit/i }))
    await waitFor(() => {
      expect(screen.getByLabelText('Target role title')).toHaveValue('AI Engineer')
      expect(screen.getByLabelText('Target job description or requirements')).toHaveValue(
        SAMPLE_GAP.target_job_description
      )
    })
  })
})
