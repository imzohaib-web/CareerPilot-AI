import { useCallback, useEffect, useMemo, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { motion, useReducedMotion } from 'framer-motion'
import {
  AlertCircle,
  ArrowRight,
  CheckCircle2,
  FileText,
  Map,
  Pencil,
  RefreshCw,
  Target,
  X,
} from 'lucide-react'

import { GroundedSourcesSection } from '../components/common/GroundedSourcesSection'
import { ProgressRing } from '../components/ui/ProgressRing'
import { Skeleton } from '../components/ui/Skeleton'
import { describeApiError } from '../services/apiClient'
import * as profileService from '../services/profile'
import * as resumeService from '../services/resume'
import * as skillGapService from '../services/skillGap'
import type {
  ResumeAnalysisResponse,
  SkillGapRequest,
  SkillGapResponse,
} from '../types'
import {
  buildMatchBreakdown,
  formatRoleTitle,
  formatSkillGapDate,
  normalizeSecondPerson,
  reconcileSkillGaps,
  type ReconciledSkillItem,
  type SkillMatchStatus,
} from '../utils/skillGapInsights'

export function SkillGapPage() {
  const navigate = useNavigate()
  const shouldReduceMotion = useReducedMotion()

  // Form inputs
  const [resumeData, setResumeData] = useState('')
  const [targetRole, setTargetRole] = useState('')
  const [targetJobDescription, setTargetJobDescription] = useState('')

  // Context & UI state
  const [isInitialLoading, setIsInitialLoading] = useState(true)
  const [isLoading, setIsLoading] = useState(false)
  const [result, setResult] = useState<SkillGapResponse | null>(null)
  const [isEditingInputs, setIsEditingInputs] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [validationError, setValidationError] = useState<string | null>(null)

  // Resume pre-fill tracking
  const [resumeDoc, setResumeDoc] = useState<ResumeAnalysisResponse | null>(null)
  const [hasResume, setHasResume] = useState(true)
  const [skillsPrefilledFromResume, setSkillsPrefilledFromResume] = useState(false)

  const loadInitialData = useCallback(async () => {
    setIsInitialLoading(true)
    try {
      const [latestGap, latestResume, profile] = await Promise.all([
        skillGapService.fetchLatestSkillGap().catch((err) => {
          setError(describeApiError(err).message)
          return null
        }),
        resumeService.fetchLatestResume().catch(() => null),
        profileService.fetchProfile().catch(() => null),
      ])

      if (latestResume) {
        setHasResume(true)
        setResumeDoc(latestResume)
        const parts: string[] = []
        if (latestResume.analysis.skills_detected.length > 0) {
          parts.push(`Skills: ${latestResume.analysis.skills_detected.join(', ')}`)
        }
        if (latestResume.analysis.summary) {
          parts.push(latestResume.analysis.summary)
        }
        if (parts.length > 0) {
          setResumeData(parts.join('\n\n'))
          setSkillsPrefilledFromResume(true)
        }
      } else {
        setHasResume(false)
      }

      if (latestGap) {
        setResult(latestGap)
        // Always sync inputs with the displayed analysis so inputs are transparent
        setTargetRole(formatRoleTitle(latestGap.target_role))
        setTargetJobDescription(latestGap.target_job_description)
        setIsEditingInputs(false)
      } else if (profile?.target_role) {
        setTargetRole((prev) => prev || formatRoleTitle(profile.target_role))
      }
    } finally {
      setIsInitialLoading(false)
    }
  }, [])

  useEffect(() => {
    loadInitialData()
  }, [loadInitialData])

  const hasRoleAndJd = targetRole.trim().length > 0 && targetJobDescription.trim().length > 0
  const hasAllInputs = hasRoleAndJd && resumeData.trim().length > 0
  const canSubmit = hasAllInputs && !isLoading

  const disabledReason = !hasRoleAndJd
    ? 'Add a role and job description to run.'
    : !resumeData.trim()
    ? 'Add your current skills or upload a resume to run.'
    : null

  async function handleSubmit(e?: React.FormEvent) {
    if (e) e.preventDefault()
    setValidationError(null)
    setError(null)

    if (!hasRoleAndJd) {
      setValidationError('Add a role and job description to run.')
      return
    }
    if (!resumeData.trim()) {
      setValidationError('Add your current skills or background before running the analysis.')
      return
    }
    if (isLoading) return

    setIsLoading(true)
    const normalizedRole = formatRoleTitle(targetRole)
    const payload: SkillGapRequest = {
      resume_data: resumeData.trim(),
      target_role: normalizedRole,
      target_job_description: targetJobDescription.trim(),
    }

    try {
      const next = await skillGapService.analyzeSkillGap(payload)
      setResult(next)
      setTargetRole(formatRoleTitle(next.target_role))
      setTargetJobDescription(next.target_job_description)
      setIsEditingInputs(false)
    } catch (err) {
      setError(describeApiError(err).message)
    } finally {
      setIsLoading(false)
    }
  }

  // Reconciled skills and breakdown
  const reconciledItems = useMemo(
    () => (result ? reconcileSkillGaps(result, resumeDoc, resumeData) : []),
    [result, resumeDoc, resumeData]
  )

  const breakdown = useMemo(
    () => (result ? buildMatchBreakdown(result.analysis.match_score, reconciledItems) : null),
    [result, reconciledItems]
  )

  const showExpandedForm = !result || isEditingInputs

  return (
    <div className="mx-auto w-full max-w-4xl px-4 sm:px-6 lg:px-8 py-6 sm:py-8 space-y-6">
      {/* ── Page Header ─────────────────────────────────────────────────── */}
      <header className="pb-4 border-b border-[#E3E0D8]">
        <h1 className="text-2xl font-bold tracking-tight text-[#181715]">Skill gap</h1>
        <p className="mt-1 text-sm text-[#57534E] max-w-2xl">
          Compare your resume skills against a target role to see what matches, what evidence is missing, and what to learn first.
        </p>
      </header>

      {/* ── Prerequisite Banner if No Resume ────────────────────────────── */}
      {!isInitialLoading && !hasResume && (
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 rounded-xl border border-[#FDE68A] bg-[#FFFBEB] px-4 py-3.5">
          <div className="flex items-start gap-2.5">
            <FileText className="h-4 w-4 text-[#B45309] shrink-0 mt-0.5" />
            <div>
              <p className="text-xs font-semibold text-[#92400E]">No resume uploaded yet</p>
              <p className="text-xs text-[#92400E]/90 mt-0.5">
                Upload your resume to pre-fill your skills automatically, or paste your skills below.
              </p>
            </div>
          </div>
          <Link
            to="/resume"
            className="inline-flex items-center gap-1.5 rounded-lg border border-[#D4D0C7] bg-white px-3 py-1.5 text-xs font-medium text-[#181715] hover:bg-[#FAF9F6] transition-colors shrink-0 self-start sm:self-auto"
          >
            <span>Go to Resume</span>
            <ArrowRight className="h-3.5 w-3.5" />
          </Link>
        </div>
      )}

      {/* ── Initial Loading Skeleton ────────────────────────────────────── */}
      {isInitialLoading && (
        <div className="space-y-4" aria-busy="true" aria-label="Loading skill gap analysis">
          <div className="bg-white rounded-xl border border-[#E3E0D8] p-6 space-y-3">
            <Skeleton className="h-5 w-48" />
            <Skeleton className="h-24 w-full rounded-lg" />
          </div>
        </div>
      )}

      {/* ── A. Compact Analysis Context (or Expanded Input Form) ────────── */}
      {!isInitialLoading && (
        <section aria-label="Analysis context" className="space-y-3">
          {skillsPrefilledFromResume && (
            <div className="flex items-center gap-2 rounded-lg bg-[#FAF9F6] border border-[#E3E0D8] px-3.5 py-2 text-xs text-[#44403C]">
              <CheckCircle2 className="h-3.5 w-3.5 text-[#15803D] shrink-0" />
              <span>Skills filled from your latest resume</span>
            </div>
          )}

          {result && !showExpandedForm ? (
            <div className="bg-white rounded-xl border border-[#E3E0D8] px-4 sm:px-5 py-3.5 shadow-card space-y-2.5">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div className="flex flex-wrap items-center gap-x-2 gap-y-1 min-w-0">
                  <span className="text-sm font-semibold text-[#181715]">
                    {formatRoleTitle(result.target_role)}
                  </span>
                  <span className="text-[#78716C]" aria-hidden="true">·</span>
                  <span className="text-xs text-[#57534E] font-mono tabular-nums">
                    {formatSkillGapDate(result.created_at)}
                  </span>
                </div>

                <button
                  type="button"
                  onClick={() => setIsEditingInputs(true)}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-[#D4D0C7] bg-white px-3 py-1.5 text-xs font-medium text-[#181715] hover:bg-[#FAF9F6] transition-colors self-start sm:self-auto shrink-0"
                >
                  <Pencil className="h-3.5 w-3.5 text-[#57534E]" />
                  <span>Edit</span>
                </button>
              </div>

              {result.target_job_description && (
                <p className="text-xs text-[#57534E] line-clamp-2 border-t border-[#EDEAE2] pt-2.5">
                  <span className="font-medium text-[#44403C]">Role requirements evaluated: </span>
                  {result.target_job_description}
                </p>
              )}
            </div>
          ) : (
            <form
              onSubmit={handleSubmit}
              className="bg-white rounded-xl border border-[#E3E0D8] p-5 sm:p-6 shadow-card space-y-4"
            >
              <div className="flex items-center justify-between pb-3 border-b border-[#EDEAE2]">
                <div className="flex items-center gap-2">
                  <Target className="h-4 w-4 text-[#181715]" />
                  <h2 className="text-sm font-semibold text-[#181715]">
                    {result ? 'Edit role and requirements' : 'Target role and requirements'}
                  </h2>
                </div>
                {result && (
                  <button
                    type="button"
                    onClick={() => {
                      setIsEditingInputs(false)
                      setTargetRole(formatRoleTitle(result.target_role))
                      setTargetJobDescription(result.target_job_description)
                      setValidationError(null)
                    }}
                    className="inline-flex items-center gap-1 rounded-lg px-2.5 py-1 text-xs font-medium text-[#57534E] hover:bg-[#FAF9F6] hover:text-[#181715] transition-colors"
                  >
                    <X className="h-3.5 w-3.5" />
                    <span>Cancel</span>
                  </button>
                )}
              </div>

              <div className="space-y-4">
                <div>
                  <label
                    htmlFor="target-role-input"
                    className="block text-xs font-medium text-[#181715] mb-1.5"
                  >
                    Target role title
                  </label>
                  <input
                    id="target-role-input"
                    type="text"
                    value={targetRole}
                    onChange={(e) => {
                      setTargetRole(e.target.value)
                      if (validationError) setValidationError(null)
                    }}
                    placeholder="e.g. AI Engineer, Backend Engineer"
                    className="w-full rounded-lg border border-[#D4D0C7] bg-white px-3 py-2 text-sm text-[#181715] placeholder:text-[#78716C] focus:border-[#181715] focus:outline-none focus:ring-1 focus:ring-[#181715] transition-colors"
                  />
                </div>

                <div>
                  <label
                    htmlFor="target-jd-input"
                    className="block text-xs font-medium text-[#181715] mb-1.5"
                  >
                    Target job description or requirements
                  </label>
                  <textarea
                    id="target-jd-input"
                    rows={5}
                    value={targetJobDescription}
                    onChange={(e) => {
                      setTargetJobDescription(e.target.value)
                      if (validationError) setValidationError(null)
                    }}
                    placeholder="Paste the job description or key technical and collaboration requirements..."
                    className="w-full rounded-lg border border-[#D4D0C7] bg-white px-3 py-2 text-sm text-[#181715] placeholder:text-[#78716C] focus:border-[#181715] focus:outline-none focus:ring-1 focus:ring-[#181715] transition-colors leading-relaxed"
                  />
                </div>

                <div>
                  <label
                    htmlFor="resume-skills-input"
                    className="block text-xs font-medium text-[#181715] mb-1.5"
                  >
                    Your current skills and background
                  </label>
                  <textarea
                    id="resume-skills-input"
                    rows={4}
                    value={resumeData}
                    onChange={(e) => {
                      setResumeData(e.target.value)
                      if (validationError) setValidationError(null)
                    }}
                    placeholder="Your skills inventory or resume summary..."
                    className="w-full rounded-lg border border-[#D4D0C7] bg-white px-3 py-2 text-sm text-[#181715] placeholder:text-[#78716C] focus:border-[#181715] focus:outline-none focus:ring-1 focus:ring-[#181715] transition-colors leading-relaxed"
                  />
                </div>
              </div>

              {(validationError || error) && (
                <div
                  role="alert"
                  className="flex items-start gap-2.5 rounded-lg bg-[#FEF2F2] border border-[#FECACA] px-3.5 py-2.5 text-xs font-medium text-[#991B1B]"
                >
                  <AlertCircle className="h-4 w-4 shrink-0 text-[#B91C1C] mt-0.5" />
                  <span>{validationError || error}</span>
                </div>
              )}

              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-2 border-t border-[#EDEAE2]">
                <p className="text-xs text-[#57534E]">
                  {disabledReason ? disabledReason : 'Ready to compare your skills against this role.'}
                </p>

                <button
                  type="submit"
                  disabled={!canSubmit}
                  className="w-full sm:w-auto inline-flex items-center justify-center gap-2 rounded-lg bg-[#181715] px-4 py-2 text-xs font-semibold text-white shadow-xs hover:bg-[#292524] transition-colors disabled:opacity-45 disabled:pointer-events-none shrink-0"
                >
                  {isLoading ? (
                    <>
                      <RefreshCw className="h-3.5 w-3.5 animate-spin" />
                      <span>Benchmarking skills…</span>
                    </>
                  ) : (
                    <>
                      <Target className="h-3.5 w-3.5" />
                      <span>Run gap analysis</span>
                    </>
                  )}
                </button>
              </div>
            </form>
          )}
        </section>
      )}

      {/* ── Error Banner when collapsed ─────────────────────────────────── */}
      {!isInitialLoading && result && !showExpandedForm && error && (
        <div
          role="alert"
          className="flex items-start gap-2.5 rounded-xl bg-[#FEF2F2] border border-[#FECACA] px-4 py-3 text-xs font-medium text-[#991B1B]"
        >
          <AlertCircle className="h-4 w-4 shrink-0 text-[#B91C1C] mt-0.5" />
          <span>{error}</span>
        </div>
      )}

      {/* ── Empty State Before First Analysis ───────────────────────────── */}
      {!isInitialLoading && !result && (
        <section
          aria-label="Empty state"
          className="bg-white rounded-xl border border-[#E3E0D8] p-8 text-center space-y-2 shadow-card"
        >
          <p className="text-sm font-semibold text-[#181715]">No skill gap analysis yet</p>
          <p className="text-xs text-[#57534E] max-w-md mx-auto leading-relaxed">
            Enter a target role and paste the job description above to see how your current skills compare and which gaps to prioritize.
          </p>
        </section>
      )}

      {/* ── Results Hierarchy (B through E) ─────────────────────────────── */}
      {!isInitialLoading && result && breakdown && (
        <motion.div
          initial={shouldReduceMotion ? false : { opacity: 0, y: 6 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.25, ease: [0.16, 1, 0.3, 1] }}
          className="space-y-6"
        >
          {/* ── B. Match Breakdown ──────────────────────────────────────── */}
          <MatchBreakdownSection
            score={result.analysis.match_score}
            summary={result.analysis.summary}
            breakdown={breakdown}
          />

          {/* ── C. Ranked Skill Gap Table ───────────────────────────────── */}
          <RankedSkillGapSection items={reconciledItems} />

          {/* ── D. Generate Roadmap ─────────────────────────────────────── */}
          <section
            aria-label="Generate roadmap"
            className="bg-white rounded-xl border border-[#E3E0D8] p-5 sm:p-6 shadow-card flex flex-col sm:flex-row sm:items-center justify-between gap-4"
          >
            <div className="space-y-1">
              <p className="text-xs font-medium text-[#57534E]">Next step</p>
              <h2 className="text-base font-semibold text-[#181715]">
                Generate a learning roadmap from these gaps
              </h2>
              <p className="text-sm text-[#44403C] max-w-xl leading-relaxed">
                Turn your prioritized missing and partial skills into a structured week-by-week study plan.
              </p>
            </div>
            <button
              type="button"
              onClick={() => navigate('/roadmap')}
              className="inline-flex items-center justify-center gap-2 rounded-lg bg-[#181715] px-4 py-2.5 text-sm font-semibold text-white shadow-xs hover:bg-[#292524] transition-colors shrink-0"
            >
              <Map className="h-4 w-4" />
              <span>Generate roadmap</span>
            </button>
          </section>

          {/* ── E. Requirement Sources (Below main results) ─────────────── */}
          {result.sources && result.sources.length > 0 && (
            <GroundedSourcesSection
              sources={result.sources}
              title="Requirement sources"
              subtitle="Reference guides checked to supplement the target role requirements."
            />
          )}
        </motion.div>
      )}
    </div>
  )
}

// ── Sub-components ────────────────────────────────────────────────────────

function MatchBreakdownSection({
  score,
  summary,
  breakdown,
}: {
  score: number
  summary: string
  breakdown: ReturnType<typeof buildMatchBreakdown>
}) {
  const ringVariant =
    breakdown.tier === 'strong'
      ? 'success'
      : 'warning'

  const matchedPct = breakdown.total > 0 ? Math.round((breakdown.matched / breakdown.total) * 100) : 0
  const partialPct = breakdown.total > 0 ? Math.round((breakdown.partial / breakdown.total) * 100) : 0
  const missingCount = breakdown.missing + breakdown.notShown
  const missingPct = breakdown.total > 0 ? Math.max(0, 100 - matchedPct - partialPct) : 0

  return (
    <section
      aria-label="Match breakdown"
      className="bg-white rounded-xl border border-[#E3E0D8] p-5 sm:p-6 shadow-card space-y-5"
    >
      <div className="flex flex-col sm:flex-row sm:items-center gap-5">
        <div className="flex items-center gap-4">
          <ProgressRing
            value={score}
            size={84}
            strokeWidth={7}
            variant={ringVariant}
            showValue={false}
            label={`Role match ${score}%`}
          />
          <div>
            <p className="text-xs font-medium text-[#57534E]">Role match</p>
            <div className="flex items-baseline gap-1">
              <span className="text-4xl font-bold tracking-tight text-[#181715] font-mono tabular-nums">
                {score}
              </span>
              <span className="text-lg font-semibold text-[#57534E] font-mono tabular-nums">
                %
              </span>
            </div>
          </div>
        </div>

        <div className="sm:border-l sm:border-[#EDEAE2] sm:pl-5 space-y-1 flex-1">
          <h2 className="text-base font-semibold text-[#181715]">{breakdown.tierLabel}</h2>
          <p className="text-sm text-[#44403C] leading-relaxed">{breakdown.tierDescription}</p>
        </div>
      </div>

      {summary && (
        <p className="text-sm text-[#44403C] leading-relaxed pt-4 border-t border-[#EDEAE2]">
          {normalizeSecondPerson(summary)}
        </p>
      )}

      {/* Transparent Requirement Coverage Breakdown */}
      <div className="pt-4 border-t border-[#EDEAE2] space-y-3">
        <div className="flex flex-col sm:flex-row sm:items-baseline justify-between gap-1">
          <h3 className="text-xs font-semibold text-[#181715]">
            Requirement coverage ({breakdown.total} evaluated)
          </h3>
          <p className="text-xs text-[#57534E]">
            Overall score reflects readiness across matched, partial, and missing requirements
          </p>
        </div>

        {breakdown.total > 0 && (
          <div
            className="h-2 w-full rounded-full bg-[#EFECE4] overflow-hidden flex"
            role="img"
            aria-label={`${breakdown.matched} matched, ${breakdown.partial} partial, ${missingCount} missing or not shown`}
          >
            {matchedPct > 0 && (
              <div className="h-full bg-[#15803D]" style={{ width: `${matchedPct}%` }} />
            )}
            {partialPct > 0 && (
              <div className="h-full bg-[#D97706]" style={{ width: `${partialPct}%` }} />
            )}
            {missingPct > 0 && (
              <div className="h-full bg-[#D4D0C7]" style={{ width: `${missingPct}%` }} />
            )}
          </div>
        )}

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <div className="rounded-lg bg-[#FAF9F6] border border-[#EDEAE2] px-3.5 py-2.5 flex items-center justify-between">
            <span className="text-xs font-medium text-[#44403C]">Matched</span>
            <span className="rounded-md bg-[#F0FDF4] border border-[#BBF7D0] px-2 py-0.5 text-xs font-semibold font-mono tabular-nums text-[#166534]">
              {breakdown.matched}
            </span>
          </div>
          <div className="rounded-lg bg-[#FAF9F6] border border-[#EDEAE2] px-3.5 py-2.5 flex items-center justify-between">
            <span className="text-xs font-medium text-[#44403C]">Partially matched</span>
            <span className="rounded-md bg-[#FFFBEB] border border-[#FDE68A] px-2 py-0.5 text-xs font-semibold font-mono tabular-nums text-[#92400E]">
              {breakdown.partial}
            </span>
          </div>
          <div className="rounded-lg bg-[#FAF9F6] border border-[#EDEAE2] px-3.5 py-2.5 flex items-center justify-between">
            <span className="text-xs font-medium text-[#44403C]">Missing / not shown</span>
            <span className="rounded-md bg-[#FFFBEB] border border-[#FDE68A] px-2 py-0.5 text-xs font-semibold font-mono tabular-nums text-[#92400E]">
              {missingCount}
            </span>
          </div>
        </div>
      </div>
    </section>
  )
}

const STATUS_META: Record<
  SkillMatchStatus,
  { label: string; badgeClass: string }
> = {
  matched: {
    label: 'Matched',
    badgeClass: 'bg-[#F0FDF4] border-[#BBF7D0] text-[#166534]',
  },
  partial: {
    label: 'Partial',
    badgeClass: 'bg-[#FFFBEB] border-[#FDE68A] text-[#92400E]',
  },
  missing: {
    label: 'Missing',
    badgeClass: 'bg-[#FFFBEB] border-[#FDE68A] text-[#92400E]',
  },
  not_shown: {
    label: 'Not shown in resume',
    badgeClass: 'bg-[#FAF9F6] border-[#E3E0D8] text-[#44403C]',
  },
}

function RankedSkillGapSection({ items }: { items: ReconciledSkillItem[] }) {
  const [filter, setFilter] = useState<'all' | 'gaps'>('all')

  const gapItems = useMemo(
    () => items.filter((item) => item.status !== 'matched'),
    [items]
  )
  const visibleItems = filter === 'gaps' ? gapItems : items

  return (
    <section
      aria-label="Ranked skill gaps"
      className="bg-white rounded-xl border border-[#E3E0D8] shadow-card overflow-hidden"
    >
      <div className="px-5 sm:px-6 py-4 border-b border-[#EDEAE2] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h2 className="text-base font-semibold text-[#181715]">Ranked skill assessment</h2>
          <p className="text-xs text-[#57534E]">
            All evaluated technical and soft-skill requirements reconciled against your resume evidence.
          </p>
        </div>

        {items.length > 0 && (
          <div className="inline-flex rounded-lg border border-[#E3E0D8] bg-[#FAF9F6] p-0.5 self-start sm:self-auto shrink-0">
            <button
              type="button"
              onClick={() => setFilter('all')}
              className={`rounded-md px-2.5 py-1 text-xs font-medium transition-colors ${
                filter === 'all'
                  ? 'bg-white text-[#181715] shadow-2xs'
                  : 'text-[#57534E] hover:text-[#181715]'
              }`}
            >
              All ({items.length})
            </button>
            <button
              type="button"
              onClick={() => setFilter('gaps')}
              className={`rounded-md px-2.5 py-1 text-xs font-medium transition-colors ${
                filter === 'gaps'
                  ? 'bg-white text-[#181715] shadow-2xs'
                  : 'text-[#57534E] hover:text-[#181715]'
              }`}
            >
              Gaps only ({gapItems.length})
            </button>
          </div>
        )}
      </div>

      {visibleItems.length === 0 ? (
        <div className="px-5 sm:px-6 py-6 text-sm text-[#44403C]">
          No skill gaps found for this filter.
        </div>
      ) : (
        <div className="divide-y divide-[#EDEAE2]">
          {visibleItems.map((item) => {
            const statusMeta = STATUS_META[item.status]
            return (
              <div
                key={item.id}
                className="px-5 sm:px-6 py-4 space-y-2.5"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-2 min-w-0">
                    <span className="inline-flex h-5 min-w-5 px-1 items-center justify-center rounded bg-[#FAF9F6] border border-[#E3E0D8] text-[11px] font-semibold font-mono tabular-nums text-[#57534E]">
                      {item.rank}
                    </span>
                    <h3 className="text-sm font-semibold text-[#181715]">{item.skill}</h3>
                    <span className="rounded bg-[#FAF9F6] border border-[#E3E0D8] px-2 py-0.5 text-[11px] font-medium text-[#57534E]">
                      {item.kind}
                    </span>
                    <span className="text-xs text-[#57534E]">{item.area}</span>
                  </div>

                  <div className="flex items-center gap-2 shrink-0">
                    <span className="text-[11px] font-medium text-[#57534E]">
                      {item.importance} priority
                    </span>
                    <span
                      className={`inline-flex items-center rounded-md border px-2 py-0.5 text-xs font-medium ${statusMeta.badgeClass}`}
                    >
                      {statusMeta.label}
                    </span>
                  </div>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5 text-xs">
                  <div className="rounded-lg bg-[#FAF9F6] border border-[#EDEAE2] px-3 py-2 text-[#44403C]">
                    <span className="font-medium text-[#181715]">Resume evidence: </span>
                    {item.evidence}
                  </div>
                  <div className="rounded-lg bg-[#FAF9F6] border border-[#EDEAE2] px-3 py-2 text-[#44403C]">
                    <span className="font-medium text-[#181715]">Recommended action: </span>
                    {item.action}
                  </div>
                </div>
              </div>
            )
          })}
        </div>
      )}
    </section>
  )
}
