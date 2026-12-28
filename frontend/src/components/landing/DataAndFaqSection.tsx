import { useState } from 'react'
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion'
import { ArrowRight, ChevronDown, Compass } from 'lucide-react'
import { Link } from 'react-router-dom'

import { FAQ_ITEMS } from '../../data/landingSampleData'

export function DataAndFaqSection() {
  const shouldReduceMotion = useReducedMotion()
  const [openFaqIdx, setOpenFaqIdx] = useState<number | null>(0)

  return (
    <>
      {/* Section 6: Your Data */}
      <section
        id="your-data"
        aria-labelledby="your-data-heading"
        className="scroll-mt-20 border-t border-[#E3E0D8] bg-white py-16 sm:py-24"
      >
        <div className="mx-auto max-w-[1240px] px-4 sm:px-6 lg:px-8">
          <div className="max-w-3xl space-y-6">
            <div className="space-y-3">
              <h2
                id="your-data-heading"
                className="text-2xl sm:text-3xl font-semibold tracking-tight text-[#181715]"
              >
                What happens to your resume
              </h2>
              <p className="text-base text-[#57534E] leading-relaxed">
                A resume contains personal details. Here is what CareerPilot stores, what is sent to
                our AI provider, and what stays on your device.
              </p>
            </div>

            <div className="divide-y divide-[#EDEAE2] border-y border-[#EDEAE2] text-sm">
              <div className="py-4 grid grid-cols-1 sm:grid-cols-12 gap-2 sm:gap-6">
                <span className="sm:col-span-4 font-semibold text-[#181715]">What is stored</span>
                <p className="sm:col-span-8 text-[#44403C] leading-relaxed">
                  Your career profile, extracted PDF resume text and scores, skill-gap results,
                  roadmap completion state, study logs, and text interview answers are stored in our
                  database so modules share context.
                </p>
              </div>
              <div className="py-4 grid grid-cols-1 sm:grid-cols-12 gap-2 sm:gap-6">
                <span className="sm:col-span-4 font-semibold text-[#181715]">
                  What goes to the AI provider
                </span>
                <p className="sm:col-span-8 text-[#44403C] leading-relaxed">
                  Resume text, job descriptions, mentor questions, and interview text answers are
                  sent to Alibaba Cloud Model Studio to generate structured assessments. Model
                  names are listed on our{' '}
                  <Link
                    to="/privacy"
                    className="font-medium text-[#181715] underline underline-offset-4 hover:text-[#44403C]"
                  >
                    Privacy Policy
                  </Link>
                  .
                </p>
              </div>
              <div className="py-4 grid grid-cols-1 sm:grid-cols-12 gap-2 sm:gap-6">
                <span className="sm:col-span-4 font-semibold text-[#181715]">
                  Camera & microphone
                </span>
                <p className="sm:col-span-8 text-[#44403C] leading-relaxed">
                  Mock interview camera preview and voice dictation run locally in your browser.
                  Audio and video are never recorded or uploaded.
                </p>
              </div>
              <div className="py-4 grid grid-cols-1 sm:grid-cols-12 gap-2 sm:gap-6">
                <span className="sm:col-span-4 font-semibold text-[#181715]">
                  Deletion & inquiries
                </span>
                <p className="sm:col-span-8 text-[#44403C] leading-relaxed">
                  You can delete documents you upload to your Knowledge Base at any time inside the
                  app. For account or stored-data removal inquiries, use our{' '}
                  <Link
                    to="/contact"
                    className="font-medium text-[#181715] underline underline-offset-4 hover:text-[#44403C]"
                  >
                    Contact page
                  </Link>{' '}
                  or review our{' '}
                  <Link
                    to="/privacy"
                    className="font-medium text-[#181715] underline underline-offset-4 hover:text-[#44403C]"
                  >
                    Privacy Policy
                  </Link>
                  .
                </p>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Section 7: Questions (FAQ Accordion with Hairline Dividers) */}
      <section
        aria-labelledby="faq-heading"
        className="border-t border-[#E3E0D8] py-16 sm:py-24"
      >
        <div className="mx-auto max-w-[1240px] px-4 sm:px-6 lg:px-8">
          <div className="max-w-3xl space-y-8">
            <h2
              id="faq-heading"
              className="text-2xl sm:text-3xl font-semibold tracking-tight text-[#181715]"
            >
              Common questions
            </h2>

            <div className="divide-y divide-[#E3E0D8] border-y border-[#E3E0D8]">
              {FAQ_ITEMS.map((item, idx) => {
                const isOpen = openFaqIdx === idx
                return (
                  <div key={item.q}>
                    <button
                      type="button"
                      aria-expanded={isOpen}
                      onClick={() => setOpenFaqIdx(isOpen ? null : idx)}
                      className="flex w-full min-h-[52px] items-center justify-between gap-4 py-4 text-left text-sm sm:text-base font-medium text-[#181715] hover:text-[#44403C] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#181715] rounded-sm"
                    >
                      <span>{item.q}</span>
                      <ChevronDown
                        className={`h-4 w-4 shrink-0 text-[#57534E] transition-transform duration-150 ${
                          isOpen ? 'rotate-180' : ''
                        }`}
                        aria-hidden="true"
                      />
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
                          <p className="pb-5 text-sm text-[#44403C] leading-relaxed max-w-2xl">
                            {item.a}
                          </p>
                        </motion.div>
                      )}
                    </AnimatePresence>
                  </div>
                )
              })}
            </div>
          </div>
        </div>
      </section>

      {/* Section 8: Final Step */}
      <section
        aria-labelledby="final-cta-heading"
        className="border-t border-[#E3E0D8] bg-white py-16 sm:py-20"
      >
        <div className="mx-auto max-w-[1240px] px-4 sm:px-6 lg:px-8">
          <div className="max-w-2xl space-y-5">
            <h2
              id="final-cta-heading"
              className="text-2xl sm:text-3xl font-semibold tracking-tight text-[#181715]"
            >
              Find your first gap
            </h2>
            <p className="text-base text-[#57534E] leading-relaxed">
              What you need: a PDF resume and a target role. An account is required to save your
              analysis.
            </p>
            <div className="flex flex-wrap items-center gap-3 pt-1">
              <Link
                to="/signup"
                className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-lg bg-[#181715] px-5 py-2.5 text-sm font-medium text-white shadow-xs transition-all duration-150 hover:bg-[#292524] active:scale-[0.99] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#181715] focus-visible:ring-offset-2"
              >
                <span>Analyze my resume</span>
                <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </Link>
              <Link
                to="/demo"
                className="inline-flex min-h-[44px] items-center justify-center rounded-lg border border-[#D4D0C7] bg-white px-5 py-2.5 text-sm font-medium text-[#181715] shadow-xs transition-colors hover:bg-[#FAF9F6] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#181715]"
              >
                See a sample report
              </Link>
            </div>
          </div>
        </div>
      </section>
    </>
  )
}

