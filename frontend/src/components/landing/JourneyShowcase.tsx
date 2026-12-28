import { useState } from 'react'
import { Check, CircleAlert } from 'lucide-react'
import { JOURNEY_STAGES } from '../../data/landingSampleData'

export function JourneyShowcase() {
  const [activeIdx, setActiveIdx] = useState<number>(3)
  const [quizVerified, setQuizVerified] = useState<boolean>(false)

  const currentStage = JOURNEY_STAGES[activeIdx] ?? JOURNEY_STAGES[0]

  const displayedScore =
    currentStage.id === 'roadmap' && quizVerified
      ? 59
      : currentStage.id === 'interview' && quizVerified
      ? 77
      : currentStage.scoreSnapshot

  const isRoadmapVerifiedView = currentStage.id === 'roadmap' && quizVerified

  return (
    <section
      id="how-it-works"
      aria-labelledby="journey-heading"
      className="scroll-mt-20 border-t border-[#E3E0D8] py-16 sm:py-24"
    >
      <div className="mx-auto max-w-[1240px] px-4 sm:px-6 lg:px-8">
        <div className="max-w-2xl space-y-3">
          <h2
            id="journey-heading"
            className="text-2xl sm:text-3xl font-semibold tracking-tight text-[#181715]"
          >
            From resume to mock interview
          </h2>
          <p className="text-base text-[#57534E] leading-relaxed">
            Every step in CareerPilot carries your context forward. Follow one candidate—Amina
            Tariq, targeting a Backend Engineer role—across the five-stage workflow.
          </p>
        </div>

        <div className="mt-12 grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12 items-start">
          {/* Left: Five-Step Interactive Sequence */}
          <div className="lg:col-span-6 space-y-2" role="list" aria-label="Five-step career readiness journey">
            {JOURNEY_STAGES.map((stage, idx) => {
              const isSelected = idx === activeIdx
              const isCompleted = idx < activeIdx || (stage.id === 'roadmap' && quizVerified)

              return (
                <button
                  key={stage.id}
                  type="button"
                  onClick={() => setActiveIdx(idx)}
                  aria-current={isSelected ? 'step' : undefined}
                  className={`w-full text-left rounded-xl border p-4 sm:p-5 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#181715] ${
                    isSelected
                      ? 'border-[#181715] bg-white shadow-card'
                      : 'border-[#E3E0D8] bg-[#FAF9F6]/60 hover:bg-white'
                  }`}
                >
                  <div className="flex items-start gap-3.5">
                    <span
                      className={`mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-xs font-mono tabular-nums font-semibold border ${
                        isCompleted
                          ? 'border-[#BBF7D0] bg-[#F0FDF4] text-[#15803D]'
                          : isSelected
                          ? 'border-[#181715] bg-[#181715] text-white'
                          : 'border-[#D4D0C7] bg-white text-[#57534E]'
                      }`}
                    >
                      {isCompleted ? <Check className="h-3.5 w-3.5" aria-hidden="true" /> : idx + 1}
                    </span>

                    <div className="space-y-1 min-w-0">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="text-xs font-medium text-[#57534E]">
                          {stage.stepLabel}
                        </span>
                      </div>
                      <h3 className="text-sm sm:text-base font-semibold text-[#181715] tracking-tight">
                        {stage.title}
                      </h3>
                      <p className="text-sm text-[#57534E] leading-relaxed">
                        {stage.summary}
                      </p>
                    </div>
                  </div>
                </button>
              )
            })}
          </div>

          {/* Right: Pinned Stage Output Panel */}
          <div className="lg:col-span-6 lg:sticky lg:top-24">
            <div className="rounded-2xl border border-[#E3E0D8] bg-white p-6 shadow-card space-y-5">
              <div className="flex items-center justify-between gap-3 border-b border-[#EDEAE2] pb-4">
                <div>
                  <span className="text-xs font-medium text-[#57534E]">
                    Stage {activeIdx + 1} of 5 · {currentStage.stepLabel}
                  </span>
                  <h3 className="mt-0.5 text-base font-semibold text-[#181715]">
                    {isRoadmapVerifiedView
                      ? 'Roadmap completion: 75% (30% weight)'
                      : currentStage.outputTitle}
                  </h3>
                </div>

                <span
                  className={`inline-flex items-center gap-1.5 rounded-md border px-2.5 py-1 text-xs font-medium shrink-0 ${
                    isRoadmapVerifiedView || currentStage.statusKind === 'verified'
                      ? 'border-[#BBF7D0] bg-[#F0FDF4] text-[#166534]'
                      : 'border-[#FDE68A] bg-[#FFFBEB] text-[#92400E]'
                  }`}
                >
                  {isRoadmapVerifiedView || currentStage.statusKind === 'verified' ? (
                    <Check className="h-3.5 w-3.5 text-[#15803D]" aria-hidden="true" />
                  ) : (
                    <CircleAlert className="h-3.5 w-3.5 text-[#B45309]" aria-hidden="true" />
                  )}
                  <span>
                    {isRoadmapVerifiedView ? 'Verified (3/3)' : currentStage.statusLabel}
                  </span>
                </span>
              </div>

              <div className="rounded-xl border border-[#EDEAE2] bg-[#FAF9F6] p-4 space-y-2">
                <p className="text-xs font-medium text-[#57534E]">Observed output</p>
                <p className="text-sm text-[#181715] leading-relaxed">
                  {isRoadmapVerifiedView
                    ? 'Task passed: PostgreSQL EXPLAIN ANALYZE & composite indexing (3/3 quiz answers verified on server).'
                    : currentStage.outputDetail}
                </p>
              </div>

              {currentStage.id === 'roadmap' && (
                <div className="rounded-xl border border-[#E3E0D8] bg-white p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div className="space-y-0.5">
                    <p className="text-xs font-semibold text-[#181715]">
                      Try verifying this skill gap
                    </p>
                    <p className="text-xs text-[#57534E]">
                      Passing the 3-question check turns amber to green and updates readiness.
                    </p>
                  </div>
                  <button
                    type="button"
                    aria-pressed={quizVerified}
                    onClick={() => setQuizVerified((prev) => !prev)}
                    className={`min-h-[40px] shrink-0 rounded-lg px-3.5 py-2 text-xs font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#181715] ${
                      quizVerified
                        ? 'border border-[#BBF7D0] bg-[#F0FDF4] text-[#166534] hover:bg-[#DCFCE7]'
                        : 'bg-[#181715] text-white hover:bg-[#292524]'
                    }`}
                  >
                    {quizVerified ? 'Reset sample check' : 'Simulate 3/3 quiz pass'}
                  </button>
                </div>
              )}

              <div className="flex items-center justify-between border-t border-[#EDEAE2] pt-4">
                <div>
                  <span className="text-xs text-[#57534E]">Running readiness score</span>
                  <div className="flex items-baseline gap-1.5 mt-0.5">
                    <span
                      className={`font-mono text-2xl font-semibold tabular-nums ${
                        displayedScore >= 75 ? 'text-[#15803D]' : 'text-[#B45309]'
                      }`}
                    >
                      {displayedScore}
                    </span>
                    <span className="font-mono text-xs text-[#78716C] tabular-nums">/ 100</span>
                  </div>
                </div>
                <span className="text-xs font-medium text-[#57534E] text-right">
                  {isRoadmapVerifiedView ? '+5 pts from verified skill' : currentStage.deltaNote}
                </span>
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  )
}
