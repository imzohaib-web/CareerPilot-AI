import { useEffect } from 'react'
import { Link } from 'react-router-dom'
import { Compass } from 'lucide-react'

import { ProgressDashboardPage } from './ProgressDashboardPage'
import { Badge } from '../components/ui/Badge'

export function DemoDashboardPage() {
  useEffect(() => {
    document.title = 'Interactive Demo | CareerPilot AI'
  }, [])

  return (
    <div className="min-h-screen bg-[#F7F5F0] text-[#181715] font-sans antialiased flex flex-col">
      <header className="sticky top-0 z-40 border-b border-[#E3E0D8] bg-white">
        <div className="mx-auto flex h-14 max-w-[1240px] items-center justify-between px-4 sm:px-6 lg:px-8">
          <div className="flex items-center gap-3">
            <Link
              to="/login"
              className="flex items-center gap-2 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#181715] rounded-md"
            >
              <div className="flex h-7 w-7 items-center justify-center rounded-lg bg-[#181715] text-white">
                <Compass className="h-4 w-4 text-white" aria-hidden="true" />
              </div>
              <span className="text-sm font-semibold tracking-tight text-[#181715]">
                CareerPilot AI
              </span>
            </Link>
            <Badge variant="neutral" size="sm">
              Sample data
            </Badge>
          </div>

          <div className="flex items-center gap-2.5">
            <Link
              to="/login"
              className="inline-flex items-center justify-center rounded-md border border-[#D4D0C7] bg-white px-3 py-1.5 text-xs font-medium text-[#181715] transition-colors hover:bg-[#FAF9F6]"
            >
              Sign in
            </Link>
            <Link
              to="/signup"
              className="inline-flex items-center justify-center rounded-md bg-[#181715] px-3 py-1.5 text-xs font-medium text-white shadow-xs transition-colors hover:bg-[#292524]"
            >
              Sign up
            </Link>
          </div>
        </div>
      </header>

      <main id="main-content" className="flex-1">
        <ProgressDashboardPage isDemo />
      </main>
    </div>
  )
}
