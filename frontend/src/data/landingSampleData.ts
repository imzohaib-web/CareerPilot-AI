import { calculateReadiness, type ReadinessInputs, type ReadinessResult } from '../utils/readinessFormula'
import type { MockDashboardState } from '../utils/dashboardMockData'

export interface SampleRoleReport {
  id: string
  roleLabel: string
  candidateName: string
  experienceLabel: string
  inputs: ReadinessInputs
  readiness: ReadinessResult
  nextAction: {
    title: string
    reason: string
    estimate: string
  }
  pillarDetails: {
    profile: {
      summary: string
      items: string[]
    }
    resume: {
      summary: string
      items: string[]
    }
    roadmap: {
      summary: string
      items: string[]
    }
    interview: {
      summary: string
      items: string[]
    }
  }
}

function buildRoleReport(
  config: Omit<SampleRoleReport, 'readiness'>
): SampleRoleReport {
  return {
    ...config,
    readiness: calculateReadiness(config.inputs),
  }
}

export const SAMPLE_ROLE_REPORTS: SampleRoleReport[] = [
  buildRoleReport({
    id: 'backend',
    roleLabel: 'Backend Engineer',
    candidateName: 'Amina Tariq',
    experienceLabel: 'Final-year CS · Early-career',
    inputs: {
      profile: { has_profile: true, completeness: 90 },
      resume: { has_analysis: true, score: 74 },
      roadmap: { has_roadmap: true, completion_percentage: 60 },
      interview: { has_interview: true, latest_score: 72 },
    },
    nextAction: {
      title: 'Verify PostgreSQL indexing & query plan task',
      reason: 'Pass the 3-question skill check on your roadmap to move Backend indexing from gap to verified.',
      estimate: '~2h est.',
    },
    pillarDetails: {
      profile: {
        summary: 'Target role, education, and 7 baseline skills recorded.',
        items: ['Target: Backend Engineer', 'Baseline: Python, FastAPI, SQL, Git, Docker'],
      },
      resume: {
        summary: 'PDF read directly; 2 quantified bullet gaps flagged.',
        items: [
          'Detected: Python, FastAPI, REST APIs, PostgreSQL',
          'Missing: API latency numbers and error-handling metrics',
        ],
      },
      roadmap: {
        summary: '6 of 10 phased tasks verified through skill quizzes.',
        items: [
          'Verified: FastAPI dependency injection, JWT auth basics',
          'Pending check: PostgreSQL EXPLAIN ANALYZE & indexing',
        ],
      },
      interview: {
        summary: 'Evaluated on 3 technical & STAR behavioral questions.',
        items: [
          'Strong on REST design and database normalization',
          'Needs clearer measurable outcome in STAR Result step',
        ],
      },
    },
  }),
  buildRoleReport({
    id: 'fullstack',
    roleLabel: 'Full Stack Engineer',
    candidateName: 'Bilal Ahmed',
    experienceLabel: 'Fresh graduate · 0–1 yrs',
    inputs: {
      profile: { has_profile: true, completeness: 85 },
      resume: { has_analysis: true, score: 68 },
      roadmap: { has_roadmap: true, completion_percentage: 50 },
      interview: { has_interview: false, latest_score: 0 },
    },
    nextAction: {
      title: 'Complete a 3-question Mock Interview',
      reason: 'Your readiness score is provisional until Mock Interview (25% weight) has at least one evaluated session.',
      estimate: '~15m est.',
    },
    pillarDetails: {
      profile: {
        summary: 'Target role and React/Node baseline saved.',
        items: ['Target: Full Stack Engineer', 'Baseline: TypeScript, React, Node.js, SQL'],
      },
      resume: {
        summary: 'PDF parsed; project descriptions lack deployment and test scope.',
        items: [
          'Detected: React, TypeScript, Express, Tailwind CSS',
          'Missing: Automated testing and CI/CD workflow evidence',
        ],
      },
      roadmap: {
        summary: '4 of 8 tasks verified through 3-question assessments.',
        items: [
          'Verified: TypeScript strict narrowing, REST error boundaries',
          'Pending check: Docker multi-stage build & integration tests',
        ],
      },
      interview: {
        summary: 'No mock interview completed yet — score marked provisional.',
        items: ['Complete 1 session (text, voice, or camera preview) to unlock this 25% pillar'],
      },
    },
  }),
  buildRoleReport({
    id: 'ai-engineer',
    roleLabel: 'ML / AI Engineer',
    candidateName: 'Sara Khan',
    experienceLabel: 'Early-career · 1–2 yrs',
    inputs: {
      profile: { has_profile: true, completeness: 100 },
      resume: { has_analysis: true, score: 82 },
      roadmap: { has_roadmap: true, completion_percentage: 75 },
      interview: { has_interview: true, latest_score: 80 },
    },
    nextAction: {
      title: 'Verify RAG evaluation & retrieval threshold task',
      reason: 'Closes your final Phase 2 roadmap item and raises verified readiness.',
      estimate: '~3h est.',
    },
    pillarDetails: {
      profile: {
        summary: 'Complete profile with target role and 8 AI/backend skills.',
        items: ['Target: ML / AI Engineer', 'Baseline: Python, PyTorch, FastAPI, RAG, Vector Search'],
      },
      resume: {
        summary: 'Strong technical stack; needs retrieval precision metrics.',
        items: [
          'Detected: Python, FastAPI, Pydantic, Embedding pipelines',
          'Improvement: Add evaluation dataset size and failure-mode handling',
        ],
      },
      roadmap: {
        summary: '9 of 12 tasks verified via skill checks.',
        items: [
          'Verified: Structured JSON schema validation, hybrid BM25 + vector search',
          'Pending check: Retrieval threshold tuning & grounded citation checks',
        ],
      },
      interview: {
        summary: 'Evaluated on system design and STAR trade-off questions.',
        items: [
          'Clear explanation of retry/fallback behavior for LLM timeouts',
          'Could tighten latency vs. accuracy trade-off numbers',
        ],
      },
    },
  }),
]

