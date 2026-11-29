import type { ResumeAnalysisResponse, SkillGapResponse } from '../types'

export type SkillMatchStatus = 'matched' | 'partial' | 'missing' | 'not_shown'
export type SkillImportance = 'High' | 'Medium' | 'Standard'
export type SkillKind = 'Technical' | 'Soft skill'

export interface ReconciledSkillItem {
  id: string
  rank: number
  skill: string
  kind: SkillKind
  area: string
  importance: SkillImportance
  status: SkillMatchStatus
  evidence: string
  action: string
}

export interface MatchBreakdownSummary {
  total: number
  matched: number
  partial: number
  missing: number
  notShown: number
  tierLabel: string
  tierDescription: string
  tier: 'strong' | 'moderate' | 'early'
}

/**
 * Formats an ISO timestamp or Date as "29 Nov 2026".
 */
export function formatSkillGapDate(dateInput: string | Date): string {
  const date = typeof dateInput === 'string' ? new Date(dateInput) : dateInput
  if (Number.isNaN(date.getTime())) return 'Date unavailable'
  return new Intl.DateTimeFormat('en-GB', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  }).format(date)
}

/**
 * Normalizes role casing such as "Ai Engineer" -> "AI Engineer".
 */
export function formatRoleTitle(role: string): string {
  const trimmed = role.trim()
  if (!trimmed) return 'Target role'
  return trimmed
    .replace(/\bAi\b/g, 'AI')
    .replace(/\bMl\b/g, 'ML')
    .replace(/\bUi\b/g, 'UI')
    .replace(/\bUx\b/g, 'UX')
    .replace(/\bQa\b/g, 'QA')
    .replace(/\bSdet\b/g, 'SDET')
    .replace(/\bApi\b/g, 'API')
}

/**
 * Replaces third-person "the candidate" phrasing with direct "you" wording.
 */
