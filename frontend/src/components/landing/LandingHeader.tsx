import { useState } from 'react'
import { Link, useLocation } from 'react-router-dom'
import { Compass, Menu, X } from 'lucide-react'

const NAV_LINKS = [
  { href: '#how', label: 'How it works' },
  { href: '#sample', label: 'Sample report' },
  { href: '#data', label: 'Your data' },
] as const

export function LandingHeader() {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false)
  const location = useLocation()
  const isHomePage = location.pathname === '/'

  return (
    <header className="w-full px-6">
      <div className="mx-auto flex h-[88px] w-full max-w-[1120px] items-center justify-between gap-4">
        <Link
          to="/"
          className="inline-flex min-h-[44px] items-center gap-2 rounded-lg text-[18px] font-bold text-[#08482D] transition-colors hover:text-[#04301D] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#08482D] focus-visible:ring-offset-2 focus-visible:ring-offset-[#F5F8EF]"
        >
          <Compass className="h-[22px] w-[22px] shrink-0 text-[#08482D]" strokeWidth={2} aria-hidden="true" />
          <span>CareerPilot</span>
        </Link>

        <nav aria-label="Primary" className="hidden md:flex items-center gap-8 text-[15px]">
          {NAV_LINKS.map((link) => (
            <a
              key={link.href}
              href={isHomePage ? link.href : `/${link.href}`}
              className="inline-flex min-h-[44px] items-center text-[#3D423B] transition-colors hover:text-[#04301D] rounded-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#08482D] focus-visible:ring-offset-2 focus-visible:ring-offset-[#F5F8EF]"
            >
              {link.label}
            </a>
          ))}
        </nav>

        <div className="flex items-center gap-1.5">
          <Link
            to="/login"
            className="hidden md:inline-flex h-[44px] items-center justify-center rounded-full bg-white px-5 text-[14px] font-medium text-[#131612] transition-colors hover:bg-[#EAF1DF] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#08482D] focus-visible:ring-offset-2 focus-visible:ring-offset-[#F5F8EF]"
          >
            Sign in
          </Link>
          <Link
            to="/register"
            className="inline-flex h-[44px] items-center justify-center rounded-full bg-[#08482D] px-5 text-[14px] font-semibold text-white transition-colors hover:bg-[#04301D] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#08482D] focus-visible:ring-offset-2 focus-visible:ring-offset-[#F5F8EF]"
          >
            Sign up
          </Link>

          <button
            type="button"
            onClick={() => setMobileMenuOpen((prev) => !prev)}
            aria-expanded={mobileMenuOpen}
            aria-controls="landing-mobile-menu"
            aria-label={mobileMenuOpen ? 'Close navigation menu' : 'Open navigation menu'}
            className="inline-flex md:hidden h-[44px] w-[44px] items-center justify-center rounded-full bg-white text-[#131612] transition-colors hover:bg-[#EAF1DF] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#08482D]"
          >
            {mobileMenuOpen ? (
              <X className="h-5 w-5" aria-hidden="true" />
            ) : (
              <Menu className="h-5 w-5" aria-hidden="true" />
            )}
          </button>
        </div>
      </div>

      {mobileMenuOpen && (
        <div
          id="landing-mobile-menu"
          className="md:hidden mx-auto max-w-[1120px] rounded-2xl border border-[#DEE5D3] bg-white p-4 mb-4 space-y-2"
        >
          <nav aria-label="Mobile navigation" className="flex flex-col space-y-1">
            {NAV_LINKS.map((link) => (
              <a
                key={link.href}
                href={isHomePage ? link.href : `/${link.href}`}
                onClick={() => setMobileMenuOpen(false)}
                className="flex min-h-[44px] items-center rounded-lg px-3 text-[15px] font-medium text-[#131612] hover:bg-[#F5F8EF] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#08482D]"
              >
                {link.label}
              </a>
            ))}
          </nav>
          <div className="pt-2 border-t border-[#DEE5D3]">
            <Link
              to="/login"
              onClick={() => setMobileMenuOpen(false)}
              className="flex min-h-[44px] w-full items-center justify-center rounded-full border border-[#DEE5D3] bg-[#F5F8EF] px-4 text-[14px] font-medium text-[#131612] hover:bg-[#EAF1DF] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#08482D]"
            >
              Sign in
            </Link>
          </div>
        </div>
      )}
    </header>
  )
}
