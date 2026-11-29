import type {
  CitationRef,
  RoadmapPhase,
  RoadmapResponse,
  RoadmapTask,
  SkillGapResponse,
} from '../types'

/**
 * Formats an experience_level key into a clean sentence-case label.
 */
export function formatExperienceLevel(level?: string | null): string | null {
  if (!level) return null
  const normalized = level.trim().toLowerCase()
  switch (normalized) {
    case 'student':
      return 'Student'
    case 'fresh-graduate':
      return 'Fresh graduate'
    case 'early-career':
      return 'Early career'
    case 'mid-level':
      return 'Mid-level'
    case 'senior':
      return 'Senior'
    default:
      return level.charAt(0).toUpperCase() + level.slice(1).replace(/-/g, ' ')
  }
}

/**
 * Deduplicates CitationRef entries by normalized document_title + section_title.
 */
export function deduplicateSources(sources?: CitationRef[]): CitationRef[] {
  if (!sources || sources.length === 0) return []
  const seen = new Set<string>()
  const unique: CitationRef[] = []

  for (const src of sources) {
    const key = `${src.document_title.trim().toLowerCase()}::${(src.section_title ?? '')
      .trim()
      .toLowerCase()}`
    if (!seen.has(key)) {
      seen.add(key)
      unique.push(src)
    }
  }
  return unique
}

/**
 * Extracts a real URL if present in a resource string; never fabricates URLs.
 */
export function parseResourceUrl(text: string): { label: string; url: string | null } {
  const trimmed = text.trim()
  const match = trimmed.match(/https?:\/\/[^\s)]+/i)
  if (match) {
    return { label: trimmed, url: match[0] }
  }
  return { label: trimmed, url: null }
}

/**
 * Finds the current phase (first phase with an uncompleted task, or phase 1)
 * and the current actionable task (first uncompleted task).
 */
export function findCurrentPhaseAndTask(result: RoadmapResponse): {
  currentPhaseNumber: number
  currentTask: RoadmapTask | null
  currentPhase: RoadmapPhase | null
  phaseWeekRange: string
} {
  const completed = new Set(result.completed_tasks)
  let runningWeek = 1

  for (const phase of result.roadmap.phases) {
    const startWeek = runningWeek
    const endWeek = startWeek + Math.max(1, phase.duration_weeks) - 1
    runningWeek = endWeek + 1

    const nextTask = phase.tasks.find((t) => !completed.has(t.id))
    if (nextTask) {
      return {
        currentPhaseNumber: phase.phase_number,
        currentTask: nextTask,
        currentPhase: phase,
        phaseWeekRange:
          startWeek === endWeek ? `Week ${startWeek}` : `Weeks ${startWeek}–${endWeek}`,
      }
    }
  }

  const firstPhase = result.roadmap.phases[0] ?? null
  return {
    currentPhaseNumber: firstPhase?.phase_number ?? 1,
    currentTask: null,
    currentPhase: firstPhase,
    phaseWeekRange: firstPhase ? `Weeks 1–${Math.max(1, firstPhase.duration_weeks)}` : 'Complete',
  }
}

/**
 * Computes week range label for each phase in order.
 */
export function getPhaseWeekRange(phases: RoadmapPhase[], targetPhaseNumber: number): string {
  let runningWeek = 1
  for (const phase of phases) {
    const startWeek = runningWeek
    const endWeek = startWeek + Math.max(1, phase.duration_weeks) - 1
    runningWeek = endWeek + 1
    if (phase.phase_number === targetPhaseNumber) {
      return startWeek === endWeek ? `Week ${startWeek}` : `Weeks ${startWeek}–${endWeek}`
    }
  }
  return ''
}

/**
 * Derives actual focus areas from the Skill Gap analysis or explicit user input,
 * falling back to unique task skills only if present on the roadmap. Never fabricates.
 */
export function deriveFocusAreas(
  skillGapsInput: string,
  latestGap: SkillGapResponse | null,
  result: RoadmapResponse | null
): string[] {
  const fromInput = skillGapsInput
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean)
  if (fromInput.length > 0) {
    return Array.from(new Set(fromInput))
  }

  if (latestGap) {
    const fromGap = [
      ...(latestGap.analysis.missing_technical_skills ?? []),
      ...(latestGap.analysis.missing_soft_skills ?? []),
    ]
      .map((s) => s.trim())
      .filter(Boolean)
    if (fromGap.length > 0) {
      return Array.from(new Set(fromGap))
    }
  }

  if (result) {
    const fromTasks = result.roadmap.phases
      .flatMap((p) => p.tasks.map((t) => t.skill.trim()))
      .filter(Boolean)
    return Array.from(new Set(fromTasks))
  }

  return []
}

/**
 * Computes exact percentage offset along a range slider for tick labels.
 */
export function getSliderPercent(value: number, min: number, max: number): number {
  if (max <= min) return 0
  return Math.min(100, Math.max(0, ((value - min) / (max - min)) * 100))
}
