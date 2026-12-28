import { describe, it, expect, vi, beforeEach } from 'vitest'
import { render, screen, fireEvent, waitFor } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'

import { splitActionsAndStrengths } from '../utils/interviewInsights'
import type { InterviewResponse } from '../types'
import { MockInterviewPage } from '../pages/MockInterviewPage'
import * as interviewService from '../services/interview'
import * as profileService from '../services/profile'
import * as skillGapService from '../services/skillGap'

vi.mock('../services/interview', () => ({
  fetchLatestInterview: vi.fn(),
  startInterview: vi.fn(),
  submitInterview: vi.fn(),
}))

vi.mock('../services/profile', () => ({
  fetchProfile: vi.fn(),
}))

vi.mock('../services/skillGap', () => ({
  fetchLatestSkillGap: vi.fn(),
}))

const SAMPLE_INTERVIEW: InterviewResponse = {
  id: 'int-1',
  user_id: 'user-1',
  target_role: 'Ai Engineer',
  experience_level: 'early-career',
  status: 'completed',
  created_at: '2026-11-29T10:00:00Z',
  completed_at: '2026-11-29T10:20:00Z',
  questions: [
    {
      id: 'q-1',
      question: 'Explain how JWT signing and verification work.',
      category: 'technical',
      hint: 'Compare symmetric and asymmetric algorithms.',
    },
  ],
  answers: [
    {
      question_id: 'q-1',
      answer: 'JWTs can be signed with HS256 using a shared secret or RS256 using a private key and verified with a public key.',
    },
  ],
  feedback: {
    overall_score: 88,
    summary: 'The candidate demonstrated clear understanding of authentication trade-offs.',
    recommended_actions: [
      'Continue demonstrating clear trade-off analysis in system design answers.',
      'Practice explaining token revocation strategies such as short TTLs and refresh rotation.',
    ],
    evaluations: [
      {
        question_id: 'q-1',
        score: 88,
        strengths: ['Clearly distinguished symmetric HS256 and asymmetric RS256.'],
        improvements: ['Mention token expiration and key rotation practices.'],
        ideal_answer:
          'Symmetric algorithms like HS256 sign and verify with a shared secret, whereas asymmetric algorithms like RS256 sign with a private key and verify with a public key.',
      },
    ],
    rubric_sources: [
      {
        id: 1,
        source_id: 'src-1',
        document_title: 'Backend Security Interview Rubric',
        section_title: 'Auth & Tokens',
        scope: 'global',
        similarity: 0.9,
        snippet: 'Evaluate distinction between symmetric and asymmetric signing.',
      },
    ],
  },
}

describe('interviewInsights utilities', () => {
  it('moves "Continue demonstrating..." statements into strengths and keeps concrete actions', () => {
    const res = splitActionsAndStrengths(
      SAMPLE_INTERVIEW.feedback!.recommended_actions,
      SAMPLE_INTERVIEW.feedback!.evaluations
    )
    expect(res.actions).toHaveLength(1)
    expect(res.actions[0]).toContain('Practice explaining token revocation')
    expect(res.strengths.some((s) => s.startsWith('Continue demonstrating'))).toBe(true)
  })
})

describe('MockInterviewPage', () => {
  beforeEach(() => {
    vi.clearAllMocks()
  })

  it('prefills role from profile, renders 2/3/4/5 question buttons, transparency notice, and disabled explanation', async () => {
    vi.mocked(interviewService.fetchLatestInterview).mockRejectedValueOnce(new Error('404'))
    vi.mocked(profileService.fetchProfile).mockResolvedValueOnce({
      id: 'p-1',
      user_id: 'user-1',
      education: 'BS CS',
      university: 'FAST',
      experience_level: 'student',
      target_role: 'Ai Engineer',
      career_goal: 'AI Engineer',
      skills: ['Python'],
      created_at: '2026-11-01T00:00:00Z',
      updated_at: '2026-11-01T00:00:00Z',
    })
    vi.mocked(skillGapService.fetchLatestSkillGap).mockResolvedValueOnce(null)

    render(
      <MemoryRouter>
        <MockInterviewPage />
      </MemoryRouter>
    )

    expect(await screen.findByRole('heading', { name: 'Mock interview' })).toBeInTheDocument()
    const roleInput = await screen.findByLabelText('Target role')
    expect(roleInput).toHaveValue('AI Engineer')
    expect(screen.getByText('Camera & microphone transparency')).toBeInTheDocument()

    // Question count buttons 2, 3, 4, 5
    expect(screen.getByRole('button', { name: '2' })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: '3' })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: '4' })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: '5' })).toBeInTheDocument()

    // Clearing role disables Start interview with explanation
    fireEvent.change(roleInput, { target: { value: '' } })
    expect(screen.getByText('Add a target role to start')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: /Start interview/i })).toBeDisabled()
  })

  it('renders factual results header, prominent answer, collapsed ideal outline, and practice again action', async () => {
    vi.mocked(interviewService.fetchLatestInterview).mockResolvedValueOnce(SAMPLE_INTERVIEW)
    vi.mocked(profileService.fetchProfile).mockResolvedValueOnce(null)
    vi.mocked(skillGapService.fetchLatestSkillGap).mockResolvedValueOnce(null)

    render(
      <MemoryRouter>
        <MockInterviewPage />
      </MemoryRouter>
    )

    expect((await screen.findAllByText(/88\/100/)).length).toBeGreaterThanOrEqual(1)
    expect(screen.getByText(/in this session/i)).toBeInTheDocument()
    expect(screen.queryByText(/Interview Ready/i)).not.toBeInTheDocument()
    expect(screen.queryByText(/Qwen/i)).not.toBeInTheDocument()
    expect(screen.queryByText(/The candidate/i)).not.toBeInTheDocument()

    expect(screen.getByRole('button', { name: /Practice this again/i })).toBeInTheDocument()
    expect(screen.getByText('Your answer')).toBeInTheDocument()
    expect(screen.getByText('Requirement sources')).toBeInTheDocument()

    // Ideal answer outline collapsed by default, expands on click
    const idealToggle = screen.getByRole('button', { name: /Ideal answer outline/i })
    expect(idealToggle).toHaveAttribute('aria-expanded', 'false')
    fireEvent.click(idealToggle)
    await waitFor(() => {
      expect(idealToggle).toHaveAttribute('aria-expanded', 'true')
      expect(screen.getByText(/Symmetric algorithms like HS256/i)).toBeInTheDocument()
    })
  })
})
