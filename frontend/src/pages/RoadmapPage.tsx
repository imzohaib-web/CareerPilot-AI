import { useCallback, useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { motion, useReducedMotion } from 'framer-motion'
import {
  AlertCircle,
  AlertTriangle,
  ArrowRight,
  Calendar,
  CheckCircle2,
  ChevronDown,
  Circle,
  Clock,
  ExternalLink,
  Layers,
  Pencil,
  RefreshCw,
  X,
  Zap,
} from 'lucide-react'

import { GroundedSourcesSection } from '../components/common/GroundedSourcesSection'
import { Skeleton } from '../components/ui/Skeleton'
import { describeApiError } from '../services/apiClient'
import * as learningService from '../services/learning'
import * as profileService from '../services/profile'
import * as roadmapService from '../services/roadmap'
import * as skillGapService from '../services/skillGap'
import type {
  RoadmapRequest,
  RoadmapResponse,
  RoadmapTask,
  SkillGapResponse,
  SkillQuizResponse,
  SkillQuizResult,
} from '../types'
import {
  deriveFocusAreas,
  findCurrentPhaseAndTask,
  formatExperienceLevel,
  getPhaseWeekRange,
  getSliderPercent,
  parseResourceUrl,
} from '../utils/roadmapInsights'
import { formatRoleTitle } from '../utils/skillGapInsights'

const WEEK_TICKS = [2, 8, 16, 24]
const HOUR_TICKS = [5, 15, 25, 40]

export function RoadmapPage() {
  const shouldReduceMotion = useReducedMotion()

  // Generation parameters
  const [targetRole, setTargetRole] = useState('')
  const [experienceLevel, setExperienceLevel] = useState<string | undefined>(undefined)
  const [skillGaps, setSkillGaps] = useState('')
  const [timeFrameWeeks, setTimeFrameWeeks] = useState(8)
  const [weeklyHours, setWeeklyHours] = useState(10)
  const [additionalContext, setAdditionalContext] = useState('')

  // Data & UI state
  const [isInitialLoading, setIsInitialLoading] = useState(true)
  const [isLoading, setIsLoading] = useState(false)
  const [isImporting, setIsImporting] = useState(false)
  const [result, setResult] = useState<RoadmapResponse | null>(null)
  const [latestGap, setLatestGap] = useState<SkillGapResponse | null>(null)
  const [showConfig, setShowConfig] = useState(false)
  const [confirmRegenerate, setConfirmRegenerate] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [importNotice, setImportNotice] = useState<string | null>(null)

  // Task & phase UI state
  const [filter, setFilter] = useState<'all' | 'pending' | 'completed'>('all')
  const [expandedPhases, setExpandedPhases] = useState<Record<number, boolean>>({})
  const [expandedTasks, setExpandedTasks] = useState<Record<string, boolean>>({})

  // Skill quiz state
  const [startingQuizTaskId, setStartingQuizTaskId] = useState<string | null>(null)
  const [quizTask, setQuizTask] = useState<RoadmapTask | null>(null)
  const [quiz, setQuiz] = useState<SkillQuizResponse | null>(null)
  const [quizResult, setQuizResult] = useState<SkillQuizResult | null>(null)
  const [quizAnswers, setQuizAnswers] = useState<Record<string, number>>({})
  const [isSubmittingQuiz, setIsSubmittingQuiz] = useState(false)

  const loadInitialData = useCallback(async () => {
    setIsInitialLoading(true)
    try {
      const [prevRoadmap, prevGap, profile] = await Promise.all([
        roadmapService.fetchLatestRoadmap().catch((err) => {
          setError(describeApiError(err).message)
          return null
        }),
        skillGapService.fetchLatestSkillGap().catch(() => null),
        profileService.fetchProfile().catch(() => null),
      ])

      if (profile?.experience_level) {
        setExperienceLevel(profile.experience_level)
      }

      if (prevGap) {
        setLatestGap(prevGap)
        const combinedGaps = [
          ...(prevGap.analysis.missing_technical_skills ?? []),
          ...(prevGap.analysis.missing_soft_skills ?? []),
        ].filter(Boolean)
        if (combinedGaps.length > 0) {
          setSkillGaps(combinedGaps.join(', '))
        }
      }

      if (prevRoadmap) {
        setResult(prevRoadmap)
        setTargetRole(formatRoleTitle(prevRoadmap.target_role))
        setTimeFrameWeeks(prevRoadmap.time_frame_weeks)
        setWeeklyHours(prevRoadmap.weekly_hours)
        setShowConfig(false)
        const { currentPhaseNumber } = findCurrentPhaseAndTask(prevRoadmap)
        setExpandedPhases({ [currentPhaseNumber]: true })
      } else {
        setShowConfig(true)
        if (prevGap?.target_role) {
          setTargetRole(formatRoleTitle(prevGap.target_role))
        } else if (profile?.target_role) {
          setTargetRole(formatRoleTitle(profile.target_role))
        }
      }
    } finally {
      setIsInitialLoading(false)
    }
  }, [])

  useEffect(() => {
    loadInitialData()
  }, [loadInitialData])

  async function handleImportFromGaps() {
    setIsImporting(true)
    setError(null)
    setImportNotice(null)
    try {
      const [gapDoc, profile] = await Promise.all([
        skillGapService.fetchLatestSkillGap().catch(() => null),
        profileService.fetchProfile().catch(() => null),
      ])
      if (profile?.experience_level) {
        setExperienceLevel(profile.experience_level)
      }
      if (gapDoc) {
        setLatestGap(gapDoc)
        const normalized = formatRoleTitle(gapDoc.target_role)
        setTargetRole(normalized)
        const combined = [
          ...gapDoc.analysis.missing_technical_skills,
          ...gapDoc.analysis.missing_soft_skills,
        ].filter(Boolean)
        setSkillGaps(combined.join(', '))
        setImportNotice(
          `Imported ${combined.length} skills from your latest Skill Gap analysis (${normalized}).`
        )
        return
      }

      if (profile && profile.target_role) {
        const normalized = formatRoleTitle(profile.target_role)
        setTargetRole(normalized)
        setImportNotice(`Imported target role "${normalized}" from your profile.`)
        return
      }

      setError('No previous skill gap analysis or target role found. You can enter them manually.')
    } catch (err) {
      setError(describeApiError(err).message)
    } finally {
      setIsImporting(false)
    }
  }

  const canSubmit = targetRole.trim().length > 0 && !isLoading

  async function handleGenerate() {
    if (!canSubmit) return
    if (result && result.completed_tasks.length > 0 && !confirmRegenerate) {
      setConfirmRegenerate(true)
      return
    }

    setError(null)
    setImportNotice(null)
    setIsLoading(true)

    const gapsList = skillGaps
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean)

    const payload: RoadmapRequest = {
      target_role: formatRoleTitle(targetRole),
      skill_gaps: gapsList,
      time_frame_weeks: timeFrameWeeks,
      weekly_hours: weeklyHours,
      experience_level: experienceLevel,
      additional_context: additionalContext.trim() || undefined,
    }

    try {
      const next = await roadmapService.generateRoadmap(payload)
      setResult(next)
      setTargetRole(formatRoleTitle(next.target_role))
      setShowConfig(false)
      setConfirmRegenerate(false)
      const { currentPhaseNumber } = findCurrentPhaseAndTask(next)
      setExpandedPhases({ [currentPhaseNumber]: true })
    } catch (err) {
      setError(describeApiError(err).message)
    } finally {
      setIsLoading(false)
    }
  }

  async function handleStartQuiz(task: RoadmapTask) {
    if (!result) return
    setStartingQuizTaskId(task.id)
    setError(null)
    setQuizTask(task)
    setQuiz(null)
    setQuizResult(null)
    setQuizAnswers({})
    try {
      const response = await learningService.startSkillQuiz(result.id, task.id)
      setQuiz(response)
    } catch (err) {
      setError(describeApiError(err).message)
    } finally {
      setStartingQuizTaskId(null)
    }
  }

  async function handleSubmitQuiz() {
    if (!quiz) return
    setIsSubmittingQuiz(true)
    setError(null)
    try {
      const answers = quiz.questions.map((question) => ({
        question_id: question.id,
        selected_option: quizAnswers[question.id],
      }))
      const outcome = await learningService.submitSkillQuiz(quiz.id, answers)
      setQuizResult(outcome)
      if (outcome.passed) {
        setResult((current) => {
          if (!current) return current
          const updatedCompleted = current.completed_tasks.includes(outcome.task_id)
            ? current.completed_tasks
            : [...current.completed_tasks, outcome.task_id]
          const updated = { ...current, completed_tasks: updatedCompleted }
          const { currentPhaseNumber } = findCurrentPhaseAndTask(updated)
          setExpandedPhases((prev) => ({ ...prev, [currentPhaseNumber]: true }))
          return updated
        })
      }
    } catch (err) {
      setError(describeApiError(err).message)
    } finally {
      setIsSubmittingQuiz(false)
    }
  }

  const totalTasks = useMemo(() => {
    if (!result) return 0
    return result.roadmap.phases.reduce((acc, phase) => acc + phase.tasks.length, 0)
  }, [result])

  const completedCount = result?.completed_tasks.length ?? 0
  const percentage = totalTasks > 0 ? Math.round((completedCount / totalTasks) * 100) : 0

  const currentFocus = useMemo(
    () => (result ? findCurrentPhaseAndTask(result) : null),
    [result]
  )

  const focusAreas = useMemo(
    () => deriveFocusAreas(skillGaps, latestGap, result),
    [skillGaps, latestGap, result]
  )

  const experienceLabel = formatExperienceLevel(experienceLevel)

  function togglePhase(phaseNum: number) {
    setExpandedPhases((prev) => ({ ...prev, [phaseNum]: !prev[phaseNum] }))
  }

  function toggleTaskDetails(taskId: string) {
    setExpandedTasks((prev) => ({ ...prev, [taskId]: !prev[taskId] }))
  }

  return (
    <div className="mx-auto w-full max-w-4xl px-4 sm:px-6 lg:px-8 py-6 sm:py-8 space-y-6">
      {/* ── Page Header ─────────────────────────────────────────────────── */}
      <header className="pb-4 border-b border-[#E3E0D8]">
        <h1 className="text-2xl font-bold tracking-tight text-[#181715]">Roadmap</h1>
        <p className="mt-1 text-sm text-[#57534E] max-w-2xl">
          Phased learning plan with estimated study hours, milestone deliverables, and skill verification tests.
        </p>
      </header>

      {/* ── Initial Loading Skeleton ────────────────────────────────────── */}
      {isInitialLoading && (
        <div className="space-y-4" aria-busy="true" aria-label="Loading roadmap">
          <div className="bg-white rounded-xl border border-[#E3E0D8] p-6 space-y-3">
            <Skeleton className="h-5 w-40" />
            <Skeleton className="h-24 w-full rounded-lg" />
          </div>
        </div>
      )}

      {/* ── A. Role & Progress (when roadmap exists) ────────────────────── */}
      {!isInitialLoading && result && (
        <section
          aria-label="Role and progress"
          className="bg-white rounded-xl border border-[#E3E0D8] p-5 sm:p-6 shadow-card space-y-4"
        >
          <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4">
            <div className="space-y-1">
              <div className="flex flex-wrap items-center gap-2">
                <h2 className="text-lg font-bold text-[#181715]">
                  {formatRoleTitle(result.target_role)}
                </h2>
                {experienceLabel && (
                  <span className="rounded-md bg-[#FAF9F6] border border-[#E3E0D8] px-2 py-0.5 text-xs font-medium text-[#44403C]">
                    {experienceLabel}
                  </span>
                )}
              </div>
              {result.roadmap.summary && (
                <p className="text-xs sm:text-sm text-[#44403C] max-w-2xl leading-relaxed">
                  {result.roadmap.summary}
                </p>
              )}
            </div>

            <div className="text-left sm:text-right shrink-0">
              <span className="text-3xl font-bold tracking-tight text-[#181715] font-mono tabular-nums">
                {percentage}%
              </span>
              <p className="text-xs text-[#57534E] font-mono tabular-nums">
                {completedCount} of {totalTasks} tasks done
              </p>
            </div>
          </div>

          {/* Progress Bar — 0% renders a completely empty bar */}
          <div
            role="progressbar"
            aria-valuenow={percentage}
            aria-valuemin={0}
            aria-valuemax={100}
            aria-label="Overall roadmap completion"
            className="h-2 w-full overflow-hidden rounded-full bg-[#EFECE4]"
          >
            <div
              className="h-full rounded-full bg-[#181715] transition-all duration-300 ease-out"
              style={{ width: `${percentage}%` }}
            />
          </div>

          {/* Compact Parameters Row + Track Learning Days */}
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-3 border-t border-[#EDEAE2] text-xs">
            <div className="flex flex-wrap items-center gap-2 text-[#44403C]">
              <span className="font-mono tabular-nums font-medium text-[#181715]">
                {result.time_frame_weeks} weeks
              </span>
              <span aria-hidden="true" className="text-[#78716C]">·</span>
              <span className="font-mono tabular-nums font-medium text-[#181715]">
                {result.weekly_hours} h/week
              </span>
              <span aria-hidden="true" className="text-[#78716C]">·</span>
              <button
                type="button"
                onClick={() => {
                  setShowConfig((prev) => !prev)
                  setConfirmRegenerate(false)
                }}
                className="inline-flex items-center gap-1 font-medium text-[#181715] underline underline-offset-2 hover:text-[#44403C]"
              >
                <Pencil className="h-3 w-3" />
                <span>{showConfig ? 'Close' : 'Edit'}</span>
              </button>
            </div>

            <Link
              to="/calendar"
              className="inline-flex items-center gap-1.5 text-xs font-medium text-[#181715] hover:text-[#44403C] transition-colors self-start sm:self-auto"
            >
              <Calendar className="h-3.5 w-3.5 text-[#57534E]" />
              <span>Track learning days</span>
              <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </div>
        </section>
      )}

      {/* ── Configuration / Generator Form ──────────────────────────────── */}
      {!isInitialLoading && showConfig && (
        <section
          aria-label="Roadmap parameters"
          className="bg-white rounded-xl border border-[#E3E0D8] p-5 sm:p-6 shadow-card space-y-4"
        >
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-[#EDEAE2]">
            <div>
              <h2 className="text-sm font-semibold text-[#181715]">
                {result ? 'Edit roadmap parameters' : 'Create your roadmap'}
              </h2>
              <p className="text-xs text-[#57534E]">
                Set target duration, weekly hours, and focus areas from your Skill Gap results.
              </p>
            </div>

            <div className="flex items-center gap-2 self-start sm:self-auto shrink-0">
              <button
                type="button"
                onClick={handleImportFromGaps}
                disabled={isImporting}
                className="inline-flex items-center gap-1.5 rounded-lg border border-[#D4D0C7] bg-white px-3 py-1.5 text-xs font-medium text-[#181715] hover:bg-[#FAF9F6] disabled:opacity-50 transition-colors"
              >
                <Zap className="h-3.5 w-3.5 text-[#57534E]" />
                <span>{isImporting ? 'Importing…' : 'Sync from Skill Gap'}</span>
              </button>
              {result && (
                <button
                  type="button"
                  onClick={() => {
                    setShowConfig(false)
                    setConfirmRegenerate(false)
                  }}
                  className="inline-flex items-center gap-1 rounded-lg px-2.5 py-1.5 text-xs font-medium text-[#57534E] hover:bg-[#FAF9F6] hover:text-[#181715] transition-colors"
                >
                  <X className="h-3.5 w-3.5" />
                  <span>Cancel</span>
                </button>
              )}
            </div>
          </div>

          {importNotice && (
            <div className="flex items-center gap-2 rounded-lg bg-[#F0FDF4] border border-[#BBF7D0] px-3.5 py-2.5 text-xs text-[#166534]">
              <CheckCircle2 className="h-4 w-4 text-[#15803D] shrink-0" />
              <span>{importNotice}</span>
            </div>
          )}

          {result && (
            <div className="flex items-start gap-2.5 rounded-lg bg-[#FFFBEB] border border-[#FDE68A] px-3.5 py-2.5 text-xs text-[#92400E]">
              <AlertTriangle className="h-4 w-4 text-[#B45309] shrink-0 mt-0.5" />
              <span>
                Regenerating will replace your current roadmap
                {completedCount > 0
                  ? ` and reset ${completedCount} completed ${completedCount === 1 ? 'task' : 'tasks'}.`
                  : '.'}
              </span>
            </div>
          )}

          <div className="grid gap-4 md:grid-cols-2">
            <div>
              <label
                htmlFor="roadmap-role-input"
                className="block text-xs font-medium text-[#181715] mb-1.5"
              >
                Target role
              </label>
              <input
                id="roadmap-role-input"
                type="text"
                value={targetRole}
                onChange={(e) => setTargetRole(e.target.value)}
                placeholder="e.g. AI Engineer, Backend Engineer"
                className="w-full rounded-lg border border-[#D4D0C7] bg-white px-3 py-2 text-sm text-[#181715] placeholder:text-[#78716C] focus:border-[#181715] focus:outline-none focus:ring-1 focus:ring-[#181715] transition-colors"
              />
            </div>

            <div>
              <label
                htmlFor="roadmap-gaps-input"
                className="block text-xs font-medium text-[#181715] mb-1.5"
              >
                Focus areas (from Skill Gap)
              </label>
              <input
                id="roadmap-gaps-input"
                type="text"
                value={skillGaps}
                onChange={(e) => setSkillGaps(e.target.value)}
                placeholder="e.g. PyTorch, Hugging Face, asyncio"
                className="w-full rounded-lg border border-[#D4D0C7] bg-white px-3 py-2 text-sm text-[#181715] placeholder:text-[#78716C] focus:border-[#181715] focus:outline-none focus:ring-1 focus:ring-[#181715] transition-colors"
              />
            </div>

            {/* Duration Slider with accurately positioned ticks */}
            <div className="space-y-1.5">
              <div className="flex justify-between text-xs font-medium text-[#44403C]">
                <label htmlFor="roadmap-weeks-slider">Timeframe duration</label>
                <span className="font-semibold font-mono tabular-nums text-[#181715]">
                  {timeFrameWeeks} weeks
                </span>
              </div>
              <input
                id="roadmap-weeks-slider"
                type="range"
                min={2}
                max={24}
                step={2}
                value={timeFrameWeeks}
                onChange={(e) => setTimeFrameWeeks(Number(e.target.value))}
                className="w-full accent-[#181715] cursor-pointer"
              />
              <div className="relative h-4 text-[11px] font-mono tabular-nums text-[#57534E]">
                {WEEK_TICKS.map((tick) => {
                  const pct = getSliderPercent(tick, 2, 24)
                  const align =
                    pct === 0
                      ? 'translate-x-0'
                      : pct === 100
                      ? '-translate-x-full'
                      : '-translate-x-1/2'
                  return (
                    <span
                      key={tick}
                      style={{ left: `${pct}%` }}
                      className={`absolute top-0 ${align}`}
                    >
                      {tick}w
                    </span>
                  )
                })}
              </div>
            </div>

            {/* Weekly Hours Slider with accurately positioned ticks */}
            <div className="space-y-1.5">
              <div className="flex justify-between text-xs font-medium text-[#44403C]">
                <label htmlFor="roadmap-hours-slider">Weekly study commitment</label>
                <span className="font-semibold font-mono tabular-nums text-[#181715]">
                  {weeklyHours} h/week
                </span>
              </div>
              <input
                id="roadmap-hours-slider"
                type="range"
                min={5}
                max={40}
                step={5}
                value={weeklyHours}
                onChange={(e) => setWeeklyHours(Number(e.target.value))}
                className="w-full accent-[#181715] cursor-pointer"
              />
              <div className="relative h-4 text-[11px] font-mono tabular-nums text-[#57534E]">
                {HOUR_TICKS.map((tick) => {
                  const pct = getSliderPercent(tick, 5, 40)
                  const align =
                    pct === 0
                      ? 'translate-x-0'
                      : pct === 100
                      ? '-translate-x-full'
                      : '-translate-x-1/2'
                  return (
                    <span
                      key={tick}
                      style={{ left: `${pct}%` }}
                      className={`absolute top-0 ${align}`}
                    >
                      {tick}h
                    </span>
                  )
                })}
              </div>
            </div>
          </div>

          <div>
            <label
              htmlFor="roadmap-notes-input"
              className="block text-xs font-medium text-[#181715] mb-1.5"
            >
              Additional goals or notes (optional)
            </label>
            <input
              id="roadmap-notes-input"
              type="text"
              value={additionalContext}
              onChange={(e) => setAdditionalContext(e.target.value)}
              placeholder="e.g. Prioritize production deployment projects before interviews"
              className="w-full rounded-lg border border-[#D4D0C7] bg-white px-3 py-2 text-sm text-[#181715] placeholder:text-[#78716C] focus:border-[#181715] focus:outline-none focus:ring-1 focus:ring-[#181715] transition-colors"
            />
          </div>

          {error && (
            <div
              role="alert"
              className="flex items-start gap-2.5 rounded-lg bg-[#FEF2F2] border border-[#FECACA] px-3.5 py-2.5 text-xs font-medium text-[#991B1B]"
            >
              <AlertCircle className="h-4 w-4 shrink-0 text-[#B91C1C] mt-0.5" />
              <span>{error}</span>
            </div>
          )}

          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-2 border-t border-[#EDEAE2]">
            <p className="text-xs text-[#57534E]">
              {!targetRole.trim()
                ? 'Add a target role to generate your roadmap.'
                : confirmRegenerate
                ? 'Click confirm to replace your existing roadmap and reset completed tasks.'
                : 'Generates a phased learning plan tailored to your target role.'}
            </p>

            <button
              type="button"
              onClick={handleGenerate}
              disabled={!canSubmit}
              className="inline-flex items-center justify-center gap-2 rounded-lg bg-[#181715] px-4 py-2 text-xs font-semibold text-white shadow-xs hover:bg-[#292524] disabled:opacity-45 disabled:pointer-events-none transition-colors shrink-0"
            >
              {isLoading ? (
                <>
                  <RefreshCw className="h-3.5 w-3.5 animate-spin" />
                  <span>Generating roadmap…</span>
                </>
              ) : (
                <>
                  <Layers className="h-3.5 w-3.5" />
                  <span>
                    {confirmRegenerate
                      ? 'Confirm regenerate'
                      : result
                      ? 'Regenerate roadmap'
                      : 'Generate roadmap'}
                  </span>
                </>
              )}
            </button>
          </div>
        </section>
      )}

      {/* ── Error Banner when Config Closed ─────────────────────────────── */}
      {!isInitialLoading && !showConfig && error && (
        <div
          role="alert"
          className="flex items-start gap-2.5 rounded-xl bg-[#FEF2F2] border border-[#FECACA] px-4 py-3 text-xs font-medium text-[#991B1B]"
        >
          <AlertCircle className="h-4 w-4 shrink-0 text-[#B91C1C] mt-0.5" />
          <span>{error}</span>
        </div>
      )}

      {/* ── Main Roadmap Sections (B through E) ─────────────────────────── */}
      {!isInitialLoading && result && currentFocus && (
        <motion.div
          initial={shouldReduceMotion ? false : { opacity: 0, y: 6 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.25, ease: [0.16, 1, 0.3, 1] }}
          className="space-y-6"
        >
          {/* ── B. Current Week & Actionable Task ───────────────────────── */}
          <section
            aria-label="Current task"
            className="bg-white rounded-xl border border-[#E3E0D8] p-5 sm:p-6 shadow-card space-y-4"
          >
            <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-[#EDEAE2]">
              <div>
                <p className="text-xs font-medium text-[#57534E]">
                  Up next · Phase {currentFocus.currentPhaseNumber} ({currentFocus.phaseWeekRange})
                </p>
                <h2 className="text-base font-semibold text-[#181715]">
                  {currentFocus.currentTask
                    ? currentFocus.currentTask.title
                    : 'All roadmap tasks completed'}
                </h2>
              </div>

              {currentFocus.currentTask && (
                <div className="flex items-center gap-2 shrink-0">
                  <span className="inline-flex items-center gap-1 rounded-md bg-[#FAF9F6] border border-[#E3E0D8] px-2.5 py-1 text-xs font-mono tabular-nums text-[#44403C]">
                    <Clock className="h-3 w-3 text-[#57534E]" />
                    <span>{currentFocus.currentTask.estimated_hours}h</span>
                  </span>
                  <span className="rounded-md bg-[#FFFBEB] border border-[#FDE68A] px-2.5 py-1 text-xs font-medium text-[#92400E]">
                    In progress
                  </span>
                </div>
              )}
            </div>

            {currentFocus.currentTask ? (
              <div className="space-y-4">
                <p className="text-sm text-[#44403C] leading-relaxed">
                  {currentFocus.currentTask.description}
                </p>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                  {currentFocus.currentTask.action && (
                    <div className="rounded-lg bg-[#FAF9F6] border border-[#EDEAE2] p-3 text-[#44403C]">
                      <span className="font-semibold text-[#181715]">Action: </span>
                      {currentFocus.currentTask.action}
                    </div>
                  )}
                  {currentFocus.currentTask.milestone && (
                    <div className="rounded-lg bg-[#FAF9F6] border border-[#EDEAE2] p-3 text-[#44403C]">
                      <span className="font-semibold text-[#181715]">Acceptance criteria: </span>
                      {currentFocus.currentTask.milestone}
                    </div>
                  )}
                </div>

                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-1">
                  <div className="text-xs text-[#57534E]">
                    {currentFocus.currentTask.skill && (
                      <span>
                        Skill: <strong className="text-[#181715]">{currentFocus.currentTask.skill}</strong>
                      </span>
                    )}
                    {currentFocus.currentTask.resource && (() => {
                      const res = parseResourceUrl(currentFocus.currentTask.resource)
                      return (
                        <span className="ml-3">
                          Resource:{' '}
                          {res.url ? (
                            <a
                              href={res.url}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="inline-flex items-center gap-1 font-medium text-[#181715] underline underline-offset-2"
                            >
                              <span>{res.label}</span>
                              <ExternalLink className="h-3 w-3" />
                            </a>
                          ) : (
                            <span className="text-[#44403C]">{res.label}</span>
                          )}
                        </span>
                      )
                    })()}
                  </div>

                  <button
                    type="button"
                    onClick={() => handleStartQuiz(currentFocus.currentTask!)}
                    disabled={startingQuizTaskId === currentFocus.currentTask.id}
                    className="inline-flex items-center justify-center gap-2 rounded-lg bg-[#181715] px-4 py-2 text-xs font-semibold text-white shadow-xs hover:bg-[#292524] disabled:opacity-50 transition-colors shrink-0"
                  >
                    {startingQuizTaskId === currentFocus.currentTask.id
                      ? 'Preparing skill test…'
                      : 'Take skill test'}
                  </button>
                </div>
              </div>
            ) : (
              <p className="text-sm text-[#44403C]">
                You have verified every task in this roadmap. You can update your parameters to plan the next set of skills.
              </p>
            )}
          </section>

          {/* ── Inline Skill Verification Quiz Panel ────────────────────── */}
          {quizTask && (
            <section
              aria-label="Skill verification test"
              className="bg-white rounded-xl border border-[#D4D0C7] p-5 sm:p-6 shadow-card space-y-4"
            >
              <div className="flex items-start justify-between gap-4 pb-3 border-b border-[#EDEAE2]">
                <div>
                  <p className="text-xs font-medium text-[#57534E]">
                    Skill test · {quizTask.skill || quizTask.title}
                  </p>
                  <h3 className="mt-0.5 text-base font-semibold text-[#181715]">
                    {quizTask.title}
                  </h3>
                  <p className="mt-0.5 text-xs text-[#57534E]">
                    Score 70% or higher to mark this task verified and update your progress.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    setQuizTask(null)
                    setQuiz(null)
                    setQuizResult(null)
                    setError(null)
                  }}
                  className="rounded-lg border border-[#D4D0C7] bg-white px-3 py-1.5 text-xs font-medium text-[#181715] hover:bg-[#FAF9F6]"
                >
                  Close
                </button>
              </div>

              {!quiz && !quizResult && startingQuizTaskId === quizTask.id && (
                <div className="flex items-center gap-2 text-xs text-[#57534E]">
                  <RefreshCw className="h-3.5 w-3.5 animate-spin" />
                  <span>Generating quiz questions for this task…</span>
                </div>
              )}

              {!quiz && !quizResult && startingQuizTaskId !== quizTask.id && error && (
                <button
                  type="button"
                  onClick={() => handleStartQuiz(quizTask)}
                  className="rounded-lg bg-[#181715] px-3.5 py-2 text-xs font-semibold text-white hover:bg-[#292524]"
                >
                  Retry quiz generation
                </button>
              )}

              {quiz && !quizResult && (
                <div className="space-y-4">
                  {quiz.questions.map((question, index) => (
                    <fieldset
                      key={question.id}
                      className="rounded-lg border border-[#E3E0D8] p-4 space-y-2.5"
                    >
                      <legend className="px-1 text-xs font-semibold text-[#181715]">
                        {index + 1}. {question.question}
                      </legend>
                      <div className="grid gap-2 sm:grid-cols-2">
                        {question.options.map((option, optionIndex) => (
                          <label
                            key={`${question.id}-${optionIndex}`}
                            className={`flex cursor-pointer items-start gap-2 rounded-lg border p-2.5 text-xs transition-colors ${
                              quizAnswers[question.id] === optionIndex
                                ? 'border-[#181715] bg-[#FAF9F6] text-[#181715] font-medium'
                                : 'border-[#EDEAE2] text-[#44403C] hover:bg-[#FAF9F6]'
                            }`}
                          >
                            <input
                              type="radio"
                              name={question.id}
                              checked={quizAnswers[question.id] === optionIndex}
                              onChange={() =>
                                setQuizAnswers((current) => ({
                                  ...current,
                                  [question.id]: optionIndex,
                                }))
                              }
                              className="mt-0.5 accent-[#181715]"
                            />
                            <span>{option}</span>
                          </label>
                        ))}
                      </div>
                    </fieldset>
                  ))}

                  <button
                    type="button"
                    onClick={handleSubmitQuiz}
                    disabled={
                      isSubmittingQuiz ||
                      quiz.questions.some((q) => quizAnswers[q.id] === undefined)
                    }
                    className="rounded-lg bg-[#181715] px-4 py-2 text-xs font-semibold text-white hover:bg-[#292524] disabled:opacity-45 disabled:pointer-events-none"
                  >
                    {isSubmittingQuiz ? 'Scoring answers…' : 'Submit skill test'}
                  </button>
                </div>
              )}

              {quizResult && (
                <div
                  className={`rounded-lg border p-4 space-y-2 ${
                    quizResult.passed
                      ? 'border-[#BBF7D0] bg-[#F0FDF4] text-[#166534]'
                      : 'border-[#FDE68A] bg-[#FFFBEB] text-[#92400E]'
                  }`}
                >
                  <p className="text-sm font-semibold">
                    {quizResult.passed ? 'Skill verified' : 'Not passed yet'}
                  </p>
                  <p className="text-xs">
                    Score: <span className="font-mono tabular-nums">{quizResult.score}%</span> (
                    {quizResult.correct_answers}/{quizResult.total_questions}).{' '}
                    {quizResult.passed
                      ? 'This task is marked complete and your progress has been updated.'
                      : 'You need 70% or higher to verify this skill. Review the task materials and try again.'}
                  </p>
                  <div className="flex flex-wrap gap-2 pt-1">
                    {!quizResult.passed && (
                      <button
                        type="button"
                        onClick={() => handleStartQuiz(quizTask)}
                        className="rounded-lg bg-[#181715] px-3 py-1.5 text-xs font-semibold text-white hover:bg-[#292524]"
                      >
                        Retake skill test
                      </button>
                    )}
                    <Link
                      to="/dashboard"
                      className="rounded-lg border border-current/25 px-3 py-1.5 text-xs font-medium hover:bg-white/60"
                    >
                      View dashboard
                    </Link>
                  </div>
                </div>
              )}
            </section>
          )}

          {/* ── C. Upcoming & Phased Curriculum ─────────────────────────── */}
          <section aria-label="Roadmap phases" className="space-y-3">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
              <h2 className="text-base font-semibold text-[#181715]">Phases</h2>
              <div className="inline-flex rounded-lg border border-[#E3E0D8] bg-white p-0.5 self-start sm:self-auto">
                {(['all', 'pending', 'completed'] as const).map((mode) => (
                  <button
                    key={mode}
                    type="button"
                    onClick={() => setFilter(mode)}
                    className={`rounded-md px-2.5 py-1 text-xs font-medium capitalize transition-colors ${
                      filter === mode
                        ? 'bg-[#FAF9F6] text-[#181715] font-semibold'
                        : 'text-[#57534E] hover:text-[#181715]'
                    }`}
                  >
                    {mode}
                  </button>
                ))}
              </div>
            </div>

            <div className="space-y-3">
              {result.roadmap.phases.map((phase) => {
                const isExpanded = Boolean(expandedPhases[phase.phase_number])
                const weekRange = getPhaseWeekRange(result.roadmap.phases, phase.phase_number)
                const completedInPhase = phase.tasks.filter((t) =>
                  result.completed_tasks.includes(t.id)
                ).length

                const phaseTasks = phase.tasks.filter((task) => {
                  const isDone = result.completed_tasks.includes(task.id)
                  if (filter === 'pending') return !isDone
                  if (filter === 'completed') return isDone
                  return true
                })

                return (
                  <div
                    key={phase.phase_number}
                    className="bg-white rounded-xl border border-[#E3E0D8] shadow-card overflow-hidden"
                  >
                    <button
                      type="button"
                      onClick={() => togglePhase(phase.phase_number)}
                      aria-expanded={isExpanded}
                      className="w-full px-5 py-4 flex items-center justify-between gap-4 text-left hover:bg-[#FAF9F6] transition-colors"
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-md bg-[#FAF9F6] border border-[#E3E0D8] text-xs font-semibold font-mono tabular-nums text-[#181715]">
                          {phase.phase_number}
                        </span>
                        <div className="min-w-0">
                          <h3 className="text-sm font-semibold text-[#181715] truncate">
                            {phase.name}
                          </h3>
                          <p className="text-xs text-[#57534E] truncate">
                            {weekRange} ({phase.duration_weeks}{' '}
                            {phase.duration_weeks === 1 ? 'week' : 'weeks'}) · {phase.focus}
                          </p>
                        </div>
                      </div>

                      <div className="flex items-center gap-3 shrink-0">
                        <span className="text-xs font-mono tabular-nums text-[#57534E]">
                          {completedInPhase}/{phase.tasks.length} done
                        </span>
                        <ChevronDown
                          className={`h-4 w-4 text-[#57534E] transition-transform duration-200 ${
                            isExpanded ? 'rotate-180' : ''
                          }`}
                        />
                      </div>
                    </button>

                    {isExpanded && (
                      <div className="border-t border-[#EDEAE2] divide-y divide-[#EDEAE2]">
                        {phaseTasks.map((task) => {
                          const isCompleted = result.completed_tasks.includes(task.id)
                          const isTaskOpen = Boolean(expandedTasks[task.id])
                          const resourceInfo = task.resource
                            ? parseResourceUrl(task.resource)
                            : null

                          return (
                            <article key={task.id} className="px-5 py-4 space-y-2.5">
                              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                                <div className="flex items-start gap-2.5 min-w-0 flex-1">
                                  {isCompleted ? (
                                    <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-[#15803D]" />
                                  ) : (
                                    <Circle className="mt-0.5 h-4 w-4 shrink-0 text-[#A8A29E]" />
                                  )}
                                  <div className="min-w-0 space-y-0.5">
                                    <button
                                      type="button"
                                      onClick={() => toggleTaskDetails(task.id)}
                                      aria-expanded={isTaskOpen}
                                      className="text-left text-sm font-medium text-[#181715] hover:underline underline-offset-2"
                                    >
                                      {task.title}
                                    </button>
                                    <p className="text-xs text-[#57534E]">
                                      {task.skill ? `${task.skill} · ` : ''}
                                      <span className="font-mono tabular-nums">
                                        {task.estimated_hours}h
                                      </span>
                                      {isCompleted ? ' · Verified' : ''}
                                    </p>
                                  </div>
                                </div>

                                <div className="flex items-center gap-2 pl-6 sm:pl-0 shrink-0">
                                  <button
                                    type="button"
                                    onClick={() => toggleTaskDetails(task.id)}
                                    className="text-xs font-medium text-[#57534E] hover:text-[#181715] px-2 py-1"
                                  >
                                    {isTaskOpen ? 'Hide details' : 'Details'}
                                  </button>
                                  {!isCompleted ? (
                                    <button
                                      type="button"
                                      onClick={() => handleStartQuiz(task)}
                                      disabled={startingQuizTaskId === task.id}
                                      className="rounded-lg border border-[#D4D0C7] bg-white px-3 py-1.5 text-xs font-medium text-[#181715] hover:bg-[#FAF9F6] disabled:opacity-50 transition-colors"
                                    >
                                      {startingQuizTaskId === task.id
                                        ? 'Preparing…'
                                        : 'Take skill test'}
                                    </button>
                                  ) : (
                                    <span className="rounded-md bg-[#F0FDF4] border border-[#BBF7D0] px-2.5 py-1 text-xs font-medium text-[#166534]">
                                      Verified
                                    </span>
                                  )}
                                </div>
                              </div>

                              {isTaskOpen && (
                                <div className="ml-6 rounded-lg bg-[#FAF9F6] border border-[#EDEAE2] p-3.5 space-y-2 text-xs text-[#44403C]">
                                  {task.description && (
                                    <p className="leading-relaxed">{task.description}</p>
                                  )}
                                  {task.action && (
                                    <p>
                                      <span className="font-semibold text-[#181715]">Outcome / action: </span>
                                      {task.action}
                                    </p>
                                  )}
                                  {task.milestone && (
                                    <p>
                                      <span className="font-semibold text-[#181715]">Milestone: </span>
                                      {task.milestone}
                                    </p>
                                  )}
                                  {resourceInfo && (
                                    <p>
                                      <span className="font-semibold text-[#181715]">Resource: </span>
                                      {resourceInfo.url ? (
                                        <a
                                          href={resourceInfo.url}
                                          target="_blank"
                                          rel="noopener noreferrer"
                                          className="inline-flex items-center gap-1 font-medium text-[#181715] underline underline-offset-2"
                                        >
                                          <span>{resourceInfo.label}</span>
                                          <ExternalLink className="h-3 w-3" />
                                        </a>
                                      ) : (
                                        <span>{resourceInfo.label}</span>
                                      )}
                                    </p>
                                  )}
                                  {task.source_refs && task.source_refs.length > 0 && (
                                    <p>
                                      <span className="font-semibold text-[#181715]">References: </span>
                                      {task.source_refs.join(', ')}
                                    </p>
                                  )}
                                </div>
                              )}
                            </article>
                          )
                        })}

                        {phaseTasks.length === 0 && (
                          <p className="px-5 py-4 text-center text-xs text-[#57534E]">
                            No tasks match the current filter ({filter}).
                          </p>
                        )}
                      </div>
                    )}
                  </div>
                )
              })}
            </div>
          </section>

          {/* ── D. Sources ──────────────────────────────────────────────── */}
          {result.sources && result.sources.length > 0 && (
            <GroundedSourcesSection
              sources={result.sources}
              title="Learning sources"
              subtitle="Reference guides and documentation consulted when building this roadmap."
            />
          )}

          {/* ── E. Focus Areas ──────────────────────────────────────────── */}
          <section
            aria-label="Focus areas"
            className="bg-white rounded-xl border border-[#E3E0D8] p-5 shadow-card space-y-2.5"
          >
            <div className="flex items-center justify-between gap-2">
              <h2 className="text-sm font-semibold text-[#181715]">Focus areas</h2>
              <Link
                to="/skill-gap"
                className="text-xs font-medium text-[#57534E] hover:text-[#181715] underline underline-offset-2"
              >
                View Skill Gap
              </Link>
            </div>
            {focusAreas.length > 0 ? (
              <div className="flex flex-wrap gap-1.5">
                {focusAreas.map((area) => (
                  <span
                    key={area}
                    className="rounded-md bg-[#FAF9F6] border border-[#E3E0D8] px-2.5 py-1 text-xs font-medium text-[#181715]"
                  >
                    {area}
                  </span>
                ))}
              </div>
            ) : (
              <p className="text-xs text-[#57534E]">
                No Skill Gap focus areas were linked to this roadmap.
              </p>
            )}
          </section>
        </motion.div>
      )}
    </div>
  )
}
