import { describe, it, expect, vi, beforeEach } from 'vitest'
import { render, screen, fireEvent, waitFor } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'

import {
  buildRankedFixes,
  buildScoreBreakdown,
  categorizeSkills,
  formatResumeDate,
  getScoreRating,
  selectTopStrengths,
} from '../utils/resumeInsights'
import type { ResumeAnalysisResponse } from '../types'
import { ResumeAnalyzerPage } from '../pages/ResumeAnalyzerPage'
import * as resumeService from '../services/resume'

vi.mock('../services/resume', () => ({
  fetchLatestResume: vi.fn(),
  analyzeResume: vi.fn(),
}))

const SAMPLE_RESPONSE: ResumeAnalysisResponse = {
  id: 'res-1',
  user_id: 'user-1',
  filename: 'Zohaib_Umer_Resume.pdf',
  extracted_text_length: 3420,
  analyzed_at: '2026-11-29T10:30:00Z',
  model: 'qwen3.7-plus',
  analysis: {
    score: 88,
    summary:
      'Strong early-career backend and AI engineering profile with practical FastAPI and React project experience.',
    strengths: [
      'Clear progression across backend and AI projects',
      'Relevant internship experience at Erudite',
      'Solid Python, FastAPI, and TypeScript stack',
      'Clean reverse-chronological education formatting',
    ],
    weaknesses: [
      'Missing phone number in contact header',
      'Erudite experience description is dense and lacks measurable metrics',
      'CGPA is not listed under education',
    ],
    missing_info: [
      'Phone number not found',
      'Quantifiable outcomes for Erudite internship',
    ],
    improvements: [
      'Add your phone number to the top contact block',
      'Break dense Erudite description into concise bullets with measurable achievements',
      'Consider adding CGPA if above 3.0',
    ],
    skills_detected: [
      'Python',
      'TypeScript',
      'JavaScript',
      'SQL',
      'FastAPI',
      'Node.js',
      'Express',
      'React',
      'Tailwind CSS',
      'PyTorch',
      'LangChain',
      'RAG',
      'PostgreSQL',
      'MongoDB',
      'Redis',
      'Docker',
      'GitHub Actions',
      'Git',
      'Pytest',
      'Playwright',
    ],
    sections: {
      education: [
        {
          institution: 'FAST NUCES',
          degree: 'BS',
          field_of_study: 'Computer Science',
          year: '2025',
        },
      ],
      experience: [
        {
          company: 'Erudite',
          role: 'Software Engineering Intern',
          duration: 'Jun 2025 – Aug 2025',
          description:
            'Built backend endpoints with FastAPI and integrated MongoDB queries for internal dashboards.',
        },
      ],
      projects: [
        {
          name: 'CareerPilot AI',
          description: 'Full-stack career readiness platform.',
          technologies: ['React', 'FastAPI', 'MongoDB'],
        },
      ],
      certifications: ['AWS Cloud Practitioner'],
    },
  },
}

describe('resumeInsights utilities', () => {
  it('formats dates as "29 Nov 2026"', () => {
    expect(formatResumeDate('2026-11-29T10:30:00Z')).toBe('29 Nov 2026')
  })

  it('uses qualified score wording without exaggerated guarantees', () => {
    const rating = getScoreRating(88)
    expect(rating.label).toBe('Strong foundation')
    expect(rating.description.toLowerCase()).not.toContain('ready for automated screening')
  })

  it('deduplicates repeated phone and Erudite feedback and classifies CGPA/density as optional', () => {
    const fixes = buildRankedFixes(SAMPLE_RESPONSE.analysis)

    const phoneFixes = fixes.filter((f) => f.issue.toLowerCase().includes('phone'))
    expect(phoneFixes).toHaveLength(1)
    expect(phoneFixes[0].severity).toBe('issue')
    expect(phoneFixes[0].suggestion.toLowerCase()).toContain('check whether')

    const cgpaFixes = fixes.filter((f) => f.issue.toLowerCase().includes('cgpa'))
    expect(cgpaFixes).toHaveLength(1)
    expect(cgpaFixes[0].severity).toBe('optional')

    const eruditeFixes = fixes.filter((f) =>
      f.location.toLowerCase().includes('erudite') || f.issue.toLowerCase().includes('erudite')
    )
    expect(eruditeFixes.length).toBeLessThanOrEqual(2)
  })

  it('caps strengths at 3 items', () => {
    const top = selectTopStrengths(SAMPLE_RESPONSE.analysis.strengths, 3)
    expect(top).toHaveLength(3)
  })

  it('categorizes skills into meaningful groups without dropping any', () => {
    const groups = categorizeSkills(SAMPLE_RESPONSE.analysis.skills_detected)
    expect(groups.length).toBeGreaterThan(2)
    const totalGrouped = groups.reduce((acc, g) => acc + g.skills.length, 0)
    expect(totalGrouped).toBe(SAMPLE_RESPONSE.analysis.skills_detected.length)
  })

  it('builds a score breakdown grounded in actual analysis fields', () => {
    const fixes = buildRankedFixes(SAMPLE_RESPONSE.analysis)
    const breakdown = buildScoreBreakdown(SAMPLE_RESPONSE, fixes)
    expect(breakdown.find((b) => b.label === 'Parsed sections')?.value).toBe('4 of 4')
    expect(breakdown.find((b) => b.label === 'Extracted skills')?.value).toBe('20')
  })
})