export function LandingFooter() {
  return (
    <footer className="border-t border-[#E3E0D8] bg-[#F7F5F0] py-10">
      <div className="mx-auto max-w-[1240px] px-4 sm:px-6 lg:px-8 flex flex-col sm:flex-row sm:items-center justify-between gap-6">
        <div className="flex items-center gap-3">
          <div className="flex h-6 w-6 items-center justify-center rounded-md bg-[#181715] text-white shrink-0">
            <Compass className="h-3.5 w-3.5 text-white" aria-hidden="true" />
          </div>
          <span className="text-sm font-semibold text-[#181715]">CareerPilot</span>
          <span className="text-xs text-[#57534E]">· Built by Zohaib Umer and Badar Nadeem</span>
        </div>

        <nav aria-label="Footer" className="flex flex-wrap items-center gap-x-6 gap-y-2 text-xs font-medium text-[#44403C]">
          <Link to="/demo" className="hover:text-[#181715] py-1">
            See a sample report
          </Link>
          <Link to="/privacy" className="hover:text-[#181715] py-1">
            Privacy
          </Link>
          <Link to="/terms" className="hover:text-[#181715] py-1">
            Terms
          </Link>
          <Link to="/contact" className="hover:text-[#181715] py-1">
            Contact
          </Link>
          <a
            href="https://github.com/imzohaib-web/CareerPilot-AI"
            target="_blank"
            rel="noreferrer"
            className="hover:text-[#181715] py-1"
          >
            GitHub
          </a>
        </nav>
      </div>
    </footer>
  )
}