export function formatPillarPoints(score: number, weight: number): string {
  return (score * weight).toFixed(1)
}

const AMINA_PROFILE = { has_profile: true, completeness: 90 } as const
const AMINA_RESUME = { has_analysis: true, score: 74 } as const
const AMINA_ROADMAP_BEFORE = { has_roadmap: true, completion_percentage: 60 } as const
const AMINA_ROADMAP_AFTER = { has_roadmap: true, completion_percentage: 75 } as const
const AMINA_INTERVIEW = { has_interview: true, latest_score: 72 } as const

export const AMINA_SCORE_STATES = {
  profileOnly: calculateReadiness({
    profile: AMINA_PROFILE,
    resume: { has_analysis: false, score: 0 },
  }),
  withResume: calculateReadiness({
    profile: AMINA_PROFILE,
    resume: AMINA_RESUME,
  }),
  threePillarsBeforeQuiz: calculateReadiness({
    profile: AMINA_PROFILE,
    resume: AMINA_RESUME,
    roadmap: AMINA_ROADMAP_BEFORE,
  }),
  threePillarsAfterQuiz: calculateReadiness({
    profile: AMINA_PROFILE,
    resume: AMINA_RESUME,
    roadmap: AMINA_ROADMAP_AFTER,
  }),
  allFourBeforeQuiz: calculateReadiness({
    profile: AMINA_PROFILE,
    resume: AMINA_RESUME,
    roadmap: AMINA_ROADMAP_BEFORE,
    interview: AMINA_INTERVIEW,
  }),
  allFourAfterQuiz: calculateReadiness({
    profile: AMINA_PROFILE,
    resume: AMINA_RESUME,
    roadmap: AMINA_ROADMAP_AFTER,
    interview: AMINA_INTERVIEW,
  }),
  pillarPoints: {
    profile: formatPillarPoints(90, 0.15),
    resume: formatPillarPoints(74, 0.30),
    roadmapBefore: formatPillarPoints(60, 0.30),
    roadmapAfter: formatPillarPoints(75, 0.30),
    interview: formatPillarPoints(72, 0.25),
  },
} as const

export interface JourneyStage {
  id: 'profile' | 'resume' | 'skill-gap' | 'roadmap' | 'interview'
  stepLabel: string
  title: string
  summary: string
  outputTitle: string
  outputDetail: string
  statusLabel: string
  statusKind: 'verified' | 'gap'
  scoreSnapshot: number
  pillarSummary: string
  deltaNote: string
}