describe('ResumeAnalyzerPage', () => {
  beforeEach(() => {
    vi.clearAllMocks()
  })

  it('renders first-time upload state without model names or security claims', async () => {
    vi.mocked(resumeService.fetchLatestResume).mockResolvedValueOnce(null)

    render(
      <MemoryRouter>
        <ResumeAnalyzerPage />
      </MemoryRouter>
    )

    expect(await screen.findByRole('heading', { name: 'Resume' })).toBeInTheDocument()
    expect(screen.getByText(/Drop your PDF resume here/i)).toBeInTheDocument()
    expect(screen.queryByText(/Qwen/i)).not.toBeInTheDocument()
    expect(screen.queryByText(/securely/i)).not.toBeInTheDocument()
  })

  it('renders compact file row, score breakdown, ranked fixes, 3 strengths, grouped skills, and collapsed parsed content', async () => {
    vi.mocked(resumeService.fetchLatestResume).mockResolvedValueOnce(SAMPLE_RESPONSE)

    render(
      <MemoryRouter>
        <ResumeAnalyzerPage />
      </MemoryRouter>
    )

    expect(await screen.findByText('Zohaib_Umer_Resume.pdf')).toBeInTheDocument()
    expect(screen.getByText(/29 Nov 2026/)).toBeInTheDocument()
    expect(screen.getByRole('button', { name: /Replace resume/i })).toBeInTheDocument()

    // Score & no model name / no exaggerated claim
    expect(screen.getByText('88')).toBeInTheDocument()
    expect(screen.getByText('Strong foundation')).toBeInTheDocument()
    expect(screen.queryByText(/qwen3\.7-plus/i)).not.toBeInTheDocument()
    expect(screen.queryByText(/Ready for automated screening/i)).not.toBeInTheDocument()

    // Ranked fixes & Top 3 strengths
    expect(screen.getByRole('heading', { name: 'Ranked fixes' })).toBeInTheDocument()
    expect(screen.getByRole('heading', { name: 'Resume strengths' })).toBeInTheDocument()
    expect(screen.getByText('Top 3')).toBeInTheDocument()

    // Grouped skills
    expect(screen.getByRole('heading', { name: 'Extracted skills' })).toBeInTheDocument()
    expect(screen.getByText('Programming languages')).toBeInTheDocument()
    expect(screen.getByText('Backend & APIs')).toBeInTheDocument()

    // Parsed content collapsed by default, expands on click
    const toggle = screen.getByRole('button', { name: /Check what we read/i })
    expect(toggle).toHaveAttribute('aria-expanded', 'false')
    fireEvent.click(toggle)
    await waitFor(() => {
      expect(toggle).toHaveAttribute('aria-expanded', 'true')
      expect(screen.getByText('Software Engineering Intern')).toBeInTheDocument()
    })

    // Next step CTA
    expect(screen.getByRole('link', { name: /Run skill gap analysis/i })).toHaveAttribute(
      'href',
      '/skill-gap'
    )
  })
})
