import { useRef, type KeyboardEvent } from 'react'
import { Link } from 'react-router-dom'
import { AMINA_SCORE_STATES, SAMPLE_ROLE_REPORTS } from '../../data/landingSampleData'

export function HeroSection() {
  const rowRef = useRef<HTMLDivElement>(null)
  const amina = SAMPLE_ROLE_REPORTS[0]
  const scoreBefore = AMINA_SCORE_STATES.allFourBeforeQuiz.score
  const scoreAfter = AMINA_SCORE_STATES.allFourAfterQuiz.score
  const points = AMINA_SCORE_STATES.pillarPoints

  const handleRowKeyDown = (e: KeyboardEvent<HTMLDivElement>) => {
    const el = rowRef.current
    if (!el) return
    if (e.key === 'ArrowRight') {
      e.preventDefault()
      el.scrollBy({ left: 260, behavior: 'smooth' })
    } else if (e.key === 'ArrowLeft') {
      e.preventDefault()
      el.scrollBy({ left: -260, behavior: 'smooth' })
    }
  }

  return (
    <section
      aria-labelledby="hero-heading"
      className="flex flex-col items-center px-6 pb-[56px]"
    >
      <div className="mt-2 rounded-full bg-[#DAE7C7] px-4 py-2 text-center text-[14px] font-medium text-[#17402A]">
        Built for graduates and early-career engineers
      </div>

      <div className="relative mt-5 max-w-[1040px] text-center">
        <svg
          className="hidden lg:block absolute -left-[34px] -bottom-[14px]"
          aria-hidden="true"
          width="30"
          height="30"
          viewBox="0 0 30 30"
          fill="none"
          stroke="#08482D"
          strokeWidth="2"
          strokeLinecap="round"
        >
          <path d="M3 27 15 5M13 27 25 5" />
        </svg>
        <h1
          id="hero-heading"
          className="m-0 text-[40px] md:text-[64px] font-extrabold leading-[1.05] tracking-[-0.035em] text-[#131612]"
        >
          Know what’s missing{' '}
          <br className="hidden md:inline" />
          before the interviewer does.
        </h1>
      </div>

      <p className="mt-5 max-w-[500px] text-center text-[18px] leading-[1.6] text-[#555A53]">
        Upload your resume and choose a role. See your readiness score, your gaps and what to do
        next.
      </p>

      {/* Five module cards */}
      <div
        id="sample"
        ref={rowRef}
        tabIndex={0}
        role="region"
        aria-label="Sample readiness report modules"
        onKeyDown={handleRowKeyDown}
        className="landing-card-row scroll-mt-6 mt-7 flex w-full max-w-[1320px] items-center justify-start min-[1320px]:justify-center gap-4 overflow-x-auto snap-x snap-mandatory py-2 px-1 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#08482D] rounded-2xl"
      >
        {/* 1. Resume rewrite */}
        <article className="landing-card-tilt-left shrink-0 snap-center w-[224px] h-[360px] rounded-[16px] border border-[#DEE5D3] bg-white p-5 flex flex-col gap-[10px]">
          <h2 className="m-0 text-[16px] font-bold text-[#131612]">Resume rewrite</h2>
          <div className="text-[13px] text-[#555A53]">Before</div>
          <div className="text-[14px] leading-[1.45] text-[#555A53]">
            Developed REST APIs for a student portal.
          </div>
          <div className="rounded-[10px] bg-[#EAF1DF] p-3 text-[14px] leading-[1.55] text-[#131612]">
            Built <strong>[number]</strong> FastAPI endpoints, cutting p95 query time from{' '}
            <strong>[before]</strong> to <strong>[after]</strong>.
          </div>
          <div className="mt-auto text-[13px] text-[#555A53]">Fill in only what you measured.</div>
        </article>

        {/* 2. Skill gap */}
        <article className="shrink-0 snap-center w-[232px] h-[378px] rounded-[16px] border border-[#DEE5D3] bg-white p-5 flex flex-col gap-[10px]">
          <h2 className="m-0 text-[16px] font-bold text-[#131612]">Skill gap</h2>
          <div className="text-[13px] text-[#555A53]">{amina.roleLabel}</div>
          <div className="text-[13px] font-semibold text-[#08482D]">You have</div>
          <div className="flex flex-wrap gap-[6px] text-[13px] text-[#131612]">
            <span className="rounded-full bg-[#EAF1DF] px-[10px] py-[6px]">Python</span>
            <span className="rounded-full bg-[#EAF1DF] px-[10px] py-[6px]">FastAPI</span>
            <span className="rounded-full bg-[#EAF1DF] px-[10px] py-[6px]">REST APIs</span>
            <span className="rounded-full bg-[#EAF1DF] px-[10px] py-[6px]">PostgreSQL</span>
          </div>
          <div className="mt-[10px] text-[13px] font-semibold text-[#7A5A12]">Needs work</div>
          <div className="rounded-[10px] border border-dashed border-[#96701F] bg-[#FAF3E1] p-3 text-[14px] font-semibold text-[#131612]">
            Database indexing
          </div>
          <div className="rounded-[10px] border border-dashed border-[#96701F] bg-[#FAF3E1] p-3 text-[14px] font-semibold text-[#131612]">
            Latency metrics
          </div>
        </article>

        {/* 3. Readiness score (center on desktop, first below 1320px) */}
        <article className="order-first min-[1320px]:order-none shrink-0 snap-center w-[300px] sm:w-[320px] h-[396px] rounded-[20px] bg-[#08482D] p-6 text-white flex flex-col gap-3">
          <div className="flex items-center justify-between">
            <h2 className="m-0 text-[16px] font-bold text-white">Readiness score</h2>
            <span className="text-[13px] text-[#C5DACD]">Sample data</span>
          </div>

          <div className="flex items-baseline gap-[6px]">
            <span className="text-[80px] font-extrabold leading-none tracking-[-0.04em] tabular-nums">
              {scoreBefore}
            </span>
            <span className="text-[18px] text-[#C5DACD] tabular-nums">/ 100</span>
          </div>

          <div
            role="img"
            aria-label={`Profile ${points.profile} of 15, Resume ${points.resume} of 30, Roadmap ${points.roadmapBefore} of 30, Interview ${points.interview} of 25`}
            className="flex h-3 gap-1"
          >
            <div className="flex-[15] rounded-[3px] bg-[#2F6A4D]">
              <div className="h-full w-[90%] rounded-[3px] bg-[#DAE7C7]" />
            </div>
            <div className="flex-[30] rounded-[3px] bg-[#2F6A4D]">
              <div className="h-full w-[74%] rounded-[3px] bg-[#DAE7C7]" />
            </div>
            <div className="flex-[30] rounded-[3px] bg-[#2F6A4D]">
              <div className="h-full w-[60%] rounded-[3px] bg-[#E5C57A]" />
            </div>
            <div className="flex-[25] rounded-[3px] bg-[#2F6A4D]">
              <div className="h-full w-[72%] rounded-[3px] bg-[#DAE7C7]" />
            </div>
          </div>

          <div className="mt-1 flex flex-col gap-2 text-[14px] tabular-nums">
            <div className="flex justify-between">
              <span>Profile</span>
              <span>{points.profile} / 15</span>
            </div>
            <div className="flex justify-between">
              <span>Resume</span>
              <span>{points.resume} / 30</span>
            </div>
            <div className="flex justify-between font-semibold text-[#E5C57A]">
              <span>Roadmap · needs work</span>
              <span>{points.roadmapBefore} / 30</span>
            </div>
            <div className="flex justify-between">
              <span>Interview</span>
              <span>{points.interview} / 25</span>
            </div>
          </div>

          <div className="mt-auto rounded-[12px] bg-[#F5F8EF] px-[14px] py-3 text-[#131612]">
            <div className="text-[13px] text-[#555A53]">Next step</div>
            <div className="text-[14px] font-semibold">Verify PostgreSQL indexing</div>
          </div>
        </article>

        {/* 4. Skill check */}
        <article className="shrink-0 snap-center w-[232px] h-[378px] rounded-[16px] border border-[#DEE5D3] bg-white p-5 flex flex-col gap-[10px]">
          <h2 className="m-0 text-[16px] font-bold text-[#131612]">Skill check</h2>
          <div className="text-[13px] text-[#555A53]">Score 2 of 3 to verify</div>
          <div className="text-[14px] font-semibold leading-[1.45] text-[#131612]">
            Which command shows how PostgreSQL runs a query?
          </div>
          <div className="rounded-[10px] bg-[#08482D] px-3 py-[10px] text-[13px] font-semibold text-white">
            EXPLAIN ANALYZE ✓
          </div>
          <div className="rounded-[10px] border border-[#DEE5D3] px-3 py-[10px] text-[13px] text-[#131612]">
            VACUUM
          </div>
          <div className="rounded-[10px] border border-[#DEE5D3] px-3 py-[10px] text-[13px] text-[#131612]">
            GRANT
          </div>
          <div className="mt-auto text-[13px] text-[#555A53] tabular-nums">
            Pass it: score {scoreBefore} → {scoreAfter}
          </div>
        </article>

        {/* 5. Interview feedback */}
        <article className="landing-card-tilt-right shrink-0 snap-center w-[224px] h-[360px] rounded-[16px] border border-[#DEE5D3] bg-white p-5 flex flex-col">
          <h2 className="m-0 text-[16px] font-bold text-[#131612]">Interview feedback</h2>
          <div className="mt-[10px] mb-[6px] text-[13px] leading-[1.45] text-[#555A53]">
            “How did you fix a slow query?”
          </div>
          <div className="flex justify-between border-t border-[#DEE5D3] py-[10px] text-[14px]">
            <span>Situation</span>
            <span className="font-semibold text-[#08482D]">Clear</span>
          </div>
          <div className="flex justify-between border-t border-[#DEE5D3] py-[10px] text-[14px]">
            <span>Task</span>
            <span className="font-semibold text-[#08482D]">Clear</span>
          </div>
          <div className="flex justify-between border-t border-[#DEE5D3] py-[10px] text-[14px]">
            <span>Action</span>
            <span className="font-semibold text-[#7A5A12]">Add detail</span>
          </div>
          <div className="flex justify-between border-t border-[#DEE5D3] py-[10px] text-[14px]">
            <span>Result</span>
            <span className="font-semibold text-[#7A5A12]">Add numbers</span>
          </div>
        </article>
      </div>

      {/* Primary CTA */}
      <div className="relative mt-6">
        <div
          aria-hidden="true"
          className="hidden min-[1320px]:flex items-center gap-2 whitespace-nowrap text-[#08482D] absolute right-full -top-1 mr-[10px]"
        >
          <span
            style={{ fontFamily: "'Caveat', cursive" }}
            className="text-[24px] font-semibold -rotate-6"
          >
            Find your first gap
          </span>
          <svg
            width="48"
            height="24"
            viewBox="0 0 48 24"
            fill="none"
            stroke="#08482D"
            strokeWidth="2"
            strokeLinecap="round"
            strokeLinejoin="round"
          >
            <path d="M3 5c10 14 24 16 40 10M35 10l9 5-8 7" />
          </svg>
        </div>

        <div className="rounded-full border-[1.5px] border-dashed border-[#08482D] p-1">
          <Link
            to="/register"
            className="inline-flex h-[52px] items-center justify-center rounded-full bg-[#08482D] px-8 text-[16px] font-semibold text-white transition-colors hover:bg-[#04301D] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#08482D] focus-visible:ring-offset-2 focus-visible:ring-offset-[#F5F8EF]"
          >
            Analyze my resume
          </Link>
        </div>
      </div>

      <div className="mt-2 flex flex-wrap items-center justify-center gap-4 text-[14px] text-[#555A53]">
        <Link
          to="/demo"
          className="inline-flex min-h-[44px] items-center font-semibold text-[#08482D] underline underline-offset-4 hover:text-[#04301D] rounded-md px-1 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#08482D]"
        >
          See a sample report
        </Link>
        <span>Needs an account · PDF only</span>
      </div>
    </section>
  )
}