export const JOURNEY_STAGES: JourneyStage[] = [
  {
    id: 'profile',
    stepLabel: 'Profile',
    title: 'Set your target role and baseline',
    summary:
      'Amina enters her degree, graduation timeline, and 7 current skills for a Backend Engineer role.',
    outputTitle: 'Profile completeness: 90% (15% weight)',
    outputDetail: 'Target role: Backend Engineer · Early-career · Python, FastAPI, SQL, Git, Docker',
    statusLabel: 'Recorded',
    statusKind: 'verified',
    scoreSnapshot: AMINA_SCORE_STATES.profileOnly.score,
    pillarSummary: `Profile ${AMINA_SCORE_STATES.pillarPoints.profile} pts`,
    deltaNote: '1 of 4 pillars · Profile recorded',
  },
  {
    id: 'resume',
    stepLabel: 'Resume',
    title: 'Extract what your PDF actually proves',
    summary:
      'We read her PDF directly and check it against entry-level Backend criteria—only skills present in the file count.',
    outputTitle: 'Resume ATS match: 74 / 100 (30% weight)',
    outputDetail: 'Flagged: "Developed REST APIs for a student portal" lacks endpoint count and latency measurements.',
    statusLabel: 'Needs 2 fixes',
    statusKind: 'gap',
    scoreSnapshot: AMINA_SCORE_STATES.withResume.score,
    pillarSummary: `Profile ${AMINA_SCORE_STATES.pillarPoints.profile} + Resume ${AMINA_SCORE_STATES.pillarPoints.resume} pts`,
    deltaNote: '2 of 4 pillars · +22.2 pts from Resume',
  },
  {
    id: 'skill-gap',
    stepLabel: 'Skill Gap',
    title: 'Compare against role rubrics and job descriptions',
    summary:
      'CareerPilot compares her profile and resume against the Backend Engineer rubric to separate strengths from missing skills.',
    outputTitle: '2 technical gaps, 1 communication gap identified',
    outputDetail: 'Missing: PostgreSQL query indexing, integration test coverage, measurable outcome framing.',
    statusLabel: 'Gaps mapped',
    statusKind: 'gap',
    scoreSnapshot: AMINA_SCORE_STATES.withResume.score,
    pillarSummary: `Profile ${AMINA_SCORE_STATES.pillarPoints.profile} + Resume ${AMINA_SCORE_STATES.pillarPoints.resume} pts`,
    deltaNote: '2 of 4 pillars · Gaps mapped to roadmap',
  },
  {
    id: 'roadmap',
    stepLabel: 'Roadmap',
    title: 'Prove each skill with a 3-question check',
    summary:
      'Each roadmap task unlocks a 3-question check (score 2 of 3 to verify) before marking the skill verified.',
    outputTitle: 'Roadmap completion: 60% → 75% when verified (30% weight)',
    outputDetail: 'Task: PostgreSQL EXPLAIN ANALYZE & composite indexing.',
    statusLabel: 'Quiz required',
    statusKind: 'gap',
    scoreSnapshot: AMINA_SCORE_STATES.threePillarsBeforeQuiz.score,
    pillarSummary: `Profile ${AMINA_SCORE_STATES.pillarPoints.profile} + Resume ${AMINA_SCORE_STATES.pillarPoints.resume} + Roadmap ${AMINA_SCORE_STATES.pillarPoints.roadmapBefore} pts`,
    deltaNote: '3 of 4 pillars · Interview adds 18.0 pts',
  },
  {
    id: 'interview',
    stepLabel: 'Mock Interview',
    title: 'Practise and inspect where your answer broke down',
    summary:
      'She completes 3 role-specific technical and STAR behavioral questions; camera and mic stay in the browser.',
    outputTitle: 'Mock interview score: 72 / 100 (25% weight)',
    outputDetail: 'Situation and Task were clear; Action lacked query-plan reasoning and Result lacked measured numbers.',
    statusLabel: 'Evaluated',
    statusKind: 'verified',
    scoreSnapshot: AMINA_SCORE_STATES.allFourBeforeQuiz.score,
    pillarSummary: `Profile ${AMINA_SCORE_STATES.pillarPoints.profile} + Resume ${AMINA_SCORE_STATES.pillarPoints.resume} + Roadmap ${AMINA_SCORE_STATES.pillarPoints.roadmapBefore} + Interview ${AMINA_SCORE_STATES.pillarPoints.interview} pts`,
    deltaNote: 'All 4 pillars · +18.0 pts from Interview',
  },
]

