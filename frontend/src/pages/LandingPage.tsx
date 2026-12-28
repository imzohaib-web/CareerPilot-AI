import { useEffect } from 'react'
import { ArrowRight } from 'lucide-react'
import { Link } from 'react-router-dom'

import { DataAndFaqSection, LandingFooter } from '../components/landing/DataAndFaqSection'
import { EvidenceAndMentor } from '../components/landing/EvidenceAndMentor'
import { JourneyShowcase } from '../components/landing/JourneyShowcase'
import { LandingHeader } from '../components/landing/LandingHeader'
import { ReadinessReportPreview } from '../components/landing/ReadinessReportPreview'

export function LandingPage() {
  useEffect(() => {
    document.title = 'CareerPilot — Career Readiness Assessment for Engineers'
  }, [])

  return (
    <div className="min-h-screen bg-[#F7F5F0] text-[#181715] font-sans antialiased selection:bg-[#181715]/10 selection:text-[#181715] flex flex-col">
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:fixed focus:top-4 focus:left-4 focus:z-50 focus:rounded-lg focus:bg-[#181715] focus:px-4 focus:py-2 focus:text-sm focus:font-medium focus:text-white focus:shadow-elevation-3 focus:outline-none"
      >
        Skip to main content
      </a>

      <LandingHeader />

      <main id="main-content" className="flex-1">
        {/* Section 2: Split Hero with Live Sample Readiness Report */}
        <section aria-labelledby="hero-heading" className="py-12 sm:py-16 lg:py-20">
          <div className="mx-auto max-w-[1240px] px-4 sm:px-6 lg:px-8">
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12 items-center">
              <div className="lg:col-span-6 space-y-6">
                <h1
                  id="hero-heading"
                  className="text-4xl sm:text-5xl lg:text-[54px] font-semibold tracking-[-0.03em] leading-[1.08] text-[#181715]"
                >
                  Know what’s missing before the interviewer does.
                </h1>

                <p className="max-w-xl text-base sm:text-lg text-[#44403C] leading-relaxed">
                  Upload your resume and pick a target role. CareerPilot scores your readiness,
                  shows the skills you’re missing, and gives graduates and early-career engineers a
                  plan to close the gaps.
                </p>

                <div className="flex flex-wrap items-center gap-3 pt-1">
                  <Link
                    to="/signup"
                    className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-lg bg-[#181715] px-5 py-2.5 text-sm font-medium text-white shadow-xs transition-all duration-150 hover:bg-[#292524] active:scale-[0.99] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#181715] focus-visible:ring-offset-2"
                  >
                    <span>Analyze my resume</span>
                    <ArrowRight className="h-4 w-4" aria-hidden="true" />
                  </Link>

                  <a
                    href="#sample-report"
                    className="inline-flex min-h-[44px] items-center justify-center rounded-lg border border-[#D4D0C7] bg-white px-5 py-2.5 text-sm font-medium text-[#181715] shadow-xs transition-colors hover:bg-[#FAF9F6] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#181715]"
                  >
                    See a sample report
                  </a>
                </div>

                <p className="text-xs text-[#57534E]">
                  Your score shows how it was calculated. Advice cites your resume and our role
                  rubrics.
                </p>
              </div>

              <div className="lg:col-span-6">
                <ReadinessReportPreview />
              </div>
            </div>
          </div>
        </section>

        {/* Section 3: 5-Step Journey */}
        <JourneyShowcase />

        {/* Sections 4 & 5: Concrete Proof & Grounded Mentor */}
        <EvidenceAndMentor />

        {/* Sections 6, 7 & 8: Your Data, Common Questions, Final Step */}
        <DataAndFaqSection />
      </main>

      {/* Section 9: Footer */}
      <LandingFooter />
    </div>
  )
}
