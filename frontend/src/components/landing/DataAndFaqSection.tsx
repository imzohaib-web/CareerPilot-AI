import { Link } from 'react-router-dom'

const DATA_ITEMS = [
  {
    label: 'Stored:',
    text: 'profile, resume text, scores, progress and interview answers.',
  },
  {
    label: 'Sent to AI:',
    text: 'resume text, job descriptions, questions and answers go to Alibaba Cloud Model Studio.',
  },
  {
    label: 'Camera and mic:',
    text: 'never recorded or uploaded.',
  },
  {
    label: 'Deletion:',
    text: 'delete Knowledge Base documents in the app. For account data, contact us.',
  },
] as const

const QUESTIONS = [
  {
    q: 'How is the score calculated?',
    a: 'Profile 15%, resume 30%, verified roadmap 30% and mock interview 25%.',
    defaultOpen: true,
  },
  {
    q: 'What if I have not done every step?',
    a: 'Your score is marked Provisional and shows what is missing.',
    defaultOpen: false,
  },
  {
    q: 'How is a skill verified?',
    a: 'Answer at least 2 of 3 questions correctly.',
    defaultOpen: false,
  },
] as const

export function DataAndFaqSection() {
  return (
    <>
      <section
        id="data"
        aria-labelledby="data-heading"
        className="scroll-mt-4 bg-white py-[88px] px-6"
      >
        <div className="mx-auto max-w-[1120px] flex flex-wrap gap-16">
          <div className="flex-[1_1_420px]">
            <h2
              id="data-heading"
              className="m-0 mb-6 text-[32px] font-bold tracking-[-0.02em] text-[#131612]"
            >
              What happens to your resume
            </h2>

            {DATA_ITEMS.map((item) => (
              <div
                key={item.label}
                className="border-t border-[#DEE5D3] py-4 text-[15px] leading-[1.6] text-[#131612]"
              >
                <strong>{item.label}</strong> {item.text}
              </div>
            ))}
          </div>

          <div className="flex-[1_1_340px]">
            <h2 className="m-0 mb-6 text-[32px] font-bold tracking-[-0.02em] text-[#131612]">
              Common questions
            </h2>

            {QUESTIONS.map((item) => (
              <details
                key={item.q}
                open={item.defaultOpen}
                className="border-t border-[#DEE5D3] py-2"
              >
                <summary className="min-h-[44px] leading-[44px] font-semibold text-[15px] text-[#131612] cursor-pointer rounded-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#08482D]">
                  {item.q}
                </summary>
                <p className="mt-0 mb-2 text-[15px] leading-[1.6] text-[#555A53]">{item.a}</p>
              </details>
            ))}
          </div>
        </div>
      </section>

      <section aria-labelledby="final-cta-heading" className="py-[96px] px-6 text-center">
        <h2
          id="final-cta-heading"
          className="m-0 mb-3 text-[36px] sm:text-[48px] font-bold leading-[1.1] tracking-[-0.03em] text-[#131612]"
        >
          Find your first gap
        </h2>
        <p className="m-0 mb-7 text-[18px] text-[#555A53]">
          Bring a PDF resume and a target role.
        </p>

        <div className="inline-block rounded-full border-[1.5px] border-dashed border-[#08482D] p-1">
          <Link
            to="/register"
            className="inline-flex h-[52px] items-center justify-center rounded-full bg-[#08482D] px-8 text-[16px] font-semibold text-white transition-colors hover:bg-[#04301D] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#08482D] focus-visible:ring-offset-2 focus-visible:ring-offset-[#F5F8EF]"
          >
            Analyze my resume
          </Link>
        </div>
      </section>
    </>
  )
}

export function LandingFooter() {
  return (
    <footer className="border-t border-[#DEE5D3] px-6 py-6">
      <div className="mx-auto max-w-[1120px] flex flex-wrap items-center justify-between gap-4 text-[14px] text-[#555A53]">
        <span>
          <strong className="text-[#08482D]">CareerPilot</strong> · Built by Zohaib Umer and Badar
          Nadeem
        </span>

        <nav aria-label="Footer" className="flex flex-wrap items-center gap-6">
          <Link
            to="/privacy"
            className="inline-flex min-h-[44px] items-center text-[#08482D] hover:text-[#04301D] rounded-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#08482D]"
          >
            Privacy
          </Link>
          <Link
            to="/terms"
            className="inline-flex min-h-[44px] items-center text-[#08482D] hover:text-[#04301D] rounded-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#08482D]"
          >
            Terms
          </Link>
          <Link
            to="/contact"
            className="inline-flex min-h-[44px] items-center text-[#08482D] hover:text-[#04301D] rounded-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#08482D]"
          >
            Contact
          </Link>
          <a
            href="https://github.com/imzohaib-web/CareerPilot-AI"
            target="_blank"
            rel="noreferrer"
            className="inline-flex min-h-[44px] items-center text-[#08482D] hover:text-[#04301D] rounded-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#08482D]"
          >
            GitHub
          </a>
        </nav>
      </div>
    </footer>
  )
}