export const RESUME_PROOF = {
  before: 'Developed REST APIs for a student portal using Python and PostgreSQL.',
  after:
    'Built [number] FastAPI endpoints for the student portal, cutting p95 query time from [before] to [after].',
  note: 'Fill in only what you measured. Cited from Resume Analyzer improvement #1: replace generic verb phrases with measurable scope or latency.',
}

export const STAR_PROOF = {
  question: 'Tell me about a time you diagnosed a slow database query in your student portal.',
  breakdown: [
    { label: 'Situation', status: 'verified' as const, note: 'Clear context: student portal course-search endpoint timing out during registration.' },
    { label: 'Task', status: 'verified' as const, note: 'Owned root-cause investigation before release.' },
    { label: 'Action', status: 'gap' as const, note: 'Mentioned adding an index, but did not explain how EXPLAIN ANALYZE isolated the sequential scan.' },
    { label: 'Result', status: 'gap' as const, note: 'Stated "it got faster" without before/after latency or error-rate numbers.' },
  ],
}

export const MENTOR_CONVERSATION = {
  contextLabel: 'Grounded in Amina’s Backend Engineer profile, 74/100 resume, and Skill Gap',
  userMessage: 'Should I rewrite my student portal bullet first or start a mock interview?',
  assistantMessage:
    'Fix the student portal bullet first—it feeds both your Resume ATS score (30% weight) and your technical interview examples. Your current resume lists PostgreSQL, but your Skill Gap flagged missing indexing evidence. Add the query latency metric and test coverage you measured, then run a 3-question Backend mock interview focused on database trade-offs.',
  citations: ['Resume Analysis · #1', 'Skill Gap · Backend Rubric'],
}

export const FAQ_ITEMS = [
  {
    q: 'How is the Career Readiness score calculated?',
    a: 'It is a weighted sum of four modules: Career Profile (15%), Resume ATS Match (30%), Verified Roadmap Tasks (30%), and Mock Interview Score (25%). If any module is missing, your score is marked Provisional and shows which pillar is missing.',
  },
  {
    q: 'What does the Resume ATS score actually measure?',
    a: 'We read your uploaded PDF (up to 5 MB) and evaluate it against entry-level engineering criteria: clear section structure, role-relevant skills explicitly present in your text, quantified impact, and missing contact or project details. Treat it as a structured benchmark rather than a universal pass guarantee.',
  },
  {
    q: 'Does CareerPilot record my camera or microphone during Mock Interviews?',
    a: 'No. In Video & Voice mode, your camera preview stays strictly in your browser and voice dictation uses your browser’s Web Speech API. Audio and video are never recorded or uploaded—only your text answers, questions, and evaluation feedback are saved.',
  },
  {
    q: 'How do roadmap tasks become "verified"?',
    a: 'Checking off a roadmap task requires passing a 3-question skill check (score 2 of 3 to verify) rather than self-reporting.',
  },
  {
    q: 'Which roles are supported?',
    a: 'Built-in career rubrics cover Backend, Frontend, Full Stack, ML/AI, Data Analyst, Data Scientist, DevOps/Cloud, Mobile, and QA/SDET roles, with tailored guidance for university students, fresh graduates, and early-career engineers.',
  },
  {
    q: 'What happens to my data and how is AI used?',
    a: 'Your profile, extracted resume text, roadmap progress, and text interview answers are stored in our database so modules share context. Prompts are sent to Alibaba Cloud Model Studio to generate structured feedback. You can delete uploaded Knowledge Base documents anytime, or reach out via Contact for account data inquiries.',
  },
]