export function normalizeSecondPerson(text: string): string {
  return text
    .replace(/\bThe candidate's\b/g, 'Your')
    .replace(/\bthe candidate's\b/g, 'your')
    .replace(/\bThe candidate has\b/g, 'You have')
    .replace(/\bthe candidate has\b/g, 'you have')
    .replace(/\bThe candidate is\b/g, 'You are')
    .replace(/\bthe candidate is\b/g, 'you are')
    .replace(/\bThe candidate lacks\b/g, 'You lack')
    .replace(/\bthe candidate lacks\b/g, 'you lack')
    .replace(/\bThe candidate shows\b/g, 'You show')
    .replace(/\bthe candidate shows\b/g, 'you show')
    .replace(/\bThe candidate demonstrates\b/g, 'You demonstrate')
    .replace(/\bthe candidate demonstrates\b/g, 'you demonstrate')
    .replace(/\bThe candidate\b/g, 'You')
    .replace(/\bthe candidate\b/g, 'you')
}

/**
 * Normalizes a skill string for matching comparisons.
 */
function normalizeSkillKey(skill: string): string {
  return skill
    .toLowerCase()
    .replace(/[()]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
}

function escapeRegex(str: string): string {
  return str.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
}

function findResumeEvidence(
  skill: string,
  extractedSkills: string[],
  resumeText: string
): { found: 'exact' | 'partial' | 'none'; evidence: string } {
  const key = normalizeSkillKey(skill)
  if (!key) return { found: 'none', evidence: 'No direct mention found in your resume.' }

  // 1. Exact or near-exact match in extracted resume skills
  for (const s of extractedSkills) {
    const sKey = normalizeSkillKey(s)
    if (sKey === key || (key.length >= 3 && (sKey.includes(key) || key.includes(sKey)))) {
      return {
        found: 'exact',
        evidence: `Listed in your extracted resume skills (${s}).`,
      }
    }
  }

  // 2. Match in resumeData text
  if (resumeText.trim()) {
    const pattern = new RegExp(`\\b${escapeRegex(key)}\\b`, 'i')
    if (pattern.test(resumeText)) {
      return {
        found: 'exact',
        evidence: 'Mentioned in your resume skills or summary text.',
      }
    }
    // Check significant sub-tokens (e.g. "FastAPI / Async Python" -> "FastAPI")
    const subTerms = key
      .split(/[/,&]+/)
      .map((t) => t.trim())
      .filter((t) => t.length >= 3)
    const matchedSub = subTerms.find((term) =>
      new RegExp(`\\b${escapeRegex(term)}\\b`, 'i').test(resumeText)
    )
    if (matchedSub) {
      return {
        found: 'partial',
        evidence: `Partial match found for "${matchedSub}" in your resume text.`,
      }
    }
  }

  return { found: 'none', evidence: 'No direct mention found in your resume.' }
}

function isSoftSkillArea(area: string): boolean {
  return /\b(soft|communication|leadership|team|collaboration|ownership|mindset|problem[- ]solving|interpersonal)\b/i.test(
    area
  )
}

function inferImportance(
  skill: string,
  kind: SkillKind,
  status: SkillMatchStatus,
  jobDescription: string
): SkillImportance {
  const jdLower = jobDescription.toLowerCase()
  const skillKey = normalizeSkillKey(skill)
  const mentionedInJd = skillKey.length >= 2 && jdLower.includes(skillKey)

  if (kind === 'Technical' && (status === 'missing' || status === 'partial') && mentionedInJd) {
    return 'High'
  }
  if (kind === 'Technical' && status === 'missing') {
    return 'High'
  }
  if (status === 'partial' || mentionedInJd) {
    return 'Medium'
  }
  return kind === 'Soft skill' ? 'Standard' : 'Medium'
}

function buildActionForSkill(
  skill: string,
  kind: SkillKind,
  status: SkillMatchStatus
): string {
  if (status === 'matched') {
    return 'Keep this visible in your resume skills and project bullets.'
  }
  if (status === 'not_shown') {
    return `Not shown in your resume. If you have experience demonstrating ${skill}, add a concrete example to a project or role bullet.`
  }
  if (status === 'partial') {
    return `Strengthen your resume evidence for ${skill} by highlighting hands-on usage or outcomes.`
  }
  if (kind === 'Soft skill') {
    return `If you have practiced ${skill}, illustrate it with a specific team or delivery example.`
  }
  return `Build hands-on familiarity with ${skill} through a focused project or module, then add it to your resume.`
}

/**
 * Reconciles `required_proficiencies`, `missing_technical_skills`, and
 * `missing_soft_skills` with the user's actual resume skills and text so no
 * requirement silently disappears and soft skills are never over-claimed.
 */
export function reconcileSkillGaps(
  result: SkillGapResponse,
  resumeDoc: ResumeAnalysisResponse | null,
  resumeDataText: string
): ReconciledSkillItem[] {
  const { analysis, target_job_description } = result
  const extractedSkills = resumeDoc?.analysis.skills_detected ?? []
  const combinedResumeText = [
    resumeDataText,
    resumeDoc?.analysis.summary ?? '',
    extractedSkills.join(', '),
  ]
    .filter(Boolean)
    .join('\n')

  const map = new Map<
    string,
    {
      skill: string
      kind: SkillKind
      area: string
      isMissingTech: boolean
      isMissingSoft: boolean
    }
  >()

  // 1. Add all required_proficiencies entries first (preserving domain area)
  for (const domain of analysis.required_proficiencies ?? []) {
    const areaName = domain.area?.trim() || 'Core competency'
    const kind: SkillKind = isSoftSkillArea(areaName) ? 'Soft skill' : 'Technical'
    for (const rawSkill of domain.skills ?? []) {
      const skill = rawSkill.trim()
      if (!skill) continue
      const key = normalizeSkillKey(skill)
      if (!map.has(key)) {
        map.set(key, {
          skill,
          kind,
          area: areaName,
          isMissingTech: false,
          isMissingSoft: false,
        })
      }
    }
  }

  // 2. Reconcile missing_technical_skills
  for (const rawSkill of analysis.missing_technical_skills ?? []) {
    const skill = rawSkill.trim()
    if (!skill) continue
    const key = normalizeSkillKey(skill)
    const existing = map.get(key)
    if (existing) {
      existing.isMissingTech = true
      existing.kind = 'Technical'
    } else {
      map.set(key, {
        skill,
        kind: 'Technical',
        area: 'Technical requirement',
        isMissingTech: true,
        isMissingSoft: false,
      })
    }
  }

  // 3. Reconcile missing_soft_skills
  for (const rawSkill of analysis.missing_soft_skills ?? []) {
    const skill = rawSkill.trim()
    if (!skill) continue
    const key = normalizeSkillKey(skill)
    const existing = map.get(key)
    if (existing) {
      existing.isMissingSoft = true
      existing.kind = 'Soft skill'
    } else {
      map.set(key, {
        skill,
        kind: 'Soft skill',
        area: 'Communication & collaboration',
        isMissingTech: false,
        isMissingSoft: true,
      })
    }
  }

  const items: Array<Omit<ReconciledSkillItem, 'rank'>> = []

  for (const [key, entry] of map.entries()) {
    const ev = findResumeEvidence(entry.skill, extractedSkills, combinedResumeText)
    let status: SkillMatchStatus
    let evidence = ev.evidence

    if (entry.kind === 'Soft skill') {
      if (ev.found === 'exact') {
        status = 'matched'
      } else if (ev.found === 'partial') {
        status = 'partial'
      } else {
        status = 'not_shown'
        evidence = 'Not shown in resume.'
      }
    } else if (entry.isMissingTech) {
      if (ev.found === 'exact' || ev.found === 'partial') {
        status = 'partial'
        evidence =
          ev.found === 'exact'
            ? `${ev.evidence} Flagged as needing stronger role-level depth.`
            : ev.evidence
      } else {
        status = 'missing'
      }
    } else {
      if (ev.found === 'exact') {
        status = 'matched'
      } else if (ev.found === 'partial') {
        status = 'partial'
      } else {
        status = 'missing'
      }
    }

    const importance = inferImportance(
      entry.skill,
      entry.kind,
      status,
      target_job_description
    )

    items.push({
      id: `skill-${key.replace(/[^a-z0-9]+/g, '-')}`,
      skill: entry.skill,
      kind: entry.kind,
      area: entry.area,
      importance,
      status,
      evidence,
      action: buildActionForSkill(entry.skill, entry.kind, status),
    })
  }

  // Sort: missing High -> missing Medium -> partial -> not_shown -> matched
  const statusWeight: Record<SkillMatchStatus, number> = {
    missing: 0,
    partial: 1,
    not_shown: 2,
    matched: 3,
  }
  const importanceWeight: Record<SkillImportance, number> = {
    High: 0,
    Medium: 1,
    Standard: 2,
  }

  items.sort((a, b) => {
    const sw = statusWeight[a.status] - statusWeight[b.status]
    if (sw !== 0) return sw
    return importanceWeight[a.importance] - importanceWeight[b.importance]
  })

  return items.map((item, idx) => ({
    ...item,
    rank: idx + 1,
  }))
}

/**
 * Computes transparent match breakdown counts and tier wording from reconciled items.
 */
export function buildMatchBreakdown(
  score: number,
  items: ReconciledSkillItem[]
): MatchBreakdownSummary {
  const matched = items.filter((i) => i.status === 'matched').length
  const partial = items.filter((i) => i.status === 'partial').length
  const missing = items.filter((i) => i.status === 'missing').length
  const notShown = items.filter((i) => i.status === 'not_shown').length

  if (score >= 75) {
    return {
      total: items.length,
      matched,
      partial,
      missing,
      notShown,
      tierLabel: 'Strong match',
      tierDescription:
        'Your resume covers most core requirements for this role. Focus on the remaining gaps below.',
      tier: 'strong',
    }
  }
  if (score >= 50) {
    return {
      total: items.length,
      matched,
      partial,
      missing,
      notShown,
      tierLabel: 'Moderate match',
      tierDescription:
        'You have a solid base, with specific technical or experience gaps to close before applying.',
      tier: 'moderate',
    }
  }
  return {
    total: items.length,
    matched,
    partial,
    missing,
    notShown,
    tierLabel: 'Early foundation',
    tierDescription:
      'Several core role requirements are missing or not yet evidenced in your resume.',
    tier: 'early',
  }
}
