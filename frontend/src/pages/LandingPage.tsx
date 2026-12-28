import { useEffect } from 'react'

import { DarkFeedbackSection } from '../components/landing/DarkFeedbackSection'
import { DataAndFaqSection, LandingFooter } from '../components/landing/DataAndFaqSection'
import { HeroSection } from '../components/landing/HeroSection'
import { HowItWorksSection } from '../components/landing/HowItWorksSection'
import { LandingHeader } from '../components/landing/LandingHeader'
import { MentorSection } from '../components/landing/MentorSection'

export function LandingPage() {
  useEffect(() => {
    document.title = 'CareerPilot — Know what’s missing before the interviewer does.'
  }, [])

  return (
    <div
      id="top"
      className="landing-theme min-h-screen overflow-x-hidden bg-[#F5F8EF] text-[#131612] antialiased selection:bg-[#08482D]/15 selection:text-[#131612] flex flex-col"
    >
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:fixed focus:top-4 focus:left-4 focus:z-50 focus:rounded-full focus:bg-[#08482D] focus:px-4 focus:py-2 focus:text-sm focus:font-semibold focus:text-white focus:outline-none"
      >
        Skip to main content
      </a>

      <LandingHeader />

      <main id="main-content" className="flex-1">
        <HeroSection />
        <HowItWorksSection />
        <DarkFeedbackSection />
        <MentorSection />
        <DataAndFaqSection />
      </main>

      <LandingFooter />
    </div>
  )
}
