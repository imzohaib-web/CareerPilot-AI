import { useEffect, useState } from 'react'
import { Link, useLocation } from 'react-router-dom'
import { ArrowRight, Compass, Menu, X } from 'lucide-react'

const NAV_LINKS = [
  { href: '#how-it-works', id: 'how-it-works', label: 'How it works' },
  { href: '#sample-report', id: 'sample-report', label: 'Sample report' },
  { href: '#your-data', id: 'your-data', label: 'Your data' },
] as const

export function LandingHeader() {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false)
  const [activeSection, setActiveSection] = useState<string | null>(null)
  const location = useLocation()
  const isHomePage = location.pathname === '/'

  useEffect(() => {
    if (!isHomePage) return

    const sectionIds = NAV_LINKS.map((l) => l.id)
    const elements = sectionIds
      .map((id) => document.getElementById(id))
      .filter((el): el is HTMLElement => el !== null)

    if (elements.length === 0 || typeof IntersectionObserver === 'undefined') return

    const handleScrollTop = () => {
      if (window.scrollY < 140) {
        setActiveSection(null)
      }
    }

    const observer = new IntersectionObserver(
      (entries) => {
        if (window.scrollY < 140) {
          setActiveSection(null)
          return
        }
        const visible = entries
          .filter((e) => e.isIntersecting)
          .sort((a, b) => b.intersectionRatio - a.intersectionRatio)
        if (visible[0]?.target?.id) {
          setActiveSection(visible[0].target.id)
        }
      },
      { rootMargin: '-20% 0px -55% 0px', threshold: [0.1, 0.4] }
    )

    elements.forEach((el) => observer.observe(el))
    window.addEventListener('scroll', handleScrollTop, { passive: true })
    return () => {
      observer.disconnect()
      window.removeEventListener('scroll', handleScrollTop)
    }
  }, [isHomePage])

  return (
    <header className="sticky top-0 z-40 border-b border-[#E3E0D8] bg-white/95 backdrop-blur-xs">
      <div className="mx-auto flex h-16 max-w-[1240px] items-center justify-between px-4 sm:px-6 lg:px-8">
        <div className="flex items-center gap-8">
          <Link
            to="/"
            className="flex items-center gap-2.5 rounded-lg py-1 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#181715]"
          >
            <div className="flex h-7 w-7 items-center justify-center rounded-md bg-[#181715] text-white shrink-0">
              <Compass className="h-4 w-4 text-white" aria-hidden="true" />
            </div>
            <span className="text-sm font-semibold tracking-tight text-[#181715]">
              CareerPilot
            </span>
          </Link>

          <nav aria-label="Primary" className="hidden md:flex items-center gap-6">
            {NAV_LINKS.map((link) => {
              const isActive = isHomePage && activeSection === link.id
              const targetHref = isHomePage ? link.href : `/${link.href}`
              return (
                <a
                  key={link.id}
                  href={targetHref}
                  onClick={() => setActiveSection(link.id)}
                  className={`relative py-2 text-sm font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#181715] rounded-sm ${
                    isActive
                      ? 'text-[#181715]'
                      : 'text-[#57534E] hover:text-[#181715]'
                  }`}
                >
                  <span>{link.label}</span>
                  {isActive && (
                    <span
                      aria-hidden="true"
                      className="absolute inset-x-0 -bottom-[13px] h-[2px] bg-[#181715]"
                    />
                  )}
                </a>
              )
            })}
          </nav>
        </div>

        <div className="hidden md:flex items-center gap-3">
          <Link
            to="/login"
            className="inline-flex min-h-[38px] items-center justify-center rounded-lg px-3.5 py-2 text-sm font-medium text-[#44403C] transition-colors hover:bg-[#FAF9F6] hover:text-[#181715] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#181715]"
          >
            Sign in
          </Link>
          <Link
            to="/signup"
            className="inline-flex min-h-[38px] items-center justify-center gap-1.5 rounded-lg bg-[#181715] px-4 py-2 text-sm font-medium text-white shadow-xs transition-all duration-150 hover:bg-[#292524] active:scale-[0.99] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#181715] focus-visible:ring-offset-2"
          >
            <span>Analyze my resume</span>
            <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
          </Link>
        </div>

        <button
          type="button"
          onClick={() => setMobileMenuOpen((prev) => !prev)}
          aria-expanded={mobileMenuOpen}
          aria-controls="landing-mobile-menu"
          aria-label={mobileMenuOpen ? 'Close navigation menu' : 'Open navigation menu'}
          className="inline-flex md:hidden h-11 w-11 items-center justify-center rounded-lg border border-[#E3E0D8] bg-white text-[#181715] hover:bg-[#FAF9F6] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#181715]"
        >
          {mobileMenuOpen ? (
            <X className="h-5 w-5" aria-hidden="true" />
          ) : (
            <Menu className="h-5 w-5" aria-hidden="true" />
          )}
        </button>
      </div>

      {mobileMenuOpen && (
        <div
          id="landing-mobile-menu"
          className="md:hidden border-t border-[#EDEAE2] bg-white px-4 py-4 space-y-2"
        >
          <nav aria-label="Mobile navigation" className="flex flex-col space-y-1">
            {NAV_LINKS.map((link) => (
              <a
                key={link.id}
                href={isHomePage ? link.href : `/${link.href}`}
                onClick={() => {
                  setActiveSection(link.id)
                  setMobileMenuOpen(false)
                }}
                className="flex min-h-[44px] items-center rounded-lg px-3 text-sm font-medium text-[#181715] hover:bg-[#FAF9F6]"
              >
                {link.label}
              </a>
            ))}
          </nav>
          <div className="pt-3 border-t border-[#EDEAE2] flex flex-col gap-2">
            <Link
              to="/login"
              onClick={() => setMobileMenuOpen(false)}
              className="inline-flex min-h-[44px] w-full items-center justify-center rounded-lg border border-[#D4D0C7] bg-white px-4 text-sm font-medium text-[#181715] hover:bg-[#FAF9F6]"
            >
              Sign in
            </Link>
            <Link
              to="/signup"
              onClick={() => setMobileMenuOpen(false)}
              className="inline-flex min-h-[44px] w-full items-center justify-center gap-2 rounded-lg bg-[#181715] px-4 text-sm font-medium text-white hover:bg-[#292524]"
            >
              <span>Analyze my resume</span>
              <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </Link>
          </div>
        </div>
      )}
    </header>
  )
}
