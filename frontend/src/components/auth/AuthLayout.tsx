import { useEffect, useState } from 'react'
import type { ReactNode } from 'react'
import { Link } from 'react-router-dom'
import { motion, useReducedMotion } from 'framer-motion'
import { Compass, ArrowRight } from 'lucide-react'

import { ProductShowcase } from './ProductShowcase'

interface AuthLayoutProps {
  title: string
  heading: string
  children: ReactNode
}

function useIsDesktopOrTablet(): boolean {
  const [matches, setMatches] = useState<boolean>(() => {
    if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') {
      return true
    }
    return window.matchMedia('(min-width: 768px)').matches
  })

  useEffect(() => {
    if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') {
      return
    }
    const mediaQuery = window.matchMedia('(min-width: 768px)')
    const onChange = (event: MediaQueryListEvent) => setMatches(event.matches)
    mediaQuery.addEventListener('change', onChange)
    return () => mediaQuery.removeEventListener('change', onChange)
  }, [])

  return matches
}

export function AuthLayout({ title, heading, children }: AuthLayoutProps) {
  const prefersReducedMotion = useReducedMotion()
  const showShowcase = useIsDesktopOrTablet()

  useEffect(() => {
    document.title = `${title} | CareerPilot AI`
  }, [title])

  return (
    <div className="min-h-screen w-full flex flex-col md:flex-row bg-[#FAF9F6] font-sans antialiased text-[#181715] selection:bg-[#181715]/10 selection:text-[#181715]">
      <style>{`
        input:-webkit-autofill,
        input:-webkit-autofill:hover,
        input:-webkit-autofill:focus,
        input:-webkit-autofill:active {
          -webkit-box-shadow: 0 0 0 1000px #ffffff inset !important;
          box-shadow: 0 0 0 1000px #ffffff inset !important;
          -webkit-text-fill-color: #181715 !important;
          caret-color: #181715 !important;
          transition: background-color 5000s ease-in-out 0s;
        }
      `}</style>

      {/* ── Left Side: Authentication ── */}
      <main
        id="main-content"
        className="flex-1 md:w-1/2 lg:w-[46%] flex flex-col justify-center items-center bg-white md:border-r md:border-[#E3E0D8] px-5 py-6 sm:px-8 lg:px-12"
      >
        <div className="w-full max-w-[400px] space-y-5">
          {/* CareerPilot Logo */}
          <div className="flex items-center gap-2.5">
            <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-[#181715] text-white">
              <Compass className="h-4 w-4 text-white" aria-hidden="true" />
            </div>
            <span className="text-base font-semibold tracking-tight text-[#181715]">
              CareerPilot AI
            </span>
          </div>

          {/* Single Heading */}
          <h1 className="text-2xl font-semibold tracking-tight text-[#181715]">
            {heading}
          </h1>

          {/* Clerk Form */}
          <motion.div
            initial={prefersReducedMotion ? false : { opacity: 0, y: 4 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.18, ease: 'easeOut' }}
          >
            {children}
          </motion.div>

          {/* Secondary Demo CTA */}
          <div className="pt-1 border-t border-[#EDEAE2]">
            <Link
              to="/demo"
              className="mt-3 inline-flex w-full items-center justify-center gap-2 rounded-lg border border-[#D4D0C7] bg-white px-4 py-2.5 text-sm font-medium text-[#181715] shadow-xs transition-colors duration-150 hover:bg-[#FAF9F6] active:bg-[#F5F3EE] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#181715] focus-visible:ring-offset-2"
            >
              <span>Try the demo, no account needed</span>
              <ArrowRight className="h-4 w-4 text-[#57534E]" aria-hidden="true" />
            </Link>
          </div>
        </div>
      </main>

      {/* ── Right Side: Product Showcase (not mounted below 768px) ── */}
      {showShowcase && <ProductShowcase />}
    </div>
  )
}
