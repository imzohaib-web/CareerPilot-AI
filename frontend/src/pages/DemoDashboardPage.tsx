import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { Compass } from 'lucide-react'

import { ProgressDashboardPage } from './ProgressDashboardPage'
import { Badge } from '../components/ui/Badge'
import { DEMO_ROLE_DASHBOARDS, SAMPLE_ROLE_REPORTS } from '../data/landingSampleData'

export function DemoDashboardPage() {
  const [selectedRoleId, setSelectedRoleId] = useState<string>(SAMPLE_ROLE_REPORTS[0].id)
  const activeReport =
    SAMPLE_ROLE_REPORTS.find((r) => r.id === selectedRoleId) ?? SAMPLE_ROLE_REPORTS[0]
  const activeDemoData =
    DEMO_ROLE_DASHBOARDS[selectedRoleId] ?? DEMO_ROLE_DASHBOARDS.backend

  useEffect(() => {
    document.title = 'Sample Report | CareerPilot'
  }, [])

  return (
    <div className="min-h-screen bg-[#F7F5F0] text-[#181715] font-sans antialiased flex flex-col">
      <header className="sticky top-0 z-40 border-b border-[#E3E0D8] bg-white">
        <div className="mx-auto flex h-14 max-w-[1240px] items-center justify-between px-4 sm:px-6 lg:px-8">
          <div className="flex items-center gap-3">
            <Link
              to="/"
              className="flex items-center gap-2 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#181715] rounded-md"
            >
              <div className="flex h-7 w-7 items-center justify-center rounded-lg bg-[#181715] text-white">
                <Compass className="h-4 w-4 text-white" aria-hidden="true" />
              </div>
              <span className="text-sm font-semibold tracking-tight text-[#181715]">
                CareerPilot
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

      <div className="border-b border-[#E3E0D8] bg-[#FAF9F6]">
        <div className="mx-auto flex max-w-[1240px] flex-wrap items-center justify-between gap-3 px-4 py-2.5 sm:px-6 lg:px-8">
          <p className="text-xs text-[#57534E]">
            Viewing sample candidate:{' '}
            <span className="font-semibold text-[#181715]">{activeReport.candidateName}</span> ·{' '}
            {activeReport.experienceLabel}
          </p>
          <div role="tablist" aria-label="Sample target roles" className="flex flex-wrap gap-1.5">
            {SAMPLE_ROLE_REPORTS.map((role) => {
              const active = role.id === selectedRoleId
              return (
                <button
                  key={role.id}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  onClick={() => setSelectedRoleId(role.id)}
                  className={`rounded-lg px-3 py-1.5 text-xs font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#181715] ${
                    active
                      ? 'bg-[#181715] text-white'
                      : 'border border-[#E3E0D8] bg-white text-[#44403C] hover:bg-[#F5F3EE]'
                  }`}
                >
                  {role.roleLabel}
                </button>
              )
            })}
          </div>
        </div>
      </div>

      <main id="main-content" className="flex-1">
        <ProgressDashboardPage isDemo demoData={activeDemoData} />
      </main>
    </div>
  )
}
