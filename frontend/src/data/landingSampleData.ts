import { calculateReadiness, type ReadinessInputs, type ReadinessResult } from '../utils/readinessFormula'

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
        summary: 'PDF parsed via PyMuPDF; 2 quantified bullet gaps flagged.',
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
  deltaNote: string
}

export const JOURNEY_STAGES: JourneyStage[] = [
  {
    id: 'profile',
    stepLabel: 'Profile',
    title: 'Set your target role and baseline',
    summary:
      'Amina enters her degree, graduation timeline, and 7 current skills for a Backend Engineer role. CareerPilot uses this as the baseline for every analysis.',
    outputTitle: 'Profile completeness: 90% (15% weight)',
    outputDetail: 'Target role: Backend Engineer · Early-career · Python, FastAPI, SQL, Git, Docker',
    statusLabel: 'Recorded',
    statusKind: 'verified',
    scoreSnapshot: 14,
    deltaNote: 'Provisional — 3 pillars remaining',
  },
  {
    id: 'resume',
    stepLabel: 'Resume',
    title: 'Extract what your PDF actually proves',
    summary:
      'Her PDF resume is parsed directly with PyMuPDF and checked against entry-level Backend ATS structure. No invented skills—only what appears in the file.',
    outputTitle: 'Resume ATS match: 74 / 100 (30% weight)',
    outputDetail: 'Flagged: "Built backend APIs" lacks endpoint latency, test coverage, and database scale.',
    statusLabel: 'Needs 2 fixes',
    statusKind: 'gap',
    scoreSnapshot: 36,
    deltaNote: '+22 pts from Resume analysis',
  },
  {
    id: 'skill-gap',
    stepLabel: 'Skill Gap',
    title: 'Compare against role rubrics and job descriptions',
    summary:
      'CareerPilot matches her profile and resume skills against the Backend Engineer rubric and target job description, separating verified strengths from missing competencies.',
    outputTitle: '2 technical gaps, 1 communication gap identified',
    outputDetail: 'Missing: PostgreSQL query indexing, CI/CD test pipelines, incident trade-off framing.',
    statusLabel: 'Gaps mapped',
    statusKind: 'gap',
    scoreSnapshot: 36,
    deltaNote: 'Feeds directly into Roadmap',
  },
  {
    id: 'roadmap',
    stepLabel: 'Roadmap',
    title: 'Prove each skill with a 3-question check',
    summary:
      'Instead of passive checklists, each roadmap task unlocks a server-validated 3-question quiz (passing score >= 2/3) before marking the skill verified.',
    outputTitle: 'Roadmap completion: 60% -> 75% when verified (30% weight)',
    outputDetail: 'Task: PostgreSQL EXPLAIN ANALYZE & composite indexing.',
    statusLabel: 'Quiz required',
    statusKind: 'gap',
    scoreSnapshot: 54,
    deltaNote: '+18 pts from verified tasks',
  },
  {
    id: 'interview',
    stepLabel: 'Mock Interview',
    title: 'Practise and inspect where your answer broke down',
    summary:
      'She completes 3 role-specific technical and STAR behavioral questions. Audio and video stay local in the browser; only text answers are evaluated.',
    outputTitle: 'Mock interview score: 72 / 100 (25% weight)',
    outputDetail: 'Situation and Task were clear; Action lacked database lock reasoning and Result lacked metrics.',
    statusLabel: 'Evaluated',
    statusKind: 'verified',
    scoreSnapshot: 72,
    deltaNote: '+18 pts · All 4 pillars scored',
  },
]

export const RESUME_PROOF = {
  before: 'Developed REST APIs for a student portal using Python and PostgreSQL.',
  after:
    'Built 6 FastAPI endpoints for a 1,200-user student portal; added composite PostgreSQL indexes and pytest integration checks, cutting p95 query time from 410 ms to 85 ms.',
  note: 'Cited from Resume Analyzer improvement #1: replace generic verb phrases with measurable throughput, latency, or test scope.',
}

export const STAR_PROOF = {
  question: 'Tell me about a time you diagnosed a slow database query or production bug.',
  breakdown: [
    { label: 'Situation', status: 'verified' as const, note: 'Clear context: checkout API timing out under load.' },
    { label: 'Task', status: 'verified' as const, note: 'Owned root-cause investigation before release.' },
    { label: 'Action', status: 'gap' as const, note: 'Mentioned adding an index, but did not explain how EXPLAIN ANALYZE isolated the sequential scan.' },
    { label: 'Result', status: 'gap' as const, note: 'Stated "it got faster" without before/after latency or error-rate numbers.' },
  ],
}

export const MENTOR_CONVERSATION = {
  contextLabel: 'Grounded in Amina’s Backend Engineer profile, 74/100 resume, and Skill Gap',
  userMessage: 'Should I rewrite my Capstone project bullet first or start a mock interview?',
  assistantMessage:
    'Fix the Capstone bullet first—it feeds both your Resume ATS score (30% weight) and your technical interview examples. Your current resume lists PostgreSQL, but your Skill Gap flagged missing indexing evidence. Add the query latency metric and test coverage you built, then run a 3-question Backend mock interview focused on database trade-offs.',
  citations: ['Resume Analysis · #1', 'Skill Gap · Backend Rubric'],
}

export const FAQ_ITEMS = [
  {
    q: 'How is the Career Readiness score calculated?',
    a: 'It is a transparent weighted sum of four modules: Career Profile (15%), Resume ATS Match (30%), Verified Roadmap Tasks (30%), and Mock Interview Score (25%). If any module has not been completed yet, the dashboard marks your score as Provisional and shows exactly which module is missing.',
  },
  {
    q: 'What does the Resume ATS score actually measure?',
    a: 'Your uploaded PDF (up to 5 MB) is parsed with PyMuPDF and evaluated against entry-level engineering ATS criteria: clear section structure, role-relevant skills explicitly present in your text, quantified impact, and missing contact or project details. Because employer ATS tools vary, treat it as a structured benchmark rather than a universal pass guarantee.',
  },
  {
    q: 'Does CareerPilot record my camera or microphone during Mock Interviews?',
    a: 'No. In Video & Voice mode, your camera preview stays strictly in your browser and voice dictation uses your browser’s Web Speech API. Audio and video are never recorded or uploaded—only your text answers, questions, and evaluation feedback are saved.',
  },
  {
    q: 'How do roadmap tasks become "verified"?',
    a: 'Checking off a roadmap task requires passing a 3-question skill assessment (at least 2 of 3 correct, validated on the server) rather than self-reporting.',
  },
  {
    q: 'Which roles are supported?',
    a: 'Built-in career rubrics cover Backend, Frontend, Full Stack, ML/AI, Data Analyst, Data Scientist, DevOps/Cloud, Mobile, and QA/SDET roles, with tailored guidance for university students, fresh graduates, and early-career engineers.',
  },
  {
    q: 'What happens to my data and how is AI used?',
    a: 'Your profile, extracted resume text, roadmap progress, and text interview answers are stored in our database so modules share context. Prompts are sent to Alibaba Cloud Model Studio (Qwen) to generate structured feedback. You can delete uploaded Knowledge Base documents anytime, or reach out via Contact for account data inquiries.',
  },
]
