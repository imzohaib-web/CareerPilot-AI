import { useState } from 'react'
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion'
import { ArrowRight, ChevronDown, Clock, HelpCircle } from 'lucide-react'
import { Link } from 'react-router-dom'

import {
  SAMPLE_ROLE_REPORTS,
  formatPillarPoints,
  type SampleRoleReport,
} from '../../data/landingSampleData'

type PillarKey = 'profile' | 'resume' | 'roadmap' | 'interview'

export function ReadinessReportPreview() {
  const shouldReduceMotion = useReducedMotion()
  const [selectedRoleId, setSelectedRoleId] = useState<string>(SAMPLE_ROLE_REPORTS[0].id)
  const [expandedPillar, setExpandedPillar] = useState<PillarKey | null>('resume')

  const report: SampleRoleReport =
    SAMPLE_ROLE_REPORTS.find((r) => r.id === selectedRoleId) ?? SAMPLE_ROLE_REPORTS[0]

  const { readiness } = report
  const isHighTier = readiness.score >= 75

  const pillars: Array<{
    key: PillarKey
    label: string
    weightPct: number
    earnedPts: number
    earnedPtsLabel: string
    score: number
    ok: boolean
    evidence: string
    detail: { summary: string; items: string[] }
  }> = [
    {
      key: 'profile',
      label: 'Profile',
      weightPct: 15,
      earnedPts: Number(formatPillarPoints(readiness.breakdown.profile.score, 0.15)),
      earnedPtsLabel: formatPillarPoints(readiness.breakdown.profile.score, 0.15),
      score: readiness.breakdown.profile.score,
      ok: readiness.breakdown.profile.isCompleted,
      evidence: `${readiness.breakdown.profile.score}% · self-reported`,
      detail: report.pillarDetails.profile,
    },
    {
      key: 'resume',
      label: 'Resume ATS',
      weightPct: 30,
      earnedPts: Number(formatPillarPoints(readiness.breakdown.resume.score, 0.30)),
      earnedPtsLabel: formatPillarPoints(readiness.breakdown.resume.score, 0.30),
      score: readiness.breakdown.resume.score,
      ok: report.inputs.resume.has_analysis && report.inputs.resume.score >= 70,
      evidence: `${readiness.breakdown.resume.score}/100 · PDF parsed`,
      detail: report.pillarDetails.resume,
    },
    {
      key: 'roadmap',
      label: 'Roadmap',
      weightPct: 30,
      earnedPts: Number(formatPillarPoints(readiness.breakdown.roadmap.score, 0.30)),
      earnedPtsLabel: formatPillarPoints(readiness.breakdown.roadmap.score, 0.30),
      score: readiness.breakdown.roadmap.score,
      ok: (report.inputs.roadmap?.completion_percentage ?? 0) >= 70,
      evidence: `${readiness.breakdown.roadmap.score}% · quiz-verified`,
      detail: report.pillarDetails.roadmap,
    },
    {
      key: 'interview',
      label: 'Mock Interview',
      weightPct: 25,
      earnedPts: Number(formatPillarPoints(readiness.breakdown.interview.score, 0.25)),
      earnedPtsLabel: formatPillarPoints(readiness.breakdown.interview.score, 0.25),
      score: readiness.breakdown.interview.score,
      ok:
        Boolean(report.inputs.interview?.has_interview) &&
        (report.inputs.interview?.latest_score ?? 0) >= 70,
      evidence: report.inputs.interview?.has_interview
        ? `${readiness.breakdown.interview.score}/100 · STAR rubric`
        : 'Not completed',
      detail: report.pillarDetails.interview,
    },
  ]

  return (
    <div
      id="sample-report"
      className="scroll-mt-24 rounded-2xl border border-[#E3E0D8] bg-white shadow-card overflow-hidden"
    >
      {/* Role Switcher Header */}
      <div className="border-b border-[#EDEAE2] bg-[#FAF9F6] px-5 pt-3.5 pb-0">
        <div className="flex flex-wrap items-center justify-between gap-2 pb-2.5">
          <div>
            <p className="text-xs font-medium text-[#57534E]">
              Sample readiness report · {report.candidateName}
            </p>
            <p className="text-xs text-[#78716C]">{report.experienceLabel}</p>
          </div>
          <span className="rounded-md border border-[#E3E0D8] bg-white px-2 py-0.5 text-[11px] font-medium text-[#44403C]">
            Sample data
          </span>
        </div>

        <div
          role="tablist"
          aria-label="Sample target roles"
          className="flex flex-wrap items-center gap-x-4 gap-y-1"
        >
          {SAMPLE_ROLE_REPORTS.map((item) => {
            const active = item.id === report.id
            return (
              <button
                key={item.id}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => setSelectedRoleId(item.id)}
                className={`relative whitespace-nowrap pb-2.5 text-xs font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#181715] rounded-sm ${
                  active
                    ? 'text-[#181715]'
                    : 'text-[#57534E] hover:text-[#181715]'
                }`}
              >
                {item.roleLabel}
                {active && (
                  <span
                    aria-hidden="true"
                    className="absolute inset-x-0 bottom-0 h-[2px] bg-[#181715]"
                  />
                )}
              </button>
            )
          })}
        </div>
      </div>

      {/* Score & 4-Part Weighted Bar */}
      <div className="p-5 sm:p-6 space-y-5">
        <div className="flex items-start justify-between gap-4">
          <div>
            <span className="text-xs font-medium text-[#57534E]">Readiness index</span>
            <div className="mt-1 flex items-baseline gap-1.5">
              <span
                className={`font-mono text-3xl sm:text-4xl font-semibold tabular-nums tracking-tight ${
                  isHighTier ? 'text-[#15803D]' : 'text-[#B45309]'
                }`}
              >
                {readiness.score}
              </span>
              <span className="font-mono text-xs text-[#78716C] tabular-nums">/ 100</span>
            </div>
          </div>

          {readiness.isProvisional ? (
            <span className="inline-flex items-center gap-1 rounded-md border border-amber-200 bg-amber-50 px-2.5 py-1 text-[11px] font-medium text-amber-900">
              <HelpCircle className="h-3 w-3 text-amber-700" aria-hidden="true" />
              Provisional
            </span>
          ) : (
            <span className="inline-flex items-center gap-1.5 rounded-md border border-[#E3E0D8] bg-[#F5F3EE] px-2.5 py-1 text-[11px] font-medium text-[#181715]">
              <span className="h-1.5 w-1.5 rounded-full bg-[#15803D]" aria-hidden="true" />
              All pillars scored
            </span>
          )}
        </div>

        {/* Proportional 100-pt Stacked Evidence Bar */}
        <div>
          <div
            className="flex h-3 w-full overflow-hidden rounded-full gap-1"
            role="img"
            aria-label={`Weighted readiness breakdown: ${readiness.score} of 100`}
          >
            {pillars.map((seg) => {
              const fillPct = Math.min(100, Math.max(0, (seg.earnedPts / seg.weightPct) * 100))
              return (
                <div
                  key={seg.key}
                  style={{ width: `${seg.weightPct}%` }}
                  className="h-full rounded-sm bg-[#EFECE4] overflow-hidden"
                >
                  <motion.div
                    key={`${report.id}-${seg.key}`}
                    initial={shouldReduceMotion ? { width: `${fillPct}%` } : { width: 0 }}
                    whileInView={{ width: `${fillPct}%` }}
                    viewport={{ once: true, amount: 'some' }}
                    transition={{
                      duration: shouldReduceMotion ? 0 : 0.65,
                      ease: [0.16, 1, 0.3, 1],
                    }}
                    className={`h-full ${
                      seg.ok
                        ? 'bg-[#15803D]'
                        : seg.earnedPts > 0
                        ? 'bg-[#B45309]'
                        : 'bg-transparent'
                    }`}
                  />
                </div>
              )
            })}
          </div>
          <p className="mt-2 text-[11px] text-[#78716C]">
            Weights: Profile <span className="font-mono tabular-nums">15%</span> · Resume{' '}
            <span className="font-mono tabular-nums">30%</span> · Roadmap{' '}
            <span className="font-mono tabular-nums">30%</span> · Interview{' '}
            <span className="font-mono tabular-nums">25%</span>. Select any row to inspect evidence.
          </p>
        </div>

        {/* Expandable Breakdown Rows */}
        <div className="divide-y divide-[#EDEAE2] border-y border-[#EDEAE2]">
          {pillars.map((pillar) => {
            const isOpen = expandedPillar === pillar.key
            return (
              <div key={pillar.key}>
                <button
                  type="button"
                  aria-expanded={isOpen}
                  onClick={() => setExpandedPillar(isOpen ? null : pillar.key)}
                  className="flex w-full min-h-[44px] items-center justify-between gap-3 py-2.5 text-left transition-colors hover:bg-[#FAF9F6] px-1 rounded-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#181715]"
                >
                  <div className="flex items-center gap-2 min-w-0">
                    <span
                      className={`h-2 w-2 rounded-full shrink-0 ${
                        pillar.ok ? 'bg-[#15803D]' : 'bg-[#B45309]'
                      }`}
                      aria-hidden="true"
                    />
                    <span className="text-xs font-medium text-[#181715]">
                      {pillar.label}
                    </span>
                    <span className="hidden sm:inline text-xs text-[#78716C] truncate">
                      {pillar.evidence}
                    </span>
                  </div>

                  <div className="flex items-center gap-2 shrink-0">
                    <span className="font-mono text-xs font-semibold tabular-nums text-[#181715]">
                      {pillar.earnedPtsLabel}
                      <span className="text-[#78716C] font-normal">/{pillar.weightPct}</span>
                    </span>
                    <ChevronDown
                      className={`h-3.5 w-3.5 text-[#78716C] transition-transform duration-150 ${
                        isOpen ? 'rotate-180' : ''
                      }`}
                      aria-hidden="true"
                    />
                  </div>
                </button>

                <AnimatePresence initial={false}>
                  {isOpen && (
                    <motion.div
                      initial={shouldReduceMotion ? false : { height: 0, opacity: 0 }}
                      animate={{ height: 'auto', opacity: 1 }}
                      exit={shouldReduceMotion ? undefined : { height: 0, opacity: 0 }}
                      transition={{ duration: shouldReduceMotion ? 0 : 0.2 }}
                      className="overflow-hidden"
                    >
                      <div className="pb-3 pt-1 pl-5 pr-2 space-y-1.5 text-xs text-[#44403C]">
                        <p className="font-medium text-[#181715]">{pillar.detail.summary}</p>
                        <ul className="space-y-1 text-[#57534E]">
                          {pillar.detail.items.map((item) => (
                            <li key={item} className="leading-relaxed">
                              · {item}
                            </li>
                          ))}
                        </ul>
                      </div>
                    </motion.div>
                  )}
                </AnimatePresence>
              </div>
            )
          })}
        </div>

        {/* Recommended Next Action */}
        <div className="rounded-xl border border-[#E3E0D8] bg-[#FAF9F6] p-4 space-y-2">
          <div className="flex items-center justify-between gap-2 text-xs">
            <span className="font-medium text-[#57534E]">Recommended next step</span>
            <span className="inline-flex items-center gap-1 font-mono tabular-nums text-[11px] text-[#78716C]">
              <Clock className="h-3 w-3" aria-hidden="true" />
              {report.nextAction.estimate}
            </span>
          </div>
          <p className="text-sm font-semibold text-[#181715] leading-snug">
            {report.nextAction.title}
          </p>
          <p className="text-xs text-[#57534E] leading-relaxed">
            {report.nextAction.reason}
          </p>
          <div className="pt-1">
            <Link
              to="/demo"
              className="inline-flex items-center gap-1.5 text-xs font-medium text-[#181715] underline underline-offset-4 hover:text-[#44403C] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#181715] rounded-sm"
            >
              <span>See a sample report</span>
              <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
            </Link>
          </div>
        </div>
      </div>
    </div>
  )
}
