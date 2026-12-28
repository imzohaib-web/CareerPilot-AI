import { useCallback, useEffect, useMemo, useState } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router-dom'
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion'
import {
  ArrowRight,
  CalendarDays,
  Check,
  ChevronDown,
  CircleAlert,
  Clock,
  ExternalLink,
  FileText,
  HelpCircle,
  Map,
  RefreshCw,
  Target,
  User,
  Video,
} from 'lucide-react'

import { useToast } from '../context/ToastContext'
import { describeApiError } from '../services/apiClient'
import * as progressService from '../services/progress'
import * as roadmapService from '../services/roadmap'
import * as skillGapService from '../services/skillGap'
import * as interviewService from '../services/interview'
import * as learningService from '../services/learning'
import type {
  DashboardResponse,
  RoadmapResponse,
  SkillGapResponse,
  InterviewResponse,
  RoadmapTask,
  StudyCalendarResponse,
} from '../types'
import { getProgressTier } from '../utils/formatters'
import { calculateReadiness } from '../utils/readinessFormula'
import {
  buildEvidenceSkillInventory,
  buildJourneyStages,
  isInterviewCompleted,
  pluralize,
  summarizeLearningConsistency,
} from '../utils/dashboardStatus'
import {
  MOCK_FULL_DATA,
  MOCK_PARTIAL_DATA,
  MOCK_NEW_USER_DATA,
  type MockDashboardState,
} from '../utils/dashboardMockData'
import { Badge } from '../components/ui/Badge'
import { Button } from '../components/ui/Button'
import { Card } from '../components/ui/Card'
import { ProgressBar } from '../components/ui/ProgressBar'
import { Tooltip } from '../components/ui/Tooltip'
import { Drawer } from '../components/ui/Modal'
import { EmptyState } from '../components/ui/EmptyState'
import { Skeleton } from '../components/ui/Skeleton'

// ── Custom Count-Up Hook ──────────────────────────────────────────────────

function useCountUp(target: number, durationMs: number = 800): number {
  const [count, setCount] = useState(() => {
    if (
      typeof window !== 'undefined' &&
      typeof window.matchMedia === 'function' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches
    ) {
      return target
    }
    return 0
  })

  useEffect(() => {
    if (
      typeof window !== 'undefined' &&
      typeof window.matchMedia === 'function' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches
    ) {
      return
    }

    let startTimestamp: number | null = null
    let rafId: number

    const step = (timestamp: number) => {
      if (!startTimestamp) startTimestamp = timestamp
      const elapsed = timestamp - startTimestamp
      const progress = Math.min(elapsed / durationMs, 1)
      // Ease out cubic
      const eased = 1 - Math.pow(1 - progress, 3)
      setCount(Math.round(eased * target))

      if (progress < 1) {
        rafId = requestAnimationFrame(step)
      }
    }

    rafId = requestAnimationFrame(step)
    return () => cancelAnimationFrame(rafId)
  }, [target, durationMs])

  return count
}

// ── Main Dashboard Component ──────────────────────────────────────────────

