import { Check, CircleAlert, MessageSquare } from 'lucide-react'
import { MENTOR_CONVERSATION, RESUME_PROOF, STAR_PROOF } from '../../data/landingSampleData'

export function EvidenceAndMentor() {
  return (
    <>
      {/* Section 4: Proof — Real Before/After Resume Note & STAR Feedback */}
      <section
        aria-labelledby="proof-heading"
        className="border-t border-[#E3E0D8] py-16 sm:py-24 bg-white"
      >
        <div className="mx-auto max-w-[1240px] px-4 sm:px-6 lg:px-8 space-y-10">
          <div className="max-w-2xl space-y-3">
            <h2
              id="proof-heading"
              className="text-2xl sm:text-3xl font-semibold tracking-tight text-[#181715]"
            >
              Specific fixes, not vague encouragement
            </h2>
            <p className="text-base text-[#57534E] leading-relaxed">
              Every recommendation cites what is in your resume or where an interview answer left out
              evidence.
            </p>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
            {/* Resume Before / After */}
            <div className="lg:col-span-6 rounded-2xl border border-[#E3E0D8] bg-[#FAF9F6] p-6 space-y-4">
              <h3 className="text-sm font-semibold text-[#181715]">
                Fix what your resume misses
              </h3>

              <div className="space-y-3">
                <div className="rounded-xl border border-[#E3E0D8] bg-white p-4 space-y-1">
                  <span className="text-xs font-medium text-[#78716C]">Original bullet</span>
                  <p className="text-sm text-[#44403C] leading-relaxed">{RESUME_PROOF.before}</p>
                </div>

                <div className="rounded-xl border border-[#BBF7D0] bg-[#F0FDF4]/60 p-4 space-y-1">
                  <span className="text-xs font-medium text-[#166534]">Suggested rewrite</span>
                  <p className="text-sm text-[#181715] leading-relaxed">{RESUME_PROOF.after}</p>
                </div>
              </div>

              <p className="text-xs text-[#57534E] leading-relaxed">{RESUME_PROOF.note}</p>
            </div>

            {/* STAR Interview Feedback */}
            <div className="lg:col-span-6 rounded-2xl border border-[#E3E0D8] bg-[#FAF9F6] p-6 space-y-4">
              <div className="space-y-1">
                <h3 className="text-sm font-semibold text-[#181715]">
                  Feedback on the situation, task, action and result
                </h3>
                <p className="text-xs text-[#57534E]">“{STAR_PROOF.question}”</p>
              </div>

              <div className="divide-y divide-[#EDEAE2] rounded-xl border border-[#E3E0D8] bg-white px-4">
                {STAR_PROOF.breakdown.map((row) => (
                  <div key={row.label} className="py-3 flex items-start gap-3">
                    <span className="mt-0.5 shrink-0">
                      {row.status === 'verified' ? (
                        <Check className="h-4 w-4 text-[#15803D]" aria-hidden="true" />
                      ) : (
                        <CircleAlert className="h-4 w-4 text-[#B45309]" aria-hidden="true" />
                      )}
                    </span>
                    <div className="min-w-0 space-y-0.5">
                      <span className="text-xs font-semibold text-[#181715]">{row.label}</span>
                      <p className="text-xs text-[#57534E] leading-relaxed">{row.note}</p>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Section 5: AI Mentor — Grounded in the Candidate's Own Results */}
      <section
        aria-labelledby="mentor-heading"
        className="border-t border-[#E3E0D8] py-16 sm:py-24"
      >
        <div className="mx-auto max-w-[1240px] px-4 sm:px-6 lg:px-8">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12 items-center">
            <div className="lg:col-span-5 space-y-3">
              <h2
                id="mentor-heading"
                className="text-2xl sm:text-3xl font-semibold tracking-tight text-[#181715]"
              >
                Ask about your own results
              </h2>
              <p className="text-base text-[#57534E] leading-relaxed">
                The AI Career Mentor reads your saved profile, latest resume analysis, and career
                rubrics—so advice references your actual gaps rather than generic checklists.
              </p>
            </div>

            <div className="lg:col-span-7">
              <div className="rounded-2xl border border-[#E3E0D8] bg-white p-5 sm:p-6 shadow-card space-y-4">
                <div className="flex items-center gap-2 border-b border-[#EDEAE2] pb-3 text-xs text-[#57534E]">
                  <MessageSquare className="h-3.5 w-3.5 text-[#181715] shrink-0" aria-hidden="true" />
                  <span>{MENTOR_CONVERSATION.contextLabel}</span>
                </div>

                <div className="space-y-3">
                  <div className="ml-auto max-w-[85%] rounded-xl border border-[#E3E0D8] bg-[#FAF9F6] px-4 py-3 text-sm text-[#181715]">
                    {MENTOR_CONVERSATION.userMessage}
                  </div>

                  <div className="max-w-[92%] rounded-xl border border-[#E3E0D8] bg-white px-4 py-3.5 space-y-3">
                    <p className="text-sm text-[#181715] leading-relaxed">
                      {MENTOR_CONVERSATION.assistantMessage}
                    </p>
                    <div className="flex flex-wrap items-center gap-2 pt-1">
                      {MENTOR_CONVERSATION.citations.map((cite) => (
                        <span
                          key={cite}
                          className="rounded-md border border-[#E3E0D8] bg-[#FAF9F6] px-2 py-0.5 text-[11px] font-medium text-[#44403C]"
                        >
                          {cite}
                        </span>
                      ))}
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>
    </>
  )
}