export const DEMO_ROLE_DASHBOARDS: Record<string, MockDashboardState> = {
  backend: {
    dashboard: {
      profile: {
        has_profile: true,
        completeness: 90,
        target_role: 'Backend Engineer',
        experience_level: 'early-career',
        career_goal: 'Build reliable backend APIs and data-backed services',
        skills_count: 7,
        skills: ['Python', 'FastAPI', 'PostgreSQL', 'REST APIs', 'Git', 'Docker', 'pytest'],
      },
      resume: {
        has_analysis: true,
        score: 74,
        skills_detected: ['Python', 'FastAPI', 'REST APIs', 'PostgreSQL'],
        skills_count: 4,
        improvements_count: 2,
        improvements: [
          'Rewrite student portal bullet with measured facts: "Built [number] FastAPI endpoints for the student portal, cutting p95 query time from [before] to [after]." Fill in only what you measured.',
          'Add PostgreSQL indexing and integration test evidence where implemented.',
        ],
        analyzed_at: '2026-12-20T14:30:00Z',
        total_analyses: 1,
      },
      roadmap: {
        has_roadmap: true,
        title: 'Backend Engineer Readiness Plan',
        target_role: 'Backend Engineer',
        total_tasks: 10,
        completed_tasks_count: 6,
        completion_percentage: 60,
      },
      interview: {
        has_interview: true,
        latest_score: 72,
        total_interviews: 1,
        target_role: 'Backend Engineer',
      },
      verified_skills: [
        { name: 'FastAPI', score: 85, verified_at: '2026-12-18T10:00:00Z' },
        { name: 'REST APIs', score: 80, verified_at: '2026-12-19T10:00:00Z' },
      ],
      readiness_score: AMINA_SCORE_STATES.allFourBeforeQuiz.score,
      overall_progress: AMINA_SCORE_STATES.allFourBeforeQuiz.score,
      next_steps: [
        {
          label: 'Verify PostgreSQL indexing & query plan task',
          action: '/roadmap?task=task-indexing',
          priority: 'high',
        },
        {
          label: 'Rewrite student portal resume bullet with measured latency',
          action: '/resume',
          priority: 'medium',
        },
        {
          label: 'Run Backend mock interview focused on STAR Result metrics',
          action: '/interview',
          priority: 'low',
        },
      ],
    },
    roadmap: {
      id: 'roadmap-demo-backend',
      user_id: 'demo-amina-tariq',
      target_role: 'Backend Engineer',
      time_frame_weeks: 4,
      weekly_hours: 8,
      completed_tasks: ['task-1', 'task-2', 'task-3', 'task-4', 'task-5', 'task-6'],
      created_at: '2026-12-15T10:00:00Z',
      roadmap: {
        title: 'Backend Engineer Readiness Plan',
        target_role: 'Backend Engineer',
        total_duration_weeks: 4,
        summary: 'Close PostgreSQL indexing, test coverage, and STAR result gaps for Backend Engineer.',
        phases: [
          {
            phase_number: 2,
            name: 'Database Indexing & Query Performance',
            duration_weeks: 1,
            focus: 'PostgreSQL EXPLAIN ANALYZE and composite index design',
            tasks: [
              {
                id: 'task-indexing',
                title: 'Verify PostgreSQL indexing & query plan task',
                skill: 'PostgreSQL Indexing',
                description: 'Inspect sequential scans with EXPLAIN ANALYZE and pass the 3-question check (score 2 of 3 to verify).',
                action: 'Complete 3-question verification check',
                resource: 'PostgreSQL Query Tuning Guide',
                milestone: 'Query Optimization',
                estimated_hours: 2,
              },
            ],
          },
        ],
      },
    },
    skillGap: {
      id: 'gap-demo-backend',
      user_id: 'demo-amina-tariq',
      target_role: 'Backend Engineer',
      target_job_description: 'Entry-level Backend Engineer building Python/FastAPI APIs and PostgreSQL services.',
      created_at: '2026-12-16T12:00:00Z',
      analysis: {
        summary: 'Strong Python and FastAPI fundamentals. Missing verified PostgreSQL indexing evidence and measured latency outcomes.',
        missing_technical_skills: ['PostgreSQL Indexing', 'Integration Test Coverage'],
        missing_soft_skills: ['STAR Result Quantification'],
        required_proficiencies: [],
        match_score: 74,
      },
    },
    interview: {
      id: 'int-demo-backend',
      user_id: 'demo-amina-tariq',
      target_role: 'Backend Engineer',
      experience_level: 'early-career',
      status: 'completed',
      created_at: '2026-12-21T09:15:00Z',
      completed_at: '2026-12-21T09:35:00Z',
      questions: [],
      answers: [],
    },
  },
  fullstack: {
    dashboard: {
      profile: {
        has_profile: true,
        completeness: 85,
        target_role: 'Full Stack Engineer',
        experience_level: 'early-career',
        career_goal: 'Ship full-stack TypeScript and Node.js web apps',
        skills_count: 4,
        skills: ['TypeScript', 'React', 'Node.js', 'SQL'],
      },
      resume: {
        has_analysis: true,
        score: 68,
        skills_detected: ['React', 'TypeScript', 'Express', 'Tailwind CSS'],
        skills_count: 4,
        improvements_count: 2,
        improvements: [
          'Add automated test and CI/CD workflow scope where you used them.',
          'Quantify API or frontend performance changes only where measured.',
        ],
        analyzed_at: '2026-12-20T14:30:00Z',
        total_analyses: 1,
      },
      roadmap: {
        has_roadmap: true,
        title: 'Full Stack Engineer Readiness Plan',
        target_role: 'Full Stack Engineer',
        total_tasks: 8,
        completed_tasks_count: 4,
        completion_percentage: 50,
      },
      interview: {
        has_interview: false,
        latest_score: 0,
        total_interviews: 0,
        target_role: 'Full Stack Engineer',
      },
      verified_skills: [
        { name: 'TypeScript', score: 82, verified_at: '2026-12-18T10:00:00Z' },
      ],
      readiness_score: SAMPLE_ROLE_REPORTS[1].readiness.score,
      overall_progress: SAMPLE_ROLE_REPORTS[1].readiness.score,
      next_steps: [
        {
          label: 'Complete a 3-question Mock Interview',
          action: '/interview',
          priority: 'high',
        },
      ],
    },
    roadmap: null,
    skillGap: {
      id: 'gap-demo-fullstack',
      user_id: 'demo-bilal-ahmed',
      target_role: 'Full Stack Engineer',
      target_job_description: 'Full Stack Engineer with React, TypeScript, and Node.js.',
      created_at: '2026-12-16T12:00:00Z',
      analysis: {
        summary: 'Provisional readiness — complete a mock interview to unlock the 25% interview pillar.',
        missing_technical_skills: ['Docker Multi-Stage Builds', 'Integration Testing'],
        missing_soft_skills: [],
        required_proficiencies: [],
        match_score: 68,
      },
    },
    interview: null,
  },
  'ai-engineer': {
    dashboard: {
      profile: {
        has_profile: true,
        completeness: 100,
        target_role: 'ML / AI Engineer',
        experience_level: 'early-career',
        career_goal: 'Build grounded RAG and evaluation pipelines',
        skills_count: 5,
        skills: ['Python', 'PyTorch', 'FastAPI', 'RAG', 'Vector Search'],
      },
      resume: {
        has_analysis: true,
        score: 82,
        skills_detected: ['Python', 'FastAPI', 'Pydantic', 'Embedding pipelines'],
        skills_count: 4,
        improvements_count: 1,
        improvements: [
          'Add evaluation dataset size and failure-mode handling where measured.',
        ],
        analyzed_at: '2026-12-20T14:30:00Z',
        total_analyses: 1,
      },
      roadmap: {
        has_roadmap: true,
        title: 'ML / AI Engineer Readiness Plan',
        target_role: 'ML / AI Engineer',
        total_tasks: 12,
        completed_tasks_count: 9,
        completion_percentage: 75,
      },
      interview: {
        has_interview: true,
        latest_score: 80,
        total_interviews: 1,
        target_role: 'ML / AI Engineer',
      },
      verified_skills: [
        { name: 'Structured JSON Validation', score: 90, verified_at: '2026-12-18T10:00:00Z' },
      ],
      readiness_score: SAMPLE_ROLE_REPORTS[2].readiness.score,
      overall_progress: SAMPLE_ROLE_REPORTS[2].readiness.score,
      next_steps: [
        {
          label: 'Verify RAG evaluation & retrieval threshold task',
          action: '/roadmap',
          priority: 'high',
        },
      ],
    },
    roadmap: null,
    skillGap: null,
    interview: null,
  },
}