export function ProgressDashboardPage({
  isDemo = false,
  demoData,
}: {
  isDemo?: boolean
  demoData?: MockDashboardState
} = {}) {
  const navigate = useNavigate()
  const { showToast } = useToast()
  const shouldReduceMotion = useReducedMotion()

  // State
  const [dashboard, setDashboard] = useState<DashboardResponse | null>(null)
  const [roadmap, setRoadmap] = useState<RoadmapResponse | null>(null)
  const [skillGap, setSkillGap] = useState<SkillGapResponse | null>(null)
  const [interview, setInterview] = useState<InterviewResponse | null>(null)
  const [studyCalendar, setStudyCalendar] = useState<StudyCalendarResponse | null>(null)

  const [isLoading, setIsLoading] = useState(true)
  const [isRefreshing, setIsRefreshing] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [isDrawerOpen, setIsDrawerOpen] = useState(false)
  const [showFutureFeatures, setShowFutureFeatures] = useState(false)
  const [journeyExpanded, setJourneyExpanded] = useState(false)
  const [demoPromptTarget, setDemoPromptTarget] = useState<string | null>(null)

  const [searchParams] = useSearchParams()
  const demoMode = isDemo
    ? 'full'
    : import.meta.env.DEV
      ? searchParams.get('demo') // 'full' | 'partial' | 'new-user' | 'error' | null
      : null

  // Fetch all dashboard data concurrently with graceful partial failure
  const loadDashboardData = useCallback(async (isRefresh = false) => {
    if (isDemo) {
      return
    }
    if (isRefresh) {
      setIsRefreshing(true)
    } else {
      setIsLoading(true)
    }
    setError(null)

    try {
      const currentMonth = new Date().toISOString().slice(0, 7)
      const currentTimezone = Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC'

      const [dashRes, roadRes, gapRes, intRes, calRes] = await Promise.allSettled([
        progressService.fetchDashboard(),
        roadmapService.fetchLatestRoadmap(),
        skillGapService.fetchLatestSkillGap(),
        interviewService.fetchLatestInterview(),
        learningService.fetchStudyCalendar(currentMonth, currentTimezone),
      ])

      if (dashRes.status === 'fulfilled') {
        setDashboard(dashRes.value)
      } else {
        throw dashRes.reason
      }

      setRoadmap(roadRes.status === 'fulfilled' ? roadRes.value : null)
      setSkillGap(gapRes.status === 'fulfilled' ? gapRes.value : null)
      setInterview(intRes.status === 'fulfilled' ? intRes.value : null)
      setStudyCalendar(calRes.status === 'fulfilled' ? calRes.value : null)
    } catch (err) {
      setError(describeApiError(err).message)
    } finally {
      setIsLoading(false)
      setIsRefreshing(false)
    }
  }, [])

  const applyMockState = useCallback((type: 'full' | 'partial' | 'new-user' | 'error' | 'live') => {
    if (type === 'error') {
      setError('Unable to load dashboard: Simulated API connection failure (500).')
      setDashboard(null)
      return
    }
    if (type === 'full') {
      const source = isDemo && demoData ? demoData : MOCK_FULL_DATA
      setError(null)
      setDashboard(source.dashboard)
      setRoadmap(source.roadmap)
      setSkillGap(source.skillGap)
      setInterview(source.interview)
      setStudyCalendar(null)
      return
    }
    if (type === 'partial') {
      setError(null)
      setDashboard(MOCK_PARTIAL_DATA.dashboard)
      setRoadmap(MOCK_PARTIAL_DATA.roadmap)
      setSkillGap(MOCK_PARTIAL_DATA.skillGap)
      setInterview(MOCK_PARTIAL_DATA.interview)
      setStudyCalendar(null)
      return
    }
    if (type === 'new-user') {
      setError(null)
      setDashboard(MOCK_NEW_USER_DATA.dashboard)
      setRoadmap(MOCK_NEW_USER_DATA.roadmap)
      setSkillGap(MOCK_NEW_USER_DATA.skillGap)
      setInterview(MOCK_NEW_USER_DATA.interview)
      setStudyCalendar(null)
      return
    }
    loadDashboardData()
  }, [loadDashboardData, isDemo, demoData])

  useEffect(() => {
    if (demoMode === 'full') {
      applyMockState('full')
      setIsLoading(false)
    } else if (demoMode === 'partial') {
      applyMockState('partial')
      setIsLoading(false)
    } else if (demoMode === 'new-user') {
      applyMockState('new-user')
      setIsLoading(false)
    } else if (demoMode === 'error') {
      applyMockState('error')
      setIsLoading(false)
    } else {
      loadDashboardData()
    }
  }, [demoMode, applyMockState, loadDashboardData])

  // ── 1. Workspace Context & Profile Details ───────────────────────────────
  const targetRole = useMemo(() => {
    return dashboard?.profile.target_role || roadmap?.target_role || ''
  }, [dashboard?.profile.target_role, roadmap?.target_role])

  const isNewUser = useMemo(() => {
    if (!dashboard) return false
    return (
      !dashboard.profile.has_profile &&
      !dashboard.resume.has_analysis &&
      !roadmap?.roadmap &&
      !skillGap?.analysis
    )
  }, [dashboard, roadmap, skillGap])

  // ── 2. Weighted Readiness Calculation ────────────────────────────────────
  const readiness = useMemo(() => {
    if (!dashboard) {
      return {
        score: 0,
        isProvisional: true,
        missingModules: ['Profile', 'Resume ATS', 'Roadmap', 'Mock Interview'],
        provisionalReason: 'Loading progress metrics...',
        breakdown: {
          profile: { score: 0, weight: 0.15, contribution: 0, isCompleted: false, label: 'Career Profile' },
          resume: { score: 0, weight: 0.3, contribution: 0, isCompleted: false, label: 'Resume ATS' },
          roadmap: { score: 0, weight: 0.3, contribution: 0, isCompleted: false, label: 'Roadmap Tasks' },
          interview: { score: 0, weight: 0.25, contribution: 0, isCompleted: false, label: 'Mock Interview' },
        },
      }
    }

    return calculateReadiness({
      profile: {
        has_profile: dashboard.profile.has_profile,
        completeness: dashboard.profile.completeness,
      },
      resume: {
        has_analysis: dashboard.resume.has_analysis,
        score: dashboard.resume.score,
      },
      roadmap: dashboard.roadmap
        ? {
            has_roadmap: dashboard.roadmap.has_roadmap,
            completion_percentage: dashboard.roadmap.completion_percentage,
          }
        : null,
      interview: dashboard.interview
        ? {
            has_interview: dashboard.interview.has_interview,
            latest_score: dashboard.interview.latest_score,
          }
        : null,
    })
  }, [dashboard])

  const allSkills = useMemo(() => buildEvidenceSkillInventory(dashboard), [dashboard])

  const learningSummary = useMemo(
    () => summarizeLearningConsistency(studyCalendar),
    [studyCalendar],
  )

  const animatedScore = useCountUp(readiness.score, 800)

  // ── 3. Active Phase & Weekly Tasks (Used for both Next Action & Weekly Focus)
  const activePhase = useMemo(() => {
    if (!roadmap?.roadmap?.phases?.length) return null
    return (
      roadmap.roadmap.phases.find((phase) =>
        phase.tasks.some((t) => !roadmap.completed_tasks.includes(t.id))
      ) || roadmap.roadmap.phases[0]
    )
  }, [roadmap])

  const nextUncompletedTask = useMemo(() => {
    if (!activePhase || !roadmap) return null
    return activePhase.tasks.find((t) => !roadmap.completed_tasks.includes(t.id)) ?? null
  }, [activePhase, roadmap])

  // ── 4. Next Best Action (Single Primary Hero CTA, supported estimates only)
  const heroAction = useMemo(() => {
    const roadmapEstimate =
      nextUncompletedTask && nextUncompletedTask.estimated_hours > 0
        ? `~${nextUncompletedTask.estimated_hours}h est.`
        : null

    if (dashboard?.next_steps && dashboard.next_steps.length > 0) {
      const top = dashboard.next_steps[0]
      let why = 'Complete this step to strengthen your verified readiness evidence.'
      let cta = 'Continue'
      let time: string | null = null

      if (top.action.includes('profile')) {
        why = 'Establish your target role and baseline skills so analysis and interviews align with your goal.'
        cta = 'Update profile'
      } else if (top.action.includes('resume')) {
        why = 'Uncover keyword gaps and ATS formatting issues before applying to target roles.'
        cta = 'Analyze resume'
      } else if (top.action.includes('gap') || top.action.includes('skill')) {
        why = 'Identify missing technical and soft competencies against your target role.'
        cta = 'Run gap analysis'
      } else if (top.action.includes('roadmap')) {
        why = nextUncompletedTask
          ? `Pass the ${nextUncompletedTask.skill || 'skill'} assessment to verify this open roadmap task.`
          : 'Verify weekly roadmap tasks through skill assessments to build proven readiness.'
        cta = nextUncompletedTask ? 'Verify task' : 'Open roadmap'
        time = roadmapEstimate
      } else if (top.action.includes('interview')) {
        why = 'Validate your technical depth and STAR responses with live AI evaluation.'
        cta = 'Start interview'
      } else if (top.action.includes('mentor')) {
        why = 'Consult the AI career mentor on interview strategy or role positioning.'
        cta = 'Open mentor'
      }

      const resolvedAction =
        top.action.includes('roadmap') && nextUncompletedTask && !top.action.includes('task=')
          ? `/roadmap?task=${encodeURIComponent(nextUncompletedTask.id)}`
          : top.action

      let pointGain: string | null = null
      if (
        top.action.includes('roadmap') &&
        dashboard.roadmap?.has_roadmap &&
        dashboard.roadmap.total_tasks > 0
      ) {
        const pts = (30 / dashboard.roadmap.total_tasks)
        pointGain = `+${Number.isInteger(pts) ? pts : pts.toFixed(1)} readiness pts`
      }

      return {
        label: top.label,
        action: resolvedAction,
        priority: top.priority,
        why,
        cta,
        time,
        pointGain,
      }
    }

    if (!dashboard?.profile.has_profile) {
      return {
        label: 'Create your career profile',
        action: '/profile',
        priority: 'high' as const,
        why: 'Define your target role and baseline skills so all modules tailor to your goal.',
        cta: 'Set profile',
        time: null,
        pointGain: null,
      }
    }
    if (!dashboard?.resume.has_analysis) {
      return {
        label: 'Analyze your resume',
        action: '/resume',
        priority: 'high' as const,
        why: 'Get an ATS alignment score and detect missing competencies for your target role.',
        cta: 'Upload resume',
        time: null,
        pointGain: null,
      }
    }
    if (!roadmap?.roadmap) {
      return {
        label: 'Generate learning roadmap',
        action: '/roadmap',
        priority: 'high' as const,
        why: 'Build a phased weekly plan to close identified skill gaps.',
        cta: 'Create roadmap',
        time: null,
        pointGain: null,
      }
    }
    if (!isInterviewCompleted(dashboard, interview)) {
      return {
        label: 'Complete a mock interview',
        action: '/interview',
        priority: 'medium' as const,
        why: 'Validate your technical depth and communication with structured rubric scoring.',
        cta: 'Start interview',
        time: null,
        pointGain: null,
      }
    }

    return {
      label: 'Review strategy with AI mentor',
      action: '/mentor',
      priority: 'low' as const,
      why: 'Refine your portfolio, negotiation approach, and next career milestones.',
      cta: 'Open mentor',
      time: null,
      pointGain: null,
    }
  }, [dashboard, roadmap, interview, nextUncompletedTask])

  // ── 5. Journey Stages (Shared Source of Truth, 5 Concrete Stages) ────────
  const journeySteps = useMemo(() => {
    return buildJourneyStages(dashboard, roadmap, skillGap, interview)
  }, [dashboard, roadmap, skillGap, interview])

  const completedStepsCount = useMemo(() => {
    return journeySteps.filter((s) => s.status === 'completed').length
  }, [journeySteps])

  // ── 6. This Week Panel (Roadmap) ─────────────────────────────────────────
  const thisWeekTasks = useMemo(() => {
    if (!activePhase || !roadmap) return []
    const incomplete = activePhase.tasks.filter((t) => !roadmap.completed_tasks.includes(t.id))
    const complete = activePhase.tasks.filter((t) => roadmap.completed_tasks.includes(t.id))
    return [...incomplete, ...complete].slice(0, 4)
  }, [activePhase, roadmap])

  const weekCompletedCount = useMemo(() => {
    if (!roadmap || !thisWeekTasks.length) return 0
    return thisWeekTasks.filter((t) => roadmap.completed_tasks.includes(t.id)).length
  }, [roadmap, thisWeekTasks])

  const weekProgressPercent = useMemo(() => {
    if (!thisWeekTasks.length) return 0
    return Math.round((weekCompletedCount / thisWeekTasks.length) * 100)
  }, [weekCompletedCount, thisWeekTasks.length])

  // Skill verification navigation & task handler
  const handleToggleTask = async (task: RoadmapTask) => {
    if (isDemo) {
      setDemoPromptTarget(task.title)
      return
    }
    if (!roadmap) return
    const isCompleted = roadmap.completed_tasks.includes(task.id)
    if (isCompleted) {
      showToast({
        variant: 'info',
        title: 'Skill Verified',
        message: 'This task has been verified through a passed skill assessment.',
      })
      return
    }
    showToast({
      variant: 'info',
      title: 'Skill Assessment Required',
      message: 'Pass the roadmap skill assessment to complete this task.',
    })
    navigate(`/roadmap?task=${encodeURIComponent(task.id)}`)
  }

  // ── 6. Skills Snapshot (Ranked Top 5 Missing Skills with Evidence-Based Reason)
  const topMissingSkills = useMemo(() => {
    if (!skillGap?.analysis) return []
    const hasResume = Boolean(dashboard?.resume?.has_analysis)
    const hasProfile = Boolean(dashboard?.profile?.has_profile)
    const resumeSet = new Set(
      (dashboard?.resume?.skills_detected ?? []).map((s) => s.trim().toLowerCase()),
    )
    const profileSet = new Set(
      (dashboard?.profile?.skills ?? []).map((s) => s.trim().toLowerCase()),
    )

    const evidenceReason = (skillName: string): string | null => {
      const key = skillName.trim().toLowerCase()
      if (hasResume && !resumeSet.has(key)) {
        return 'Missing from uploaded resume'
      }
      if (hasProfile && !profileSet.has(key)) {
        return 'Not listed in profile'
      }
      return null
    }

    const tech = (skillGap.analysis.missing_technical_skills || []).map((name) => ({
      name,
      category: 'technical' as const,
      reason: evidenceReason(name),
    }))
    const soft = (skillGap.analysis.missing_soft_skills || []).map((name) => ({
      name,
      category: 'soft' as const,
      reason: evidenceReason(name),
    }))
    return [...tech, ...soft].slice(0, 5).map((item, idx) => ({
      ...item,
      rank: idx + 1,
    }))
  }, [skillGap, dashboard])

  // ── 7. Resume Summary Improvements ───────────────────────────────────────
  const resumeImprovements = useMemo(() => {
    if (!dashboard?.resume?.improvements) return []
    return dashboard.resume.improvements.slice(0, 2)
  }, [dashboard])

  // ── 8. Recent Milestones (Chronological, accurate status & pluralization) ─
  const recentActivities = useMemo(() => {
    const list: Array<{
      id: string
      title: string
      detail: string
      date: string
      timestamp: number
      icon: typeof FileText
      to: string
    }> = []

    if (dashboard?.resume?.has_analysis && dashboard.resume.analyzed_at) {
      const ts = Date.parse(dashboard.resume.analyzed_at) || 0
      list.push({
        id: 'resume-act',
        title: 'Resume analyzed',
        detail: `ATS score ${dashboard.resume.score}/100 · ${pluralize(dashboard.resume.skills_count, 'skill')} detected`,
        date: new Date(dashboard.resume.analyzed_at).toLocaleDateString(undefined, {
          month: 'short',
          day: 'numeric',
        }),
        timestamp: ts,
        icon: FileText,
        to: '/resume',
      })
    }

    if (isInterviewCompleted(dashboard, interview) && interview && (interview.completed_at || interview.created_at)) {
      const dt = interview.completed_at || interview.created_at
      const ts = Date.parse(dt) || 0
      list.push({
        id: 'interview-act',
        title: 'Mock interview completed',
        detail: `Scored ${dashboard?.interview?.latest_score ?? 0}/100 on ${interview.target_role || 'target role'} evaluation`,
        date: new Date(dt).toLocaleDateString(undefined, {
          month: 'short',
          day: 'numeric',
        }),
        timestamp: ts,
        icon: Video,
        to: '/interview',
      })
    }

    if (roadmap?.created_at) {
      const ts = Date.parse(roadmap.created_at) || 0
      const completedCount = dashboard?.roadmap?.completed_tasks_count ?? roadmap.completed_tasks.length
      const totalCount = dashboard?.roadmap?.total_tasks ?? roadmap.roadmap.phases.reduce((acc, p) => acc + p.tasks.length, 0)
      list.push({
        id: 'roadmap-act',
        title: 'Roadmap generated',
        detail: `${roadmap.target_role || 'Career'} plan · ${pluralize(completedCount, 'task')} of ${totalCount} verified`,
        date: new Date(roadmap.created_at).toLocaleDateString(undefined, {
          month: 'short',
          day: 'numeric',
        }),
        timestamp: ts,
        icon: Map,
        to: '/roadmap',
      })
    }

    return list.sort((a, b) => b.timestamp - a.timestamp).slice(0, 4)
  }, [dashboard, interview, roadmap])

  // ── Loading Skeleton (Matches Final Layout) ──────────────────────────────
  if (isLoading) {
    return (
      <div className="mx-auto w-full max-w-7xl px-4 sm:px-6 lg:px-8 py-5 space-y-4">
        {/* Header Skeleton */}
        <div className="flex items-center justify-between">
          <div className="space-y-1.5">
            <Skeleton variant="text" width={220} height={28} />
            <Skeleton variant="text" width={140} height={18} />
          </div>
          <Skeleton variant="rectangular" width={88} height={32} />
        </div>

        {/* Hero & Readiness Skeleton */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
          <div className="lg:col-span-7">
            <Skeleton variant="card" className="h-[188px]" />
          </div>
          <div className="lg:col-span-5">
            <Skeleton variant="card" className="h-[188px]" />
          </div>
        </div>

        {/* Stepper Skeleton */}
        <Skeleton variant="rectangular" className="h-12 w-full rounded-xl" />

        {/* 3-Column Bottom Skeleton */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-12 gap-4">
          <div className="lg:col-span-5">
            <Skeleton variant="card" className="h-[250px]" />
          </div>
          <div className="lg:col-span-4">
            <Skeleton variant="card" className="h-[250px]" />
          </div>
          <div className="sm:col-span-2 lg:col-span-3">
            <Skeleton variant="card" className="h-[250px]" />
          </div>
        </div>
      </div>
    )
  }

  // ── Error State (Graceful Retry) ─────────────────────────────────────────
  if (error || !dashboard) {
    return (
      <div className="mx-auto w-full max-w-7xl px-4 sm:px-6 lg:px-8 py-12">
        <div className="rounded-xl border border-rose-200 bg-rose-50/60 p-8 text-center max-w-md mx-auto shadow-sm">
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-xl bg-rose-100 text-rose-700 mb-3">
            <CircleAlert className="h-6 w-6" aria-hidden="true" />
          </div>
          <h2 className="text-base font-bold text-slate-900">Unable to load dashboard</h2>
          <p className="mt-1 text-xs text-rose-800 leading-relaxed">
            {error || 'An unexpected error occurred while communicating with CareerPilot services.'}
          </p>
          <div className="flex items-center justify-center gap-2 mt-5">
            <Button
              variant="secondary"
              size="sm"
              onClick={() => loadDashboardData(false)}
              className="bg-white border-rose-200 text-rose-900 hover:bg-rose-50"
            >
              <RefreshCw className="h-3.5 w-3.5 mr-1.5" />
              Try again
            </Button>
          </div>
        </div>
      </div>
    )
  }

  // Semantic tier for score coloring (0 uses Ink; high uses Green; mid uses Amber)
  const scoreTier = getProgressTier(readiness.score)
  const tierColorClass =
    readiness.score === 0
      ? 'text-[#181715]'
      : scoreTier === 'success'
      ? 'text-emerald-800'
      : 'text-amber-900'

  const motionProps = (delay = 0) =>
    shouldReduceMotion
      ? {}
      : {
          initial: { opacity: 0, y: 6 },
          animate: { opacity: 1, y: 0 },
          transition: { duration: 0.22, delay, ease: [0.16, 1, 0.3, 1] as const },
        }

  const handleDemoClickCapture = (e: React.MouseEvent<HTMLDivElement>) => {
    if (!isDemo) return
    const target = e.target as HTMLElement | null
    const anchor = target?.closest('a[href]') as HTMLAnchorElement | null
    if (!anchor) return
    const href = anchor.getAttribute('href') ?? ''
    if (
      href.startsWith('/signup') ||
      href.startsWith('/login') ||
      href.startsWith('/demo')
    ) {
      return
    }
    e.preventDefault()
    e.stopPropagation()
    const label = anchor.textContent?.trim() || 'this feature'
    setDemoPromptTarget(label)
  }

  return (
    <div
      onClickCapture={handleDemoClickCapture}
      className="mx-auto w-full max-w-[1240px] px-4 sm:px-6 lg:px-8 py-6 space-y-5"
    >
      {/* ── 1. Workspace Context Header ──────────────────────────────────────── */}
      <header className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 pb-1">
        <div className="flex items-center flex-wrap gap-2.5">
          <h1 className="text-xl font-semibold tracking-tight text-[#181715]">
            Career readiness
          </h1>
          {targetRole ? (
            <Badge variant="neutral" size="sm" dot>
              {targetRole}
            </Badge>
          ) : (
            <span className="text-xs text-[#78716C]">
              No target role set
            </span>
          )}
        </div>

        <div className="flex items-center gap-2 self-start sm:self-auto flex-wrap">
          {(isDemo || (import.meta.env.DEV && demoMode)) && (
            <Badge variant="neutral" size="sm">
              Sample data
            </Badge>
          )}

          {isDemo ? (
            <Link
              to="/signup"
              className="inline-flex items-center justify-center rounded-md bg-[#181715] px-3 py-1.5 text-xs font-medium text-white shadow-xs transition-colors hover:bg-[#292524]"
            >
              Sign up
            </Link>
          ) : (
            <Button
              variant="secondary"
              size="sm"
              onClick={() => loadDashboardData(true)}
              disabled={isRefreshing}
              aria-label="Refresh dashboard data"
              leftIcon={
                <RefreshCw
                  className={`h-3.5 w-3.5 text-[#57534E] ${isRefreshing ? 'animate-spin' : ''}`}
                  aria-hidden="true"
                />
              }
            >
              {isRefreshing ? 'Refreshing' : 'Refresh'}
            </Button>
          )}
        </div>
      </header>

      {/* ── 2 & 3. Unified Editorial Split Ledger: Next Action + Readiness ───── */}
      <motion.section
        {...motionProps(0)}
        aria-label="Overview and Readiness"
        className="rounded-xl border border-[#E3E0D8] bg-white shadow-card overflow-hidden grid grid-cols-1 lg:grid-cols-12 divide-y lg:divide-y-0 lg:divide-x divide-[#EDEAE2]"
      >
        {/* Next Best Action (7 cols) */}
        <div className="lg:col-span-7 flex flex-col justify-center p-5">
          <div>
            <div className="flex items-center justify-between gap-2 mb-2">
              <span className="text-xs font-medium text-[#57534E]">
                Recommended next action
              </span>

              <div className="flex items-center gap-2 shrink-0">
                {heroAction.time && (
                  <span className="inline-flex items-center gap-1 whitespace-nowrap font-mono tabular-nums text-[11px] text-[#78716C]">
                    <Clock className="h-3 w-3 text-[#78716C] shrink-0" aria-hidden="true" />
                    {heroAction.time}
                  </span>
                )}
                {heroAction.pointGain && (
                  <span className="font-mono tabular-nums text-[11px] font-medium text-[#44403C] bg-[#FAF9F6] border border-[#E3E0D8] rounded-md px-2 py-0.5 whitespace-nowrap">
                    {heroAction.pointGain}
                  </span>
                )}
              </div>
            </div>

            <h2 className="text-lg font-semibold text-[#181715] tracking-tight leading-snug">
              {heroAction.label}
            </h2>
            <p className="mt-1 text-sm text-[#57534E] leading-relaxed max-w-xl">
              {heroAction.why}
            </p>
          </div>

          <div className="mt-4 pt-3.5 border-t border-[#EDEAE2] flex items-center justify-between flex-wrap gap-3">
            <Link
              to={heroAction.action}
              className="inline-flex items-center gap-2 rounded-lg bg-[#181715] px-4 py-2 text-xs font-medium text-white shadow-xs hover:bg-[#292524] active:scale-[0.99] transition"
            >
              <span>{heroAction.cta}</span>
              <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
            </Link>

            {dashboard.next_steps.length > 1 && (
              <button
                type="button"
                onClick={() => setIsDrawerOpen(true)}
                className="text-xs font-medium text-[#57534E] hover:text-[#181715] transition py-1 px-2 rounded focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#181715]"
              >
                All next steps ({dashboard.next_steps.length})
              </button>
            )}
          </div>
        </div>

        {/* Readiness Evidence Instrument (5 cols) */}
        <div className="lg:col-span-5 flex flex-col justify-between p-6 bg-[#FAF9F6]/50">
          <div>
            <div className="flex items-start justify-between gap-4">
              <div>
                <h2 className="text-sm font-semibold text-[#181715] tracking-tight">
                  Readiness index
                </h2>
                <div className="mt-1 flex items-baseline gap-1.5">
                  <span className={`font-mono text-3xl font-semibold tabular-nums tracking-tight ${tierColorClass}`}>
                    {animatedScore}
                  </span>
                  <span className="font-mono text-xs text-[#78716C] tabular-nums">/ 100</span>
                </div>
              </div>

              {readiness.isProvisional ? (
                <Tooltip content={readiness.provisionalReason} position="left">
                  <span
                    tabIndex={0}
                    className="inline-flex items-center gap-1 cursor-help rounded-md bg-amber-50 px-2 py-0.5 text-[11px] font-medium text-amber-900 border border-amber-200"
                    aria-label={`Provisional score: ${readiness.provisionalReason}`}
                  >
                    <HelpCircle className="h-3 w-3 text-amber-700" aria-hidden="true" />
                    Provisional
                  </span>
                </Tooltip>
              ) : (
                <Tooltip
                  content="All 4 pillars have data: Profile (15% self-reported) and Resume, Roadmap & Interview (85% assessed)."
                  position="left"
                >
                  <span
                    tabIndex={0}
                    className="inline-flex items-center gap-1.5 cursor-help rounded-md bg-[#F5F3EE] px-2 py-0.5 text-[11px] font-medium text-[#181715] border border-[#E3E0D8]"
                  >
                    <span className="h-1.5 w-1.5 rounded-full bg-emerald-700" aria-hidden="true" />
                    All pillars scored
                  </span>
                </Tooltip>
              )}
            </div>

            {/* Proportional 100-pt Stacked Evidence Bar */}
            <div
              className="mt-3.5 flex h-2.5 w-full overflow-hidden rounded-full gap-1"
              role="img"
              aria-label={`Readiness breakdown: ${readiness.score} of 100 points across Profile, Resume, Roadmap, and Interview`}
            >
              {[
                { key: 'profile', max: 15, earned: readiness.breakdown.profile.contribution, ok: readiness.breakdown.profile.isCompleted },
                { key: 'resume', max: 30, earned: readiness.breakdown.resume.contribution, ok: dashboard.resume.has_analysis && dashboard.resume.score >= 70 },
                { key: 'roadmap', max: 30, earned: readiness.breakdown.roadmap.contribution, ok: (dashboard.roadmap?.completion_percentage ?? 0) >= 70 },
                { key: 'interview', max: 25, earned: readiness.breakdown.interview.contribution, ok: isInterviewCompleted(dashboard, interview) && (dashboard.interview?.latest_score ?? 0) >= 70 },
              ].map((seg) => {
                const fillPct = Math.min(100, Math.max(0, (seg.earned / seg.max) * 100))
                return (
                  <div
                    key={seg.key}
                    style={{ width: `${seg.max}%` }}
                    className="h-full rounded-sm bg-[#E3E0D8] overflow-hidden"
                  >
                    <motion.div
                      initial={shouldReduceMotion ? { width: `${fillPct}%` } : { width: 0 }}
                      animate={{ width: `${fillPct}%` }}
                      transition={{ duration: shouldReduceMotion ? 0 : 0.5, ease: [0.16, 1, 0.3, 1] }}
                      className={`h-full ${
                        seg.ok ? 'bg-emerald-700' : seg.earned > 0 ? 'bg-amber-600' : 'bg-transparent'
                      }`}
                    />
                  </div>
                )
              })}
            </div>
          </div>

          <div className="mt-4 space-y-1.5 text-xs">
            {[
              {
                to: '/profile',
                label: 'Profile',
                maxPts: 15,
                earnedPts: readiness.breakdown.profile.contribution,
                evidence: dashboard.profile.has_profile
                  ? `${dashboard.profile.completeness}% · self-reported`
                  : 'Not started',
                ok: readiness.breakdown.profile.isCompleted,
              },
              {
                to: '/resume',
                label: 'Resume',
                maxPts: 30,
                earnedPts: readiness.breakdown.resume.contribution,
                evidence: dashboard.resume.has_analysis
                  ? `${dashboard.resume.score}/100 · ATS detected`
                  : 'No analysis',
                ok: dashboard.resume.has_analysis && dashboard.resume.score >= 70,
              },
              {
                to: '/roadmap',
                label: 'Roadmap',
                maxPts: 30,
                earnedPts: readiness.breakdown.roadmap.contribution,
                evidence: dashboard.roadmap?.has_roadmap
                  ? `${dashboard.roadmap.completed_tasks_count}/${dashboard.roadmap.total_tasks} tasks · assessed`
                  : 'Not created',
                ok: (dashboard.roadmap?.completion_percentage ?? 0) >= 70,
              },
              {
                to: '/interview',
                label: 'Interview',
                maxPts: 25,
                earnedPts: readiness.breakdown.interview.contribution,
                evidence: isInterviewCompleted(dashboard, interview)
                  ? `${dashboard.interview?.latest_score ?? 0}/100 · evaluated`
                  : 'Not completed',
                ok: isInterviewCompleted(dashboard, interview) && (dashboard.interview?.latest_score ?? 0) >= 70,
              },
            ].map((pillar) => (
              <Link
                key={pillar.to}
                to={pillar.to}
                className="group flex items-center justify-between gap-2 rounded-md px-2 py-1 hover:bg-white transition"
                aria-label={`${pillar.label}: ${pillar.earnedPts} of ${pillar.maxPts} points (${pillar.evidence})`}
              >
                <div className="flex items-center gap-2 min-w-0">
                  <span
                    className={`h-1.5 w-1.5 rounded-full shrink-0 ${
                      pillar.ok
                        ? 'bg-emerald-700'
                        : pillar.earnedPts > 0
                        ? 'bg-amber-600'
                        : 'bg-[#D4D0C7]'
                    }`}
                    aria-hidden="true"
                  />
                  <span className="text-xs font-medium text-[#181715]">
                    {pillar.label}
                  </span>
                  <span className="text-[11px] text-[#78716C] truncate">
                    {pillar.evidence}
                  </span>
                </div>
                <span className="font-mono text-[11px] font-medium tabular-nums text-[#181715] shrink-0">
                  {pillar.earnedPts}/{pillar.maxPts} pts
                </span>
              </Link>
            ))}
          </div>
        </div>
      </motion.section>

      {/* ── 4. Architectural 5-Column Preparation Journey (Populated/Partial Only) */}
      {!isNewUser && (
        <motion.section
          {...motionProps(0.05)}
          aria-label="Career Preparation Stages"
          className="rounded-xl border border-[#E3E0D8] bg-white shadow-card overflow-hidden"
        >
          <div className="flex items-center justify-between px-5 py-2.5">
            <div className="flex items-center gap-3">
              <span className="text-xs font-medium text-[#181715]">Preparation journey</span>
              <span className="font-mono tabular-nums text-[11px] text-[#57534E]">
                {completedStepsCount}/{journeySteps.length} completed
              </span>
            </div>
            {completedStepsCount >= 4 && (
              <button
                type="button"
                onClick={() => setJourneyExpanded((prev) => !prev)}
                aria-expanded={journeyExpanded}
                className="inline-flex items-center gap-1 text-xs font-medium text-[#57534E] hover:text-[#181715] transition rounded px-1.5 py-0.5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#181715]"
              >
                <span>{journeyExpanded ? 'Hide stages' : 'Show stages'}</span>
                <ChevronDown
                  className={`h-3.5 w-3.5 transition-transform duration-200 ${
                    journeyExpanded ? 'rotate-180' : ''
                  }`}
                  aria-hidden="true"
                />
              </button>
            )}
          </div>

          {(completedStepsCount < 4 || journeyExpanded) && (
            <nav aria-label="Progress Stepper" className="border-t border-[#EDEAE2]">
              <ol className="grid grid-cols-1 sm:grid-cols-5 divide-y sm:divide-y-0 sm:divide-x divide-[#EDEAE2]">
                {journeySteps.map((step) => {
                  const isCompleted = step.status === 'completed'
                  const isInProgress = step.status === 'in_progress'
                  const needsAttention = step.status === 'needs_attention'
                  const subLabel =
                    isCompleted
                      ? step.detail
                      : step.status === 'not_started'
                      ? 'Not started'
                      : `${step.statusLabel} · ${step.detail}`

                  return (
                    <li key={step.id}>
                      <Link
                        to={step.to}
                        className="flex items-start gap-2.5 px-4 py-3 hover:bg-[#FAF9F6] transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[#181715] h-full"
                        aria-current={isInProgress ? 'step' : undefined}
                        aria-label={`${step.label}: ${step.statusLabel} (${step.detail})`}
                      >
                        <span
                          className={`mt-0.5 flex h-5 w-5 min-w-[20px] min-h-[20px] shrink-0 items-center justify-center rounded-full font-mono text-[10px] font-medium leading-none ${
                            isCompleted
                              ? 'bg-emerald-700 text-white'
                              : isInProgress
                              ? 'bg-[#181715] text-white'
                              : needsAttention
                              ? 'bg-amber-100 text-amber-900 border border-amber-300'
                              : 'bg-[#FAF9F6] text-[#78716C] border border-[#E3E0D8]'
                          }`}
                        >
                          {isCompleted ? (
                            <Check className="h-3 w-3 stroke-[2.5]" aria-hidden="true" />
                          ) : needsAttention ? (
                            '!'
                          ) : (
                            step.id
                          )}
                        </span>

                        <div className="min-w-0">
                          <span
                            className={`block text-xs font-medium truncate ${
                              isCompleted || isInProgress
                                ? 'text-[#181715]'
                                : needsAttention
                                ? 'text-amber-900'
                                : 'text-[#57534E]'
                            }`}
                          >
                            {step.label}
                          </span>
                          <p className="text-[11px] text-[#78716C] truncate mt-0.5">
                            {subLabel}
                          </p>
                        </div>
                      </Link>
                    </li>
                  )
                })}
              </ol>
            </nav>
          )}
        </motion.section>
      )}

      {/* ── 5. Contextual Workspace: New-User Onboarding vs. Populated View ──── */}
      {isNewUser ? (
        <motion.section
          {...motionProps(0.1)}
          aria-label="Getting Started Checklist"
          className="rounded-xl border border-[#E3E0D8] bg-white shadow-card overflow-hidden p-6"
        >
          <div className="pb-4 border-b border-[#EDEAE2]">
            <h2 className="text-sm font-semibold text-[#181715]">
              Build your readiness baseline
            </h2>
            <p className="text-xs text-[#57534E] mt-0.5">
              Start with Step 1 above; subsequent modules unlock automatically as you add evidence.
            </p>
          </div>

          <div className="divide-y divide-[#EDEAE2]">
            {[
              {
                step: '01',
                title: 'Define target role & baseline skills',
                detail: 'Sets the benchmark used across skill-gap analysis and mock interviews.',
                to: '/profile',
                cta: 'Set profile',
                icon: User,
              },
              {
                step: '02',
                title: 'Upload PDF resume for ATS audit',
                detail: 'Extracts detected skills and identifies concrete keyword or impact gaps.',
                to: '/resume',
                cta: 'Upload resume',
                icon: FileText,
              },
              {
                step: '03',
                title: 'Compare skills against target job',
                detail: 'Ranks missing technical and soft competencies by role priority.',
                to: '/skill-gap',
                cta: 'Run gap check',
                icon: Target,
              },
              {
                step: '04',
                title: 'Generate phased learning roadmap',
                detail: 'Creates weekly tasks with skill-verification quizzes to prove mastery.',
                to: '/roadmap',
                cta: 'Create roadmap',
                icon: Map,
              },
            ].map((item) => {
              const Icon = item.icon
              return (
                <div
                  key={item.step}
                  className="py-3 first:pt-3.5 last:pb-1 flex items-center justify-between gap-4"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <span className="font-mono text-[11px] font-medium text-[#78716C] w-5 shrink-0 tabular-nums">
                      {item.step}
                    </span>
                    <div className="flex h-7 w-7 shrink-0 items-center justify-center rounded-md border border-[#E3E0D8] bg-[#FAF9F6] text-[#44403C]">
                      <Icon className="h-3.5 w-3.5" aria-hidden="true" />
                    </div>
                    <div className="min-w-0">
                      <h3 className="text-xs sm:text-sm font-medium text-[#181715] leading-snug">
                        {item.title}
                      </h3>
                      <p className="text-xs text-[#57534E] mt-0.5 leading-snug">{item.detail}</p>
                    </div>
                  </div>

                  <div className="shrink-0 pl-2">
                    {item.step === '01' ? (
                      <span className="text-[11px] font-medium text-[#181715] bg-[#F5F3EE] border border-[#E3E0D8] rounded-md px-2 py-0.5 whitespace-nowrap">
                        Current step
                      </span>
                    ) : (
                      <Link
                        to={item.to}
                        className="text-xs font-medium text-[#57534E] hover:text-[#181715] transition whitespace-nowrap"
                      >
                        {item.cta}
                      </Link>
                    )}
                  </div>
                </div>
              )
            })}
          </div>

          {/* Progressive Disclosure: Future Features */}
          <div className="mt-4 pt-3 border-t border-[#EDEAE2]">
            <button
              type="button"
              onClick={() => setShowFutureFeatures((prev) => !prev)}
              aria-expanded={showFutureFeatures}
              className="flex items-center justify-between w-full text-xs font-medium text-[#57534E] hover:text-[#181715] transition py-1 rounded focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#181715]"
            >
              <span>What unlocks as you build evidence</span>
              <ChevronDown
                className={`h-3.5 w-3.5 transition-transform duration-200 ${
                  showFutureFeatures ? 'rotate-180' : ''
                }`}
                aria-hidden="true"
              />
            </button>

            <AnimatePresence initial={false}>
              {showFutureFeatures && (
                <motion.div
                  initial={shouldReduceMotion ? false : { opacity: 0, height: 0 }}
                  animate={{ opacity: 1, height: 'auto' }}
                  exit={shouldReduceMotion ? undefined : { opacity: 0, height: 0 }}
                  transition={{ duration: 0.2, ease: [0.16, 1, 0.3, 1] }}
                  className="overflow-hidden"
                >
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-3">
                    {[
                      {
                        title: 'Verified skill badges',
                        desc: 'Pass 3-question roadmap assessments to turn claimed skills into verified proof.',
                      },
                      {
                        title: 'Study consistency',
                        desc: 'Track monthly study hours, active days, and missed-day reminders.',
                      },
                      {
                        title: 'Mock interview scorecards',
                        desc: 'Evaluate technical depth and STAR structure against your target role.',
                      },
                    ].map((feat) => (
                      <div
                        key={feat.title}
                        className="rounded-lg border border-[#E3E0D8] bg-[#FAF9F6] p-3"
                      >
                        <p className="text-xs font-medium text-[#181715]">{feat.title}</p>
                        <p className="text-[11px] text-[#57534E] mt-1 leading-relaxed">{feat.desc}</p>
                      </div>
                    ))}
                  </div>
                </motion.div>
              )}
            </AnimatePresence>
          </div>
        </motion.section>
      ) : (
        <motion.section
          {...motionProps(0.1)}
          aria-label="Actionable Modules and Evidence"
          className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start"
        >
          {/* Left Column (7 cols): Cohesive Execution & Activity Surface */}
          <Card variant="default" className="lg:col-span-7 divide-y divide-[#EDEAE2] overflow-hidden">
            {/* This Week's Focus */}
            <div className="p-5">
              <div className="flex items-center justify-between gap-2 pb-3 border-b border-[#EDEAE2]">
                <div className="flex items-center gap-2">
                  <Map className="h-4 w-4 text-[#44403C]" aria-hidden="true" />
                  <h3 className="text-sm font-semibold text-[#181715] tracking-tight">
                    This week's focus
                  </h3>
                </div>
                {roadmap?.roadmap && (
                  <span className="font-mono text-[11px] text-[#57534E] tabular-nums">
                    {weekCompletedCount}/{thisWeekTasks.length} verified
                  </span>
                )}
              </div>

              {roadmap?.roadmap ? (
                <div className="mt-4 space-y-3.5">
                  <div className="space-y-1.5">
                    <div className="flex justify-between items-center text-xs gap-2">
                      <span className="font-medium text-[#181715] truncate">
                        {activePhase?.name || 'Current phase'}
                      </span>
                    </div>
                    <ProgressBar
                      value={weekProgressPercent}
                      size="sm"
                      variant={weekProgressPercent >= 70 ? 'success' : 'brand'}
                      aria-label={`Weekly progress: ${weekProgressPercent} percent`}
                    />
                  </div>

                  <div className="divide-y divide-[#EDEAE2] border border-[#E3E0D8] rounded-lg overflow-hidden">
                    {thisWeekTasks.map((task) => {
                      const isDone = roadmap.completed_tasks.includes(task.id)

                      return (
                        <div
                          key={task.id}
                          onClick={() => handleToggleTask(task)}
                          className={`flex items-center justify-between gap-3 px-3.5 py-2.5 cursor-pointer transition ${
                            isDone
                              ? 'bg-[#FAF9F6]'
                              : 'bg-white hover:bg-[#FAF9F6]'
                          }`}
                          tabIndex={0}
                          onKeyDown={(e) => {
                            if (e.key === ' ' || e.key === 'Enter') {
                              e.preventDefault()
                              handleToggleTask(task)
                            }
                          }}
                        >
                          <div className="flex items-start gap-3 flex-1 min-w-0">
                            <div
                              className={`mt-0.5 flex h-4 w-4 shrink-0 items-center justify-center rounded border transition ${
                                isDone
                                  ? 'bg-emerald-700 border-emerald-700 text-white'
                                  : 'border-[#D4D0C7] bg-white'
                              }`}
                            >
                              {isDone && <Check className="h-3 w-3 stroke-[2.5]" aria-hidden="true" />}
                            </div>

                            <div className="flex-1 min-w-0">
                              <p
                                className={`text-xs font-medium leading-snug line-clamp-1 ${
                                  isDone ? 'text-[#78716C] line-through' : 'text-[#181715]'
                                }`}
                              >
                                {task.title}
                              </p>
                              <div className="flex items-center gap-2 mt-0.5 text-[11px] text-[#78716C]">
                                <span>{task.skill || 'Skill target'}</span>
                                <span>·</span>
                                <span className="font-mono tabular-nums">{task.estimated_hours}h</span>
                              </div>
                            </div>
                          </div>

                          {isDone ? (
                            <span className="shrink-0 text-[11px] font-medium text-emerald-800 bg-emerald-50 px-2 py-0.5 rounded-md border border-emerald-200">
                              Verified
                            </span>
                          ) : (
                            <span className="shrink-0 inline-flex items-center gap-1 rounded-md bg-[#181715] px-2.5 py-1 text-[11px] font-medium text-white hover:bg-[#292524] transition">
                              Verify <ArrowRight className="h-2.5 w-2.5" aria-hidden="true" />
                            </span>
                          )}
                        </div>
                      )
                    })}
                  </div>
                </div>
              ) : (
                <div className="py-4">
                  <EmptyState
                    icon={<Map className="h-4 w-4 text-[#44403C]" aria-hidden="true" />}
                    title="No active roadmap"
                    description="Generate a week-by-week learning plan tailored to your skill gaps."
                    action={
                      <Link
                        to="/roadmap"
                        className="inline-flex items-center justify-center gap-1.5 rounded-lg bg-[#181715] px-3.5 py-1.5 text-xs font-medium text-white shadow-xs hover:bg-[#292524] transition"
                      >
                        Generate roadmap
                      </Link>
                    }
                    className="p-6"
                  />
                </div>
              )}

              <div className="mt-4 pt-3 border-t border-[#EDEAE2] flex items-center justify-between">
                <Link
                  to="/roadmap"
                  className="inline-flex items-center gap-1 text-xs font-medium text-[#181715] hover:text-[#44403C] transition"
                >
                  <span>{roadmap?.roadmap ? 'Open full roadmap' : 'Explore roadmaps'}</span>
                  <ArrowRight className="h-3 w-3" aria-hidden="true" />
                </Link>
                <Link
                  to="/calendar"
                  className="inline-flex items-center gap-1.5 text-xs text-[#57534E] hover:text-[#181715] transition"
                >
                  <CalendarDays className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Study calendar</span>
                </Link>
              </div>
            </div>

            {/* Learning Consistency */}
            <div className="p-5">
              <div className="flex items-center justify-between gap-2 mb-3">
                <div className="flex items-center gap-2">
                  <CalendarDays className="h-4 w-4 text-[#44403C]" aria-hidden="true" />
                  <h3 className="text-sm font-semibold text-[#181715] tracking-tight">
                    Learning consistency
                  </h3>
                </div>
                <Link
                  to="/calendar"
                  className="text-xs font-medium text-[#57534E] hover:text-[#181715] transition"
                >
                  Open calendar
                </Link>
              </div>

              {learningSummary.hasData ? (
                <div className="space-y-3">
                  <div className="grid grid-cols-2 divide-x divide-[#EDEAE2] rounded-lg border border-[#E3E0D8] bg-[#FAF9F6]">
                    <div className="px-3.5 py-2.5">
                      <span className="text-[11px] text-[#78716C] block">Active days (month)</span>
                      <span className="font-mono text-base font-semibold text-[#181715] tabular-nums">
                        {pluralize(learningSummary.activeDays, 'day')}
                      </span>
                    </div>
                    <div className="px-3.5 py-2.5">
                      <span className="text-[11px] text-[#78716C] block">Logged study time</span>
                      <span className="font-mono text-base font-semibold text-[#181715] tabular-nums">
                        {learningSummary.totalMinutes >= 60
                          ? `${Math.floor(learningSummary.totalMinutes / 60)}h ${learningSummary.totalMinutes % 60}m`
                          : `${learningSummary.totalMinutes}m`}
                      </span>
                    </div>
                  </div>
                  {learningSummary.missedDays > 0 && (
                    <p className="text-xs text-amber-900 bg-amber-50 border border-amber-200 rounded-lg px-3 py-2">
                      {learningSummary.missedAlert || `${pluralize(learningSummary.missedDays, 'day')} since your last logged study session.`}
                    </p>
                  )}
                </div>
              ) : (
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 py-1">
                  <div>
                    <p className="text-xs font-medium text-[#181715]">No study sessions logged this month</p>
                    <p className="text-[11px] text-[#57534E] mt-0.5">
                      Log daily study time in your calendar to track real consistency.
                    </p>
                  </div>
                  <Link
                    to="/calendar"
                    className="inline-flex items-center justify-center gap-1.5 rounded-lg border border-[#D4D0C7] bg-white px-3 py-1.5 text-xs font-medium text-[#181715] hover:bg-[#FAF9F6] transition shrink-0"
                  >
                    Log study session
                  </Link>
                </div>
              )}
            </div>

            {/* Recent Evidence & Milestones (Chronological Timeline) */}
            {recentActivities.length > 0 && (
              <div className="p-5">
                <div className="flex items-center justify-between mb-3.5">
                  <h3 className="text-sm font-semibold text-[#181715]">Recent evidence</h3>
                  <span className="text-[11px] text-[#78716C]">Chronological</span>
                </div>

                <div className="relative pl-5 space-y-3 before:content-[''] before:absolute before:left-[7px] before:top-2 before:bottom-2 before:w-px before:bg-[#E3E0D8]">
                  {recentActivities.map((act) => {
                    const Icon = act.icon
                    return (
                      <Link
                        key={act.id}
                        to={act.to}
                        className="relative flex items-start justify-between gap-3 rounded-lg px-2.5 py-2 -mx-2.5 hover:bg-[#FAF9F6] transition group"
                      >
                        <span
                          className="absolute -left-[18px] top-3 h-2 w-2 rounded-full bg-emerald-700 ring-4 ring-white"
                          aria-hidden="true"
                        />
                        <div className="flex items-start gap-2.5 min-w-0">
                          <Icon className="h-3.5 w-3.5 text-[#57534E] group-hover:text-[#181715] mt-0.5 shrink-0 transition" aria-hidden="true" />
                          <div className="min-w-0">
                            <h4 className="text-xs font-medium text-[#181715] truncate">
                              {act.title}
                            </h4>
                            <p className="text-[11px] text-[#57534E] line-clamp-1 mt-0.5">
                              {act.detail}
                            </p>
                          </div>
                        </div>
                        <span className="font-mono text-[11px] text-[#78716C] tabular-nums shrink-0 mt-0.5">
                          {act.date}
                        </span>
                      </Link>
                    )
                  })}
                </div>
              </div>
            )}
          </Card>

          {/* Right Column (5 cols): Cohesive Diagnostics & Skill Evidence Surface */}
          <Card variant="default" className="lg:col-span-5 divide-y divide-[#EDEAE2] overflow-hidden">
            {/* Skill Gaps (Attention Required -> Amber) */}
            <div className="p-5">
              <div className="flex items-center justify-between gap-2 pb-3 border-b border-[#EDEAE2]">
                <div className="flex items-center gap-2">
                  <Target className="h-4 w-4 text-[#44403C]" aria-hidden="true" />
                  <h3 className="text-sm font-semibold text-[#181715] tracking-tight">
                    Skill gaps
                  </h3>
                </div>
                <Link
                  to="/skill-gap"
                  className="text-xs font-medium text-[#57534E] hover:text-[#181715] transition"
                >
                  View all
                </Link>
              </div>

              {topMissingSkills.length > 0 ? (
                <div className="mt-3 space-y-2.5">
                  <div className="divide-y divide-[#EDEAE2] border border-[#E3E0D8] rounded-lg overflow-hidden">
                    {topMissingSkills.map((s) => (
                      <div
                        key={s.name}
                        className="flex items-start gap-3 bg-white px-3 py-2.5"
                      >
                        <span
                          className={`mt-0.5 flex h-5 w-5 min-w-[20px] shrink-0 items-center justify-center rounded-full font-mono text-[10px] font-medium ${
                            s.category === 'technical'
                              ? 'bg-amber-50 text-amber-900 border border-amber-200'
                              : 'bg-[#FAF9F6] text-[#57534E] border border-[#E3E0D8]'
                          }`}
                        >
                          {s.rank}
                        </span>
                        <div className="min-w-0 flex-1">
                          <p className="text-xs font-medium text-[#181715] truncate">
                            {s.name}
                          </p>
                          {s.reason && (
                            <p className="text-[11px] text-[#57534E] mt-0.5 leading-snug">
                              {s.reason}
                            </p>
                          )}
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              ) : (
                <div className="py-4">
                  <EmptyState
                    icon={<Target className="h-4 w-4 text-[#44403C]" aria-hidden="true" />}
                    title="No skill gap analysis"
                    description="Compare your resume against your target role to surface missing skills."
                    action={
                      <Link
                        to="/skill-gap"
                        className="inline-flex items-center justify-center gap-1.5 rounded-lg border border-[#D4D0C7] bg-white px-3 py-1.5 text-xs font-medium text-[#181715] hover:bg-[#FAF9F6] transition"
                      >
                        Run analysis
                      </Link>
                    }
                    className="p-5"
                  />
                </div>
              )}

              <div className="mt-4 pt-3 border-t border-[#EDEAE2]">
                <Link
                  to="/skill-gap"
                  className="inline-flex items-center gap-1 text-xs font-medium text-[#181715] hover:text-[#44403C] transition"
                >
                  <span>Bridge your skills</span>
                  <ArrowRight className="h-3 w-3" aria-hidden="true" />
                </Link>
              </div>
            </div>

            {/* ATS Resume Summary */}
            <div className="p-5">
              <div className="flex items-center justify-between gap-2 pb-3 border-b border-[#EDEAE2]">
                <div className="flex items-center gap-2">
                  <FileText className="h-4 w-4 text-[#44403C]" aria-hidden="true" />
                  <h3 className="text-sm font-semibold text-[#181715] tracking-tight">
                    ATS resume
                  </h3>
                </div>
                {dashboard.resume.has_analysis && (
                  <Badge
                    variant={
                      dashboard.resume.score >= 70
                        ? 'success'
                        : 'warning'
                    }
                    size="sm"
                  >
                    {dashboard.resume.score >= 70
                      ? 'Strong match'
                      : dashboard.resume.score >= 40
                      ? 'Needs polish'
                      : 'Attention needed'}
                  </Badge>
                )}
              </div>

              {dashboard.resume.has_analysis ? (
                <div className="mt-3.5 space-y-3">
                  <div className="flex items-center gap-3.5">
                    <div
                      className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-lg border font-mono font-semibold text-base tabular-nums ${
                        dashboard.resume.score >= 70
                          ? 'bg-emerald-50 text-emerald-800 border-emerald-200'
                          : 'bg-amber-50 text-amber-900 border-amber-200'
                      }`}
                    >
                      {dashboard.resume.score}
                    </div>
                    <div>
                      <p className="text-xs font-semibold text-[#181715]">
                        {dashboard.resume.score >= 70 ? 'Strong alignment' : 'Optimization needed'}
                      </p>
                      <p className="text-[11px] text-[#57534E] mt-0.5">
                        <span className="font-mono tabular-nums">{pluralize(dashboard.resume.skills_count, 'skill')}</span> extracted
                      </p>
                    </div>
                  </div>

                  {resumeImprovements.length > 0 && (
                    <div className="space-y-1.5 pt-2 border-t border-[#EDEAE2]">
                      <span className="text-[11px] font-medium text-[#78716C]">
                        Top recommendations
                      </span>
                      <ul className="space-y-1.5 text-xs text-[#44403C]">
                        {resumeImprovements.map((imp, i) => (
                          <li key={i} className="flex items-start gap-2 line-clamp-2">
                            <span className="mt-1.5 h-1 w-1 rounded-full bg-[#78716C] shrink-0" aria-hidden="true" />
                            <span className="leading-snug text-xs">{imp}</span>
                          </li>
                        ))}
                      </ul>
                    </div>
                  )}
                </div>
              ) : (
                <div className="py-4">
                  <EmptyState
                    icon={<FileText className="h-4 w-4 text-[#44403C]" aria-hidden="true" />}
                    title="No resume uploaded"
                    description="Upload your PDF resume to check ATS keyword alignment."
                    action={
                      <Link
                        to="/resume"
                        className="inline-flex items-center justify-center gap-1.5 rounded-lg border border-[#D4D0C7] bg-white px-3 py-1.5 text-xs font-medium text-[#181715] hover:bg-[#FAF9F6] transition"
                      >
                        Upload resume
                      </Link>
                    }
                    className="p-5"
                  />
                </div>
              )}

              <div className="mt-4 pt-3 border-t border-[#EDEAE2]">
                <Link
                  to="/resume"
                  className="inline-flex items-center gap-1 text-xs font-medium text-[#181715] hover:text-[#44403C] transition"
                >
                  <span>{dashboard.resume.has_analysis ? 'Open resume analysis' : 'Upload resume'}</span>
                  <ArrowRight className="h-3 w-3" aria-hidden="true" />
                </Link>
              </div>
            </div>

            {/* Skills Inventory (3-Tier Grouped Evidence) */}
            <div className="p-5">
              <div className="mb-3.5 flex items-center justify-between">
                <h3 className="text-sm font-semibold text-[#181715]">Skills inventory</h3>
                <span className="font-mono text-[11px] text-[#78716C] tabular-nums">
                  {allSkills.length} total
                </span>
              </div>

              {allSkills.length ? (
                <div className="space-y-3.5">
                  {(['verified', 'resume', 'claimed'] as const).map((tier) => {
                    const tierSkills = allSkills.filter((s) => s.source === tier)
                    if (!tierSkills.length) return null

                    const tierMeta =
                      tier === 'verified'
                        ? { label: 'Verified by assessment', dotClass: 'bg-emerald-700' }
                        : tier === 'resume'
                        ? { label: 'Found in resume', dotClass: 'bg-[#181715]' }
                        : { label: 'Claimed in profile', dotClass: 'bg-[#A8A29E]' }

                    return (
                      <div key={tier} className="space-y-1.5">
                        <div className="flex items-center gap-1.5 text-[11px] font-medium text-[#57534E]">
                          <span className={`h-1.5 w-1.5 rounded-full ${tierMeta.dotClass}`} aria-hidden="true" />
                          <span>{tierMeta.label}</span>
                          <span className="font-mono text-[10px] text-[#78716C] tabular-nums">
                            ({tierSkills.length})
                          </span>
                        </div>

                        <div className="flex flex-wrap gap-1.5">
                          {tierSkills.map((skill) => {
                            const ariaText =
                              tier === 'verified'
                                ? `${skill.name}: Verified${skill.score !== undefined ? ` (${skill.score}%)` : ''}`
                                : tier === 'resume'
                                ? `${skill.name}: Found in resume`
                                : `${skill.name}: Claimed in profile`

                            return (
                              <span
                                key={skill.name}
                                aria-label={ariaText}
                                className={`inline-flex items-center gap-1.5 rounded-md border px-2 py-0.5 text-xs font-medium ${
                                  tier === 'verified'
                                    ? 'border-emerald-200 bg-emerald-50 text-emerald-800'
                                    : tier === 'resume'
                                    ? 'border-[#D4D0C7] bg-white text-[#181715]'
                                    : 'border-[#E3E0D8] bg-[#FAF9F6] text-[#57534E]'
                                }`}
                              >
                                {tier === 'verified' && (
                                  <Check className="h-3 w-3 text-emerald-700 shrink-0" aria-hidden="true" />
                                )}
                                <span>{skill.name}</span>
                                {tier === 'verified' && skill.score !== undefined && (
                                  <span className="font-mono text-[10px] tabular-nums text-emerald-700">
                                    {skill.score}%
                                  </span>
                                )}
                              </span>
                            )
                          })}
                        </div>
                      </div>
                    )
                  })}
                </div>
              ) : (
                <p className="text-xs text-[#57534E] py-2">
                  Add skills in your profile or upload a resume to build your inventory.
                </p>
              )}
            </div>
          </Card>
        </motion.section>
      )}

      {/* ── Progressive Disclosure Drawer: All Steps ───────────────────────── */}
      <Drawer
        isOpen={isDrawerOpen}
        onClose={() => setIsDrawerOpen(false)}
        title="All next steps"
        position="right"
      >
        <div className="space-y-3 pt-2">
          <p className="text-xs text-[#57534E] leading-relaxed">
            Prioritized actions to strengthen your verified readiness evidence:
          </p>

          <div className="space-y-2.5 mt-3">
            {dashboard.next_steps.map((step, i) => (
              <div
                key={i}
                className="rounded-xl border border-[#E3E0D8] bg-white p-3.5 shadow-xs flex flex-col justify-between gap-2.5"
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <span className="flex h-5 w-5 items-center justify-center rounded-full bg-[#F5F3EE] font-mono text-[10px] font-medium text-[#44403C]">
                      {i + 1}
                    </span>
                    <h4 className="text-xs font-semibold text-[#181715]">{step.label}</h4>
                  </div>
                  <Badge
                    variant={step.priority === 'high' ? 'warning' : 'neutral'}
                    size="sm"
                  >
                    {step.priority}
                  </Badge>
                </div>

                <div className="flex items-center justify-end pt-1">
                  <Link
                    to={step.action}
                    onClick={() => setIsDrawerOpen(false)}
                    className="inline-flex items-center gap-1 rounded-md border border-[#D4D0C7] bg-white px-2.5 py-1 text-xs font-medium text-[#181715] hover:bg-[#FAF9F6] transition"
                  >
                    <span>Open</span>
                    <ExternalLink className="h-3 w-3" aria-hidden="true" />
                  </Link>
                </div>
              </div>
            ))}
          </div>
        </div>
      </Drawer>

      {isDemo && demoPromptTarget && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="demo-signup-prompt-title"
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#181715]/40 p-4 backdrop-blur-[1px]"
          onClick={() => setDemoPromptTarget(null)}
        >
          <div
            className="w-full max-w-sm rounded-xl border border-[#E3E0D8] bg-white p-6 shadow-elevation-3 space-y-4"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="space-y-1.5">
              <Badge variant="neutral" size="sm">
                Sample data
              </Badge>
              <h3
                id="demo-signup-prompt-title"
                className="text-base font-semibold text-[#181715]"
              >
                Create an account to continue
              </h3>
              <p className="text-xs leading-relaxed text-[#57534E]">
                You are viewing read-only sample data. Sign up for a free CareerPilot account to use{' '}
                <span className="font-medium text-[#181715]">{demoPromptTarget}</span>, upload your
                resume, and save your progress.
              </p>
            </div>
            <div className="flex items-center justify-end gap-2 pt-1">
              <Button
                variant="secondary"
                size="sm"
                onClick={() => setDemoPromptTarget(null)}
              >
                Keep exploring
              </Button>
              <Link
                to="/signup"
                className="inline-flex items-center justify-center rounded-md bg-[#181715] px-3.5 py-1.5 text-xs font-medium text-white shadow-xs transition-colors hover:bg-[#292524]"
              >
                Sign up
              </Link>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
