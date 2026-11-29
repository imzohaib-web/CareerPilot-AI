import type { QuestionEvaluation } from '../types'
import { normalizeSecondPerson } from './skillGapInsights'

export type InterviewMode = 'video' | 'voice' | 'text'

export function formatInterviewModeLabel(mode: InterviewMode): string {
  switch (mode) {
    case 'video':
      return 'Video & Voice'
    case 'voice':
      return 'Voice Only'
    case 'text':
      return 'Text'
  }
}

/**
 * Separates positive reinforcement statements (e.g. "Continue demonstrating...")
 * from actionable recommendations so strengths are not disguised as next actions.
 */
export function splitActionsAndStrengths(
  recommendedActions: string[],
  evaluations: QuestionEvaluation[]
): {
  actions: string[]
  strengths: string[]
  improvements: string[]
} {
  const actions: string[] = []
  const movedStrengths: string[] = []

  for (const raw of recommendedActions ?? []) {
    const cleaned = normalizeSecondPerson(raw.trim())
    if (!cleaned) continue
    if (/^(continue\s+(demonstrating|to\s+demonstrate|practicing|using|highlighting)|keep\s+(up|demonstrating|using))/i.test(cleaned)) {
      movedStrengths.push(cleaned)
    } else {
      actions.push(cleaned)
    }
  }

  const evalStrengths = evaluations
    .flatMap((e) => e.strengths ?? [])
    .map((s) => normalizeSecondPerson(s.trim()))
    .filter(Boolean)

  const evalImprovements = evaluations
    .flatMap((e) => e.improvements ?? [])
    .map((i) => normalizeSecondPerson(i.trim()))
    .filter(Boolean)

  return {
    actions: Array.from(new Set(actions)),
    strengths: Array.from(new Set([...movedStrengths, ...evalStrengths])).slice(0, 5),
    improvements: Array.from(new Set(evalImprovements)).slice(0, 5),
  }
}
