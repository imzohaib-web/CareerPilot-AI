import { useMemo, useState } from 'react'
import { ChevronDown, ChevronUp, Database, ExternalLink } from 'lucide-react'
import type { CitationRef } from '../../types'
import { deduplicateSources, parseResourceUrl } from '../../utils/roadmapInsights'

interface GroundedSourcesSectionProps {
  sources?: CitationRef[]
  title?: string
  subtitle?: string
  defaultOpen?: boolean
}

export function GroundedSourcesSection({
  sources,
  title = 'Requirement sources',
  subtitle,
  defaultOpen = false,
}: GroundedSourcesSectionProps) {
  const [isOpen, setIsOpen] = useState(defaultOpen)
  const uniqueSources = useMemo(() => deduplicateSources(sources), [sources])

  if (uniqueSources.length === 0) {
    return null
  }

  return (
    <section
      aria-label={title}
      className="rounded-xl border border-[#E3E0D8] bg-white shadow-card overflow-hidden text-xs"
    >
      <button
        type="button"
        onClick={() => setIsOpen((prev) => !prev)}
        aria-expanded={isOpen}
        className="flex items-center justify-between w-full px-5 py-4 text-left hover:bg-[#FAF9F6] transition-colors"
      >
        <div className="space-y-0.5 min-w-0">
          <div className="flex items-center gap-2">
            <Database className="h-4 w-4 text-[#57534E] shrink-0" />
            <span className="text-sm font-semibold text-[#181715]">{title}</span>
            <span className="rounded-md bg-[#FAF9F6] border border-[#E3E0D8] px-2 py-0.5 text-[11px] font-medium font-mono tabular-nums text-[#44403C]">
              {uniqueSources.length}
            </span>
          </div>
          {subtitle && <p className="text-xs text-[#57534E] pl-6">{subtitle}</p>}
        </div>
        <span className="flex items-center gap-1 text-xs font-medium text-[#57534E] shrink-0">
          <span>{isOpen ? 'Hide' : 'Inspect'}</span>
          {isOpen ? <ChevronUp className="h-4 w-4" /> : <ChevronDown className="h-4 w-4" />}
        </span>
      </button>

      {isOpen && (
        <div className="px-5 pb-5 pt-3 border-t border-[#EDEAE2] space-y-3 bg-[#FAF9F6]/60">
          {uniqueSources.map((src, idx) => {
            const isGlobal = src.scope === 'global'
            const simPercent = Math.min(100, Math.max(0, Math.round(src.similarity * 100)))
            const parsedLink = src.snippet ? parseResourceUrl(src.snippet) : { label: '', url: null }

            return (
              <div
                key={`${src.document_title}-${src.section_title ?? idx}`}
                className="rounded-lg border border-[#E3E0D8] bg-white p-3.5 space-y-2"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2 min-w-0">
                    <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded bg-[#181715] text-white font-mono text-[10px] font-semibold">
                      {idx + 1}
                    </span>
                    <span className="font-semibold text-[#181715] truncate text-xs">
                      {src.document_title}
                    </span>
                    {src.section_title && (
                      <span className="text-[#57534E] text-xs truncate max-w-[200px]">
                        · {src.section_title}
                      </span>
                    )}
                  </div>

                  <div className="flex items-center gap-2.5 shrink-0">
                    <span
                      className={`rounded-md px-2 py-0.5 text-[11px] font-medium border ${
                        isGlobal
                          ? 'bg-[#FAF9F6] border-[#E3E0D8] text-[#44403C]'
                          : 'bg-[#F0FDF4] border-[#BBF7D0] text-[#166534]'
                      }`}
                    >
                      {isGlobal ? 'Built-in role guide' : 'Your document'}
                    </span>
                    <div className="flex items-center gap-1.5 text-[11px] text-[#57534E] font-mono tabular-nums">
                      <span>{simPercent}% match</span>
                    </div>
                  </div>
                </div>

                {src.snippet && (
                  <p className="text-xs text-[#44403C] leading-relaxed bg-[#FAF9F6] p-2.5 rounded-md border border-[#EDEAE2]">
                    {src.snippet}
                    {parsedLink.url && (
                      <a
                        href={parsedLink.url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="ml-2 inline-flex items-center gap-1 font-medium text-[#181715] underline underline-offset-2 hover:text-[#44403C]"
                      >
                        <span>Open link</span>
                        <ExternalLink className="h-3 w-3" />
                      </a>
                    )}
                  </p>
                )}
              </div>
            )
          })}
        </div>
      )}
    </section>
  )
}
