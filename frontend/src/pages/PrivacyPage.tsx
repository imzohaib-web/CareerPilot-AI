import { useEffect } from 'react'
import { Link } from 'react-router-dom'
import { LandingFooter } from '../components/landing/DataAndFaqSection'
import { LandingHeader } from '../components/landing/LandingHeader'

export function PrivacyPage() {
  useEffect(() => {
    document.title = 'Privacy Policy — CareerPilot'
    window.scrollTo(0, 0)
  }, [])

  return (
    <div className="min-h-screen bg-[#F7F5F0] text-[#181715] font-sans antialiased flex flex-col">
      <LandingHeader />

      <main id="main-content" className="flex-1 py-14 sm:py-20">
        <div className="mx-auto max-w-3xl px-4 sm:px-6 lg:px-8 space-y-8">
          <div className="space-y-2 border-b border-[#E3E0D8] pb-6">
            <h1 className="text-3xl font-semibold tracking-tight text-[#181715]">Privacy Policy</h1>
            <p className="text-sm text-[#57534E]">Last updated: December 28, 2026</p>
          </div>

          <div className="space-y-6 text-sm sm:text-base text-[#44403C] leading-relaxed">
            <section className="space-y-2">
              <h2 className="text-lg font-semibold text-[#181715]">1. Information we store</h2>
              <p>
                When you create an account, authentication is handled by Clerk. Inside CareerPilot,
                we store your career profile (target role, experience level, baseline skills),
                extracted text from PDF resumes you upload, skill-gap analyses, learning roadmaps,
                quiz attempts, study logs, Knowledge Base documents, and text responses from mock
                interviews.
              </p>
            </section>

            <section className="space-y-2">
              <h2 className="text-lg font-semibold text-[#181715]">2. AI processing</h2>
              <p>
                To generate resume evaluations, skill-gap comparisons, learning roadmaps, mentor
                replies, and interview feedback, relevant text context is sent to Alibaba Cloud
                Model Studio (<code className="font-mono text-xs">qwen-plus</code> and{' '}
                <code className="font-mono text-xs">text-embedding-v3</code>).
              </p>
            </section>

            <section className="space-y-2">
              <h2 className="text-lg font-semibold text-[#181715]">
                3. Camera &amp; microphone in Mock Interviews
              </h2>
              <p>
                In Video &amp; Voice mode, your camera feed is rendered locally in your browser for
                self-preview and voice dictation uses your browser’s Web Speech API. Audio and
                video streams are never recorded or uploaded to our servers.
              </p>
            </section>

            <section className="space-y-2">
              <h2 className="text-lg font-semibold text-[#181715]">4. Data deletion &amp; contact</h2>
              <p>
                You can delete documents you upload to your personal Knowledge Base directly from
                the Knowledge Base page. For questions or requests regarding stored account data,
                please reach out via our{' '}
                <Link to="/contact" className="font-medium text-[#181715] underline underline-offset-4">
                  Contact page
                </Link>
                .
              </p>
            </section>
          </div>
        </div>
      </main>

      <LandingFooter />
    </div>
  )
}
