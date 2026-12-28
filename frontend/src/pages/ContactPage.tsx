import { useEffect } from 'react'
import { Link } from 'react-router-dom'
import { LandingFooter } from '../components/landing/DataAndFaqSection'
import { LandingHeader } from '../components/landing/LandingHeader'

export function ContactPage() {
  useEffect(() => {
    document.title = 'Contact — CareerPilot'
    window.scrollTo(0, 0)
  }, [])

  return (
    <div className="min-h-screen bg-[#F7F5F0] text-[#181715] font-sans antialiased flex flex-col">
      <LandingHeader />

      <main id="main-content" className="flex-1 py-14 sm:py-20">
        <div className="mx-auto max-w-3xl px-4 sm:px-6 lg:px-8 space-y-8">
          <div className="space-y-2 border-b border-[#E3E0D8] pb-6">
            <h1 className="text-3xl font-semibold tracking-tight text-[#181715]">Contact</h1>
            <p className="text-sm text-[#57534E]">
              Questions about CareerPilot, feedback, or data inquiries.
            </p>
          </div>

          <div className="rounded-2xl border border-[#E3E0D8] bg-white p-6 shadow-card space-y-4 text-sm text-[#44403C] leading-relaxed">
            <p>
              CareerPilot is maintained as an engineering readiness assessment platform powered by
              Alibaba Cloud Qwen.
            </p>
            <div className="space-y-2 pt-2 border-t border-[#EDEAE2]">
              <p>
                <span className="font-semibold text-[#181715]">Support &amp; data requests:</span>{' '}
                A public support email address is not yet configured for this deployment. You can
                delete uploaded Knowledge Base documents directly inside the app.
              </p>
              <p>
                <span className="font-semibold text-[#181715]">Interactive sample:</span>{' '}
                <Link to="/demo" className="font-medium text-[#181715] underline underline-offset-4">
                  Explore the sample dashboard without an account
                </Link>
              </p>
            </div>
          </div>
        </div>
      </main>

      <LandingFooter />
    </div>
  )
}
