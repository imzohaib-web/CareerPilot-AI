export function DarkFeedbackSection() {
  return (
    <section
      aria-labelledby="feedback-heading"
      className="bg-[#06331F] py-[88px] px-6 text-white"
    >
      <div className="mx-auto max-w-[1120px]">
        <h2
          id="feedback-heading"
          className="m-0 mb-10 text-[32px] sm:text-[40px] font-bold leading-[1.15] tracking-[-0.025em] text-white"
        >
          See exactly what to rewrite
        </h2>

        <div className="flex flex-wrap gap-12">
          <div className="flex-[3_1_420px] min-w-0">
            <div className="text-[14px] text-[#BFD3C4]">Your bullet</div>
            <p className="mt-2 mb-6 text-[20px] leading-[1.5] text-[#BFD3C4]">
              Developed REST APIs for a student portal using Python and PostgreSQL.
            </p>

            <div className="rounded-[16px] bg-[#F5F8EF] p-6 text-[#131612]">
              <div className="text-[14px] font-semibold text-[#08482D]">Suggested rewrite</div>
              <p className="mt-2 mb-0 text-[22px] sm:text-[24px] font-semibold leading-[1.5] text-[#131612]">
                Built [number] FastAPI endpoints for the student portal, cutting p95 query time
                from [before] to [after].
              </p>
            </div>

            <p className="mt-4 mb-0 text-[14px] text-[#E5C57A]">
              Fill in only what you measured.
            </p>
          </div>

          <div className="flex-[2_1_300px] min-w-0">
            <div className="text-[14px] text-[#BFD3C4]">Interview answer: the slow query</div>

            <div className="mt-4 border-t border-[#2F6A4D] py-4">
              <strong className="text-[15px] font-semibold text-white">Situation and task</strong>
              <p className="mt-[6px] mb-0 text-[15px] leading-[1.55] text-[#BFD3C4]">
                Clear: course search was timing out, and you owned the fix.
              </p>
            </div>

            <div className="border-t border-[#2F6A4D] py-4">
              <strong className="text-[15px] font-semibold text-[#E5C57A]">
                Action: add detail
              </strong>
              <p className="mt-[6px] mb-0 text-[15px] leading-[1.55] text-[#BFD3C4]">
                Explain how you found the sequential scan.
              </p>
            </div>

            <div className="border-t border-[#2F6A4D] py-4">
              <strong className="text-[15px] font-semibold text-[#E5C57A]">
                Result: add numbers
              </strong>
              <p className="mt-[6px] mb-0 text-[15px] leading-[1.55] text-[#BFD3C4]">
                “It got faster” needs a before and after.
              </p>
            </div>
          </div>
        </div>
      </div>
    </section>
  )
}
