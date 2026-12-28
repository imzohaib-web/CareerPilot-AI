import { useEffect } from 'react'
import { LandingFooter } from '../components/landing/DataAndFaqSection'
import { LandingHeader } from '../components/landing/LandingHeader'

export function TermsPage() {
  useEffect(() => {
    document.title = 'Terms of Service — CareerPilot'
    window.scrollTo(0, 0)
  }, [])

  return (
    <div className="min-h-screen bg-[#F7F5F0] text-[#181715] font-sans antialiased flex flex-col">
      <LandingHeader />

      <main id="main-content" className="flex-1 py-14 sm:py-20">
        <div className="mx-auto max-w-3xl px-4 sm:px-6 lg:px-8 space-y-8">
          <div className="space-y-2 border-b border-[#E3E0D8] pb-6">
            <h1 className="text-3xl font-semibold tracking-tight text-[#181715]">
              Terms of Service
            </h1>
            <p className="text-sm text-[#57534E]">Last updated: December 28, 2026</p>
          </div>

          <div className="space-y-6 text-sm sm:text-base text-[#44403C] leading-relaxed">
            <section className="space-y-2">
              <h2 className="text-lg font-semibold text-[#181715]">1. Scope of the service</h2>
              <p>
                CareerPilot is a career readiness and technical interview preparation tool for
                students, graduates, and early-career engineers. Readiness scores, ATS resume
                benchmarks, and mock interview evaluations are educational guidance and do not
                guarantee job placement or employer ATS outcomes.
              </p>
            </section>

            <section className="space-y-2">
              <h2 className="text-lg font-semibold text-[#181715]">2. Your content</h2>
              <p>
                You retain ownership of the resumes, job descriptions, and documents you upload. You
                are responsible for ensuring you have the right to share any text or PDFs you submit
                for analysis.
              </p>
            </section>

            <section className="space-y-2">
              <h2 className="text-lg font-semibold text-[#181715]">3. Fair use &amp; availability</h2>
              <p>
                AI analysis endpoints are subject to daily usage quotas and rate limits to keep the
                service reliable for all users. Automated scraping or abuse of AI endpoints is
                prohibited.
              </p>
            </section>
          </div>
        </div>
      </main>

      <LandingFooter />
    </div>
  )
}
