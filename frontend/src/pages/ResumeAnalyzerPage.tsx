import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion'
import {
  AlertCircle,
  AlertTriangle,
  ArrowRight,
  Award,
  Briefcase,
  CheckCircle2,
  ChevronDown,
  FileText,
  FolderGit2,
  GraduationCap,
  MapPin,
  RefreshCw,
  UploadCloud,
  X,
} from 'lucide-react'

import { describeApiError } from '../services/apiClient'
import * as resumeService from '../services/resume'
import type { ResumeAnalysis, ResumeAnalysisResponse } from '../types'
import { ProgressRing } from '../components/ui/ProgressRing'
import { Skeleton } from '../components/ui/Skeleton'
import {
  buildNextStep,
  buildRankedFixes,
  buildScoreBreakdown,
  categorizeSkills,
  formatResumeDate,
  getScoreRating,
  selectTopStrengths,
} from '../utils/resumeInsights'

const MAX_FILE_SIZE_MB = 5
const MAX_FILE_SIZE_BYTES = MAX_FILE_SIZE_MB * 1024 * 1024

export function ResumeAnalyzerPage() {
  const fileInputRef = useRef<HTMLInputElement>(null)
  const shouldReduceMotion = useReducedMotion()

  // File selection & upload state
  const [selectedFile, setSelectedFile] = useState<File | null>(null)
  const [fileError, setFileError] = useState<string | null>(null)
  const [isDragging, setIsDragging] = useState(false)

  // Analysis & restore state
  const [isInitialLoading, setIsInitialLoading] = useState(true)
  const [isAnalyzing, setIsAnalyzing] = useState(false)
  const [analysisError, setAnalysisError] = useState<string | null>(null)
  const [result, setResult] = useState<ResumeAnalysisResponse | null>(null)
  const [loadError, setLoadError] = useState<string | null>(null)

  const loadLatest = useCallback(async () => {
    try {
      setLoadError(null)
      setIsInitialLoading(true)
      const prev = await resumeService.fetchLatestResume()
      if (prev) setResult(prev)
    } catch (err) {
      setLoadError(describeApiError(err).message)
    } finally {
      setIsInitialLoading(false)
    }
  }, [])

  useEffect(() => {
    loadLatest()
  }, [loadLatest])

  // ── File validation & selection ────────────────────────────────────────

  function validateAndSetFile(file: File) {
    setFileError(null)
    setAnalysisError(null)
    setSelectedFile(null)

    if (!file.name.toLowerCase().endsWith('.pdf')) {
      setFileError('Only PDF files are accepted. Please select a valid .pdf file.')
      return
    }

    if (file.size > MAX_FILE_SIZE_BYTES) {
      setFileError(
        `File is too large (${(file.size / (1024 * 1024)).toFixed(1)} MB). Maximum allowed size is ${MAX_FILE_SIZE_MB} MB.`
      )
      return
    }

    if (file.size === 0) {
      setFileError('The selected PDF file is empty.')
      return
    }

    setSelectedFile(file)
  }

  function handleFileChange(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0]
    if (file) validateAndSetFile(file)
  }

  function clearSelectedFile() {
    setSelectedFile(null)
    setFileError(null)
    if (fileInputRef.current) fileInputRef.current.value = ''
  }

  function handleDragOver(e: React.DragEvent) {
    e.preventDefault()
    if (!isAnalyzing) setIsDragging(true)
  }

  function handleDragLeave(e: React.DragEvent) {
    e.preventDefault()
    setIsDragging(false)
  }

  function handleDrop(e: React.DragEvent) {
    e.preventDefault()
    setIsDragging(false)
    if (isAnalyzing) return
    const file = e.dataTransfer.files?.[0]
    if (file) validateAndSetFile(file)
  }

  // ── Submit for Analysis ────────────────────────────────────────────────

  async function handleAnalyze() {
    if (!selectedFile || isAnalyzing) return
    setAnalysisError(null)
    setFileError(null)
    setIsAnalyzing(true)

    try {
      const data = await resumeService.analyzeResume(selectedFile)
      setResult(data)
      setSelectedFile(null)
      if (fileInputRef.current) fileInputRef.current.value = ''
    } catch (err) {
      setAnalysisError(describeApiError(err).message)
    } finally {
      setIsAnalyzing(false)
    }
  }

  // Derived insights
  const rankedFixes = useMemo(
    () => (result ? buildRankedFixes(result.analysis) : []),
    [result]
  )
  const topStrengths = useMemo(
    () => (result ? selectTopStrengths(result.analysis.strengths, 3) : []),
    [result]
  )
  const skillGroups = useMemo(
    () => (result ? categorizeSkills(result.analysis.skills_detected) : []),
    [result]
  )
  const scoreBreakdown = useMemo(
    () => (result ? buildScoreBreakdown(result, rankedFixes) : []),
    [result, rankedFixes]
  )
  const nextStep = useMemo(
    () => (result ? buildNextStep(result, rankedFixes) : null),
    [result, rankedFixes]
  )

  return (
    <div className="mx-auto w-full max-w-4xl px-4 sm:px-6 lg:px-8 py-6 sm:py-8 space-y-6">
      {/* Hidden file input shared by initial upload and replacement */}
      <input
        ref={fileInputRef}
        type="file"
        accept=".pdf,application/pdf"
        onChange={handleFileChange}
        disabled={isAnalyzing}
        className="hidden"
        aria-label="Upload PDF resume"
      />

      {/* ── Page Header ─────────────────────────────────────────────────── */}
      <header className="pb-4 border-b border-[#E3E0D8]">
        <h1 className="text-2xl font-bold tracking-tight text-[#181715]">Resume</h1>
        <p className="mt-1 text-sm text-[#57534E] max-w-2xl">
          Evaluate ATS readability, review prioritized fixes, and inspect what we read from your PDF.
        </p>
      </header>

      {/* ── Initial Restore Skeleton ────────────────────────────────────── */}
      {isInitialLoading && !result && (
        <div className="space-y-4" aria-busy="true" aria-label="Loading resume analysis">
          <div className="bg-white rounded-xl border border-[#E3E0D8] p-6 space-y-4">
            <Skeleton className="h-5 w-40" />
            <Skeleton className="h-28 w-full rounded-lg" />
          </div>
        </div>
      )}

      {/* ── Error Restoring Previous Analysis ───────────────────────────── */}
      {!isInitialLoading && loadError && !result && (
        <div
          role="alert"
          className="rounded-xl bg-[#FEF2F2] border border-[#FECACA] px-4 py-3 text-sm text-[#991B1B] flex items-center justify-between gap-3"
        >
          <div className="flex items-center gap-2.5">
            <AlertCircle className="h-4 w-4 shrink-0 text-[#B91C1C]" />
            <span>Could not restore your previous analysis: {loadError}</span>
          </div>
          <button
            type="button"
            onClick={loadLatest}
            className="text-xs font-semibold underline underline-offset-2 hover:text-[#7F1D1D] shrink-0"
          >
            Retry
          </button>
        </div>
      )}

      {/* ── A. Resume File (Compact Row when analyzed, Full Dropzone otherwise) ── */}
      {!isInitialLoading && result ? (
        <section aria-label="Resume file" className="space-y-3">
          <div
            onDragOver={handleDragOver}
            onDragLeave={handleDragLeave}
            onDrop={handleDrop}
            className={`bg-white rounded-xl border px-4 sm:px-5 py-3.5 shadow-card transition-colors ${
              isDragging
                ? 'border-[#181715] bg-[#FAF9F6]'
                : 'border-[#E3E0D8]'
            }`}
          >
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="flex items-center gap-3 min-w-0">
                <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-[#FAF9F6] border border-[#E3E0D8] text-[#181715]">
                  <FileText className="h-4 w-4" />
                </div>
                <div className="min-w-0">
                  <p className="text-sm font-semibold text-[#181715] truncate">
                    {result.filename}
                  </p>
                  <p className="text-xs text-[#57534E]">
                    <span className="font-mono tabular-nums">
                      {result.extracted_text_length.toLocaleString()}
                    </span>{' '}
                    characters read · Analyzed {formatResumeDate(result.analyzed_at)}
                  </p>
                </div>
              </div>

              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                disabled={isAnalyzing}
                className="inline-flex items-center justify-center gap-1.5 rounded-lg border border-[#D4D0C7] bg-white px-3.5 py-2 text-xs font-medium text-[#181715] hover:bg-[#FAF9F6] hover:border-[#181715]/40 transition-colors disabled:opacity-50 self-start sm:self-auto shrink-0"
              >
                <UploadCloud className="h-3.5 w-3.5 text-[#57534E]" />
                <span>Replace resume</span>
              </button>
            </div>

            {/* Pending replacement confirmation bar */}
            {selectedFile && (
              <div className="mt-3 pt-3 border-t border-[#EDEAE2] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div className="flex items-center gap-2 min-w-0 text-xs">
                  <FileText className="h-4 w-4 text-[#181715] shrink-0" />
                  <span className="font-medium text-[#181715] truncate">
                    {selectedFile.name}
                  </span>
                  <span className="text-[#57534E] font-mono tabular-nums shrink-0">
                    ({(selectedFile.size / 1024).toFixed(0)} KB)
                  </span>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={clearSelectedFile}
                    disabled={isAnalyzing}
                    className="inline-flex items-center gap-1 rounded-lg px-2.5 py-1.5 text-xs font-medium text-[#57534E] hover:bg-[#FAF9F6] hover:text-[#181715] transition-colors disabled:opacity-50"
                  >
                    <X className="h-3.5 w-3.5" />
                    <span>Cancel</span>
                  </button>
                  <button
                    type="button"
                    onClick={handleAnalyze}
                    disabled={isAnalyzing}
                    className="inline-flex items-center justify-center gap-1.5 rounded-lg bg-[#181715] px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-[#292524] transition-colors disabled:opacity-50"
                  >
                    {isAnalyzing ? (
                      <>
                        <RefreshCw className="h-3.5 w-3.5 animate-spin" />
                        <span>Analyzing…</span>
                      </>
                    ) : (
                      <span>Analyze new resume</span>
                    )}
                  </button>
                </div>
              </div>
            )}
          </div>

          {fileError && <ErrorBanner message={fileError} />}
          {isAnalyzing && <AnalysisProgressBanner />}
          {analysisError && <ErrorBanner message={analysisError} />}
        </section>
      ) : !isInitialLoading ? (
        <section aria-label="Upload resume" className="bg-white rounded-xl border border-[#E3E0D8] p-5 sm:p-6 shadow-card space-y-4">
          <div
            role="button"
            tabIndex={0}
            onDragOver={handleDragOver}
            onDragLeave={handleDragLeave}
            onDrop={handleDrop}
            onClick={() => !isAnalyzing && fileInputRef.current?.click()}
            onKeyDown={(e) => {
              if ((e.key === 'Enter' || e.key === ' ') && !isAnalyzing) {
                e.preventDefault()
                fileInputRef.current?.click()
              }
            }}
            className={`relative flex flex-col items-center justify-center rounded-lg border-2 border-dashed p-8 text-center cursor-pointer transition-colors ${
              isDragging
                ? 'border-[#181715] bg-[#F5F3EE]'
                : selectedFile
                ? 'border-[#181715]/60 bg-[#FAF9F6]'
                : 'border-[#D4D0C7] hover:border-[#78716C] bg-[#FAF9F6]'
            }`}
          >
            <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-white border border-[#E3E0D8] text-[#181715] mb-3 shadow-xs">
              {selectedFile ? (
                <FileText className="h-5 w-5 text-[#181715]" />
              ) : (
                <UploadCloud className="h-5 w-5 text-[#57534E]" />
              )}
            </div>

            {selectedFile ? (
              <div className="space-y-1">
                <p className="text-sm font-semibold text-[#181715]">{selectedFile.name}</p>
                <p className="text-xs text-[#57534E]">
                  <span className="font-mono tabular-nums">
                    {(selectedFile.size / 1024).toFixed(0)} KB
                  </span>{' '}
                  · Ready to analyze
                </p>
              </div>
            ) : (
              <div className="space-y-1">
                <p className="text-sm font-semibold text-[#181715]">
                  Drop your PDF resume here, or click to browse
                </p>
                <p className="text-xs text-[#57534E]">
                  Selectable-text PDF up to {MAX_FILE_SIZE_MB} MB
                </p>
              </div>
            )}
          </div>

          {fileError && <ErrorBanner message={fileError} />}

          <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 pt-2 border-t border-[#EDEAE2]">
            <p className="text-xs text-[#57534E]">
              Text is extracted from your PDF to evaluate structure, skills, and ATS readability.
            </p>

            <div className="flex items-center gap-2 w-full sm:w-auto justify-end">
              {selectedFile && !isAnalyzing && (
                <button
                  type="button"
                  onClick={clearSelectedFile}
                  className="rounded-lg px-3 py-2 text-xs font-medium text-[#57534E] hover:bg-[#FAF9F6] hover:text-[#181715] transition-colors"
                >
                  Clear
                </button>
              )}
              <button
                type="button"
                onClick={handleAnalyze}
                disabled={!selectedFile || isAnalyzing}
                className="w-full sm:w-auto inline-flex items-center justify-center gap-2 rounded-lg bg-[#181715] px-4 py-2 text-xs font-semibold text-white shadow-xs hover:bg-[#292524] transition-colors disabled:opacity-45 disabled:pointer-events-none"
              >
                {isAnalyzing ? (
                  <>
                    <RefreshCw className="h-3.5 w-3.5 animate-spin" />
                    <span>Analyzing resume…</span>
                  </>
                ) : (
                  <>
                    <FileText className="h-3.5 w-3.5" />
                    <span>Analyze resume</span>
                  </>
                )}
              </button>
            </div>
          </div>

          {isAnalyzing && <AnalysisProgressBanner />}
          {analysisError && <ErrorBanner message={analysisError} />}
        </section>
      ) : null}

      {/* ── Main Analysis Hierarchy (B through G) ───────────────────────── */}
      {result && (
        <motion.div
          initial={shouldReduceMotion ? false : { opacity: 0, y: 6 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.25, ease: [0.16, 1, 0.3, 1] }}
          className="space-y-6"
        >
          {/* ── B. Resume Score ─────────────────────────────────────────── */}
          <ScoreSection
            score={result.analysis.score}
            summary={result.analysis.summary}
            breakdown={scoreBreakdown}
          />

          {/* ── C. Ranked Fixes ─────────────────────────────────────────── */}
          <RankedFixesSection fixes={rankedFixes} />

          {/* ── D. Resume Strengths (Max 3, visually secondary) ─────────── */}
          {topStrengths.length > 0 && (
            <StrengthsSection strengths={topStrengths} />
          )}

          {/* ── E. Extracted Skills (Grouped by category) ───────────────── */}
          {skillGroups.length > 0 && (
            <SkillsSection
              groups={skillGroups}
              totalCount={result.analysis.skills_detected.length}
            />
          )}

          {/* ── F. Parsed Content (Collapsed under "Check what we read") ── */}
          <ParsedContentDisclosure sections={result.analysis.sections} />

          {/* ── G. Next Step ────────────────────────────────────────────── */}
          {nextStep && (
            <section
              aria-label="Next step"
              className="bg-white rounded-xl border border-[#E3E0D8] p-5 sm:p-6 shadow-card flex flex-col sm:flex-row sm:items-center justify-between gap-4"
            >
              <div className="space-y-1">
                <p className="text-xs font-medium text-[#57534E]">Next step</p>
                <h2 className="text-base font-semibold text-[#181715]">
                  {nextStep.title}
                </h2>
                <p className="text-sm text-[#44403C] max-w-xl leading-relaxed">
                  {nextStep.description}
                </p>
              </div>
              <Link
                to={nextStep.ctaTo}
                className="inline-flex items-center justify-center gap-2 rounded-lg bg-[#181715] px-4 py-2.5 text-sm font-semibold text-white shadow-xs hover:bg-[#292524] transition-colors shrink-0"
              >
                <span>{nextStep.ctaLabel}</span>
                <ArrowRight className="h-4 w-4" />
              </Link>
            </section>
          )}
        </motion.div>
      )}
    </div>
  )
}

// ── Sub-components ────────────────────────────────────────────────────────

function ErrorBanner({ message }: { message: string }) {
  return (
    <div
      role="alert"
      className="flex items-start gap-2.5 rounded-lg bg-[#FEF2F2] border border-[#FECACA] px-3.5 py-2.5 text-xs font-medium text-[#991B1B]"
    >
      <AlertCircle className="h-4 w-4 shrink-0 text-[#B91C1C] mt-0.5" />
      <span>{message}</span>
    </div>
  )
}

function AnalysisProgressBanner() {
  return (
    <div
      role="status"
      aria-live="polite"
      className="rounded-lg bg-[#FAF9F6] border border-[#E3E0D8] px-3.5 py-2.5 text-xs text-[#44403C] flex items-center gap-2.5"
    >
      <RefreshCw className="h-4 w-4 text-[#181715] animate-spin shrink-0" />
      <span>
        Extracting text, evaluating structure, and checking ATS readability…
      </span>
    </div>
  )
}

function ScoreSection({
  score,
  summary,
  breakdown,
}: {
  score: number
  summary: string
  breakdown: ReturnType<typeof buildScoreBreakdown>
}) {
  const rating = getScoreRating(score)

  const ringVariant =
    rating.tier === 'strong'
      ? 'success'
      : rating.tier === 'moderate'
      ? 'warning'
      : 'warning'

  return (
    <section
      aria-label="Resume score"
      className="bg-white rounded-xl border border-[#E3E0D8] p-5 sm:p-6 shadow-card space-y-5"
    >
      <div className="flex flex-col sm:flex-row sm:items-center gap-5">
        <div className="flex items-center gap-4">
          <ProgressRing
            value={score}
            size={84}
            strokeWidth={7}
            variant={ringVariant}
            showValue={false}
            label={`Resume score ${score} out of 100`}
          />
          <div>
            <p className="text-xs font-medium text-[#57534E]">Resume score</p>
            <div className="flex items-baseline gap-1.5">
              <span className="text-4xl font-bold tracking-tight text-[#181715] font-mono tabular-nums">
                {score}
              </span>
              <span className="text-sm font-medium text-[#57534E] font-mono tabular-nums">
                / 100
              </span>
            </div>
          </div>
        </div>

        <div className="sm:border-l sm:border-[#EDEAE2] sm:pl-5 space-y-1 flex-1">
          <div className="flex items-center gap-2">
            <h2 className="text-base font-semibold text-[#181715]">{rating.label}</h2>
          </div>
          <p className="text-sm text-[#44403C] leading-relaxed">{rating.description}</p>
        </div>
      </div>

      {summary && (
        <p className="text-sm text-[#44403C] leading-relaxed pt-4 border-t border-[#EDEAE2]">
          {summary}
        </p>
      )}

      {/* Actual Breakdown from Parsed Signals */}
      <div className="pt-4 border-t border-[#EDEAE2] space-y-3">
        <div className="flex flex-col sm:flex-row sm:items-baseline justify-between gap-1">
          <h3 className="text-xs font-semibold text-[#181715]">
            What contributes to this score
          </h3>
          <p className="text-xs text-[#57534E]">
            Overall 0–100 ATS compatibility and early-career readiness evaluation
          </p>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          {breakdown.map((item) => (
            <div
              key={item.label}
              className="rounded-lg bg-[#FAF9F6] border border-[#EDEAE2] px-3.5 py-3 flex items-start justify-between gap-3"
            >
              <div className="space-y-0.5 min-w-0">
                <p className="text-xs font-medium text-[#44403C]">{item.label}</p>
                <p className="text-xs text-[#57534E] leading-snug">{item.detail}</p>
              </div>
              <span
                className={`text-xs font-semibold font-mono tabular-nums shrink-0 px-2 py-0.5 rounded border ${
                  item.status === 'positive'
                    ? 'bg-[#F0FDF4] border-[#BBF7D0] text-[#166534]'
                    : item.status === 'attention'
                    ? 'bg-[#FFFBEB] border-[#FDE68A] text-[#92400E]'
                    : 'bg-white border-[#E3E0D8] text-[#181715]'
                }`}
              >
                {item.value}
              </span>
            </div>
          ))}
        </div>
      </div>
    </section>
  )
}

function RankedFixesSection({
  fixes,
}: {
  fixes: ReturnType<typeof buildRankedFixes>
}) {
  const issueCount = fixes.filter((f) => f.severity === 'issue').length
  const optionalCount = fixes.filter((f) => f.severity === 'optional').length

  return (
    <section
      aria-label="Ranked fixes"
      className="bg-white rounded-xl border border-[#E3E0D8] shadow-card overflow-hidden"
    >
      <div className="px-5 sm:px-6 py-4 border-b border-[#EDEAE2] flex flex-col sm:flex-row sm:items-center justify-between gap-2">
        <div>
          <h2 className="text-base font-semibold text-[#181715]">Ranked fixes</h2>
          <p className="text-xs text-[#57534E]">
            Prioritized by impact on ATS parsing and recruiter review, with duplicates merged.
          </p>
        </div>
        {fixes.length > 0 && (
          <div className="flex items-center gap-2 text-xs text-[#44403C] shrink-0">
            {issueCount > 0 && (
              <span className="inline-flex items-center gap-1 rounded-md bg-[#FFFBEB] border border-[#FDE68A] px-2 py-0.5 font-medium text-[#92400E]">
                <AlertTriangle className="h-3 w-3" />
                <span>
                  {issueCount} {issueCount === 1 ? 'issue' : 'issues'}
                </span>
              </span>
            )}
            {optionalCount > 0 && (
              <span className="inline-flex items-center rounded-md bg-[#FAF9F6] border border-[#E3E0D8] px-2 py-0.5 font-medium text-[#44403C]">
                {optionalCount} optional
              </span>
            )}
          </div>
        )}
      </div>

      {fixes.length === 0 ? (
        <div className="px-5 sm:px-6 py-6 text-sm text-[#44403C]">
          No issues or improvements were flagged in this analysis.
        </div>
      ) : (
        <ol className="divide-y divide-[#EDEAE2]">
          {fixes.map((fix) => (
            <li key={fix.id} className="px-5 sm:px-6 py-4 sm:py-5 space-y-2.5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2.5 min-w-0">
                  <span className="inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-md bg-[#FAF9F6] border border-[#E3E0D8] text-xs font-semibold font-mono tabular-nums text-[#181715]">
                    {fix.rank}
                  </span>
                  <span
                    className={`inline-flex items-center rounded-md px-2 py-0.5 text-xs font-medium border ${
                      fix.severity === 'issue'
                        ? 'bg-[#FFFBEB] border-[#FDE68A] text-[#92400E]'
                        : 'bg-[#FAF9F6] border-[#E3E0D8] text-[#44403C]'
                    }`}
                  >
                    {fix.severity === 'issue' ? 'Issue' : 'Optional'}
                  </span>
                  <span className="inline-flex items-center gap-1 text-xs text-[#57534E]">
                    <MapPin className="h-3 w-3 shrink-0" />
                    <span>{fix.location}</span>
                  </span>
                </div>
              </div>

              <h3 className="text-sm font-semibold text-[#181715] leading-snug">
                {fix.issue}
              </h3>

              <p className="text-xs sm:text-sm text-[#44403C] leading-relaxed">
                <span className="font-medium text-[#181715]">Why it matters: </span>
                {fix.whyItMatters}
              </p>

              <div className="rounded-lg bg-[#FAF9F6] border border-[#EDEAE2] px-3.5 py-2.5 text-xs sm:text-sm text-[#44403C] leading-relaxed">
                <span className="font-medium text-[#181715]">Suggested fix: </span>
                {fix.suggestion}
              </div>
            </li>
          ))}
        </ol>
      )}
    </section>
  )
}

function StrengthsSection({ strengths }: { strengths: string[] }) {
  return (
    <section
      aria-label="Resume strengths"
      className="bg-white rounded-xl border border-[#E3E0D8] p-5 shadow-card space-y-3"
    >
      <div className="flex items-center justify-between">
        <h2 className="text-sm font-semibold text-[#181715]">Resume strengths</h2>
        <span className="text-xs text-[#57534E]">Top {strengths.length}</span>
      </div>
      <ul className="space-y-2.5">
        {strengths.map((item, idx) => (
          <li
            key={idx}
            className="flex items-start gap-2.5 text-sm text-[#44403C] leading-relaxed"
          >
            <CheckCircle2 className="h-4 w-4 text-[#15803D] shrink-0 mt-0.5" />
            <span>{item}</span>
          </li>
        ))}
      </ul>
    </section>
  )
}

function SkillsSection({
  groups,
  totalCount,
}: {
  groups: ReturnType<typeof categorizeSkills>
  totalCount: number
}) {
  return (
    <section
      aria-label="Extracted skills"
      className="bg-white rounded-xl border border-[#E3E0D8] p-5 sm:p-6 shadow-card space-y-4"
    >
      <div className="flex items-baseline justify-between gap-2 pb-3 border-b border-[#EDEAE2]">
        <h2 className="text-sm font-semibold text-[#181715]">Extracted skills</h2>
        <span className="text-xs text-[#57534E] font-mono tabular-nums">
          {totalCount} detected
        </span>
      </div>

      <div className="space-y-4">
        {groups.map((group) => (
          <div
            key={group.category}
            className="grid grid-cols-1 sm:grid-cols-[170px_1fr] gap-2 sm:gap-4 items-baseline"
          >
            <h3 className="text-xs font-medium text-[#57534E]">{group.category}</h3>
            <div className="flex flex-wrap gap-1.5">
              {group.skills.map((skill) => (
                <span
                  key={skill}
                  className="rounded-md bg-[#FAF9F6] border border-[#E3E0D8] px-2.5 py-1 text-xs font-medium text-[#181715]"
                >
                  {skill}
                </span>
              ))}
            </div>
          </div>
        ))}
      </div>
    </section>
  )
}

function ParsedContentDisclosure({ sections }: { sections: ResumeAnalysis['sections'] }) {
  const [isOpen, setIsOpen] = useState(false)
  const shouldReduceMotion = useReducedMotion()

  const hasEducation = sections.education.length > 0
  const hasExperience = sections.experience.length > 0
  const hasProjects = sections.projects.length > 0
  const hasCertifications = sections.certifications.length > 0

  if (!hasEducation && !hasExperience && !hasProjects && !hasCertifications) {
    return null
  }

  const summaryParts: string[] = []
  if (hasEducation) summaryParts.push(`${sections.education.length} education`)
  if (hasExperience) summaryParts.push(`${sections.experience.length} experience`)
  if (hasProjects) summaryParts.push(`${sections.projects.length} projects`)
  if (hasCertifications) summaryParts.push(`${sections.certifications.length} certifications`)

  return (
    <section
      aria-label="Parsed resume content"
      className="bg-white rounded-xl border border-[#E3E0D8] shadow-card overflow-hidden"
    >
      <button
        type="button"
        onClick={() => setIsOpen((prev) => !prev)}
        aria-expanded={isOpen}
        aria-controls="parsed-content-panel"
        className="w-full px-5 sm:px-6 py-4 flex items-center justify-between gap-4 text-left hover:bg-[#FAF9F6] transition-colors"
      >
        <div className="space-y-0.5">
          <h2 className="text-sm font-semibold text-[#181715]">Check what we read</h2>
          <p className="text-xs text-[#57534E]">
            Structured fields extracted from your PDF ({summaryParts.join(' · ')})
          </p>
        </div>
        <ChevronDown
          className={`h-4 w-4 text-[#57534E] shrink-0 transition-transform duration-200 ${
            isOpen ? 'rotate-180' : ''
          }`}
        />
      </button>

      <AnimatePresence initial={false}>
        {isOpen && (
          <motion.div
            id="parsed-content-panel"
            initial={shouldReduceMotion ? false : { height: 0, opacity: 0 }}
            animate={{ height: 'auto', opacity: 1 }}
            exit={shouldReduceMotion ? undefined : { height: 0, opacity: 0 }}
            transition={{ duration: 0.2, ease: [0.16, 1, 0.3, 1] }}
            className="overflow-hidden border-t border-[#EDEAE2]"
          >
            <div className="divide-y divide-[#EDEAE2]">
              {hasExperience && (
                <div className="px-5 sm:px-6 py-5 space-y-3">
                  <div className="flex items-center gap-2">
                    <Briefcase className="h-4 w-4 text-[#57534E]" />
                    <h3 className="text-xs font-semibold text-[#181715]">Work experience</h3>
                  </div>
                  <div className="space-y-4">
                    {sections.experience.map((exp, idx) => (
                      <div key={idx} className="border-l-2 border-[#E3E0D8] pl-3.5 space-y-1">
                        <p className="text-sm font-semibold text-[#181715]">{exp.role}</p>
                        <p className="text-xs font-medium text-[#44403C]">
                          {exp.company}
                          {exp.duration ? ` · ${exp.duration}` : ''}
                        </p>
                        {exp.description && (
                          <p className="text-xs text-[#57534E] leading-relaxed">
                            {exp.description}
                          </p>
                        )}
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {hasProjects && (
                <div className="px-5 sm:px-6 py-5 space-y-3">
                  <div className="flex items-center gap-2">
                    <FolderGit2 className="h-4 w-4 text-[#57534E]" />
                    <h3 className="text-xs font-semibold text-[#181715]">Projects</h3>
                  </div>
                  <div className="space-y-4">
                    {sections.projects.map((proj, idx) => (
                      <div key={idx} className="border-l-2 border-[#E3E0D8] pl-3.5 space-y-1.5">
                        <p className="text-sm font-semibold text-[#181715]">{proj.name}</p>
                        {proj.description && (
                          <p className="text-xs text-[#57534E] leading-relaxed">
                            {proj.description}
                          </p>
                        )}
                        {proj.technologies.length > 0 && (
                          <div className="flex flex-wrap gap-1.5">
                            {proj.technologies.map((tech) => (
                              <span
                                key={tech}
                                className="rounded bg-[#FAF9F6] border border-[#E3E0D8] px-2 py-0.5 text-[11px] font-medium text-[#44403C]"
                              >
                                {tech}
                              </span>
                            ))}
                          </div>
                        )}
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {hasEducation && (
                <div className="px-5 sm:px-6 py-5 space-y-3">
                  <div className="flex items-center gap-2">
                    <GraduationCap className="h-4 w-4 text-[#57534E]" />
                    <h3 className="text-xs font-semibold text-[#181715]">Education</h3>
                  </div>
                  <div className="space-y-3">
                    {sections.education.map((edu, idx) => (
                      <div key={idx} className="border-l-2 border-[#E3E0D8] pl-3.5 space-y-0.5">
                        <p className="text-sm font-semibold text-[#181715]">
                          {edu.degree}
                          {edu.field_of_study ? ` in ${edu.field_of_study}` : ''}
                        </p>
                        <p className="text-xs text-[#57534E]">
                          {edu.institution}
                          {edu.year ? ` · ${edu.year}` : ''}
                        </p>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {hasCertifications && (
                <div className="px-5 sm:px-6 py-5 space-y-3">
                  <div className="flex items-center gap-2">
                    <Award className="h-4 w-4 text-[#57534E]" />
                    <h3 className="text-xs font-semibold text-[#181715]">Certifications</h3>
                  </div>
                  <ul className="space-y-2">
                    {sections.certifications.map((cert, idx) => (
                      <li key={idx} className="flex items-center gap-2 text-xs text-[#44403C]">
                        <CheckCircle2 className="h-3.5 w-3.5 text-[#15803D] shrink-0" />
                        <span>{cert}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              )}
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </section>
  )
}
