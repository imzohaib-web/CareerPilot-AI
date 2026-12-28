export function MentorSection() {
  return (
    <section aria-labelledby="mentor-heading" className="py-[88px] px-6">
      <div className="mx-auto max-w-[1120px] flex flex-wrap items-center gap-12">
        <div className="flex-[1_1_320px]">
          <h2
            id="mentor-heading"
            className="m-0 mb-4 text-[32px] sm:text-[40px] font-bold leading-[1.15] tracking-[-0.025em] text-[#131612]"
          >
            Ask what to fix first
          </h2>
          <p className="m-0 text-[18px] leading-[1.6] text-[#555A53]">
            The mentor answers from your profile, resume and skill gaps.
          </p>
        </div>

        <div className="flex-[1_1_420px] rounded-[20px] border border-[#DEE5D3] bg-white p-6">
          <div className="ml-auto w-fit max-w-full rounded-full bg-[#DAE7C7] px-[18px] py-3 text-[15px] text-[#131612]">
            What should I fix first?
          </div>

          <ol className="my-5 pl-5 text-[16px] leading-[2] text-[#131612] list-decimal">
            <li>Rewrite your student portal bullet.</li>
            <li>Verify PostgreSQL indexing.</li>
            <li>Run a backend mock interview.</li>
          </ol>

          <div className="flex flex-wrap gap-2 text-[13px] text-[#17402A]">
            <span className="rounded-full bg-[#EAF1DF] px-3 py-[6px]">From your resume</span>
            <span className="rounded-full bg-[#EAF1DF] px-3 py-[6px]">From your skill gaps</span>
          </div>
        </div>
      </div>
    </section>
  )
}
