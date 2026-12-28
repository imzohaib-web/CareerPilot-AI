import type { ResumeAnalysis, ResumeAnalysisResponse } from '../types'

export type FixSeverity = 'issue' | 'optional'

export interface RankedFix {
  id: string
  rank: number
  severity: FixSeverity
  issue: string
  whyItMatters: string
  location: string
  suggestion: string
}

export interface ScoreRating {
  label: string
  description: string
  tier: 'strong' | 'moderate' | 'needs_revision'
}

export interface ScoreSignal {
  label: string
  value: string
  detail: string
  status: 'positive' | 'attention' | 'neutral'
}

export interface SkillCategoryGroup {
  category: string
  skills: string[]
}

export interface NextStepRecommendation {
  title: string
  description: string
  ctaLabel: string
  ctaTo: string
}

/**
 * Formats an ISO timestamp or Date as "29 Nov 2026".
 */
export function formatResumeDate(dateInput: string | Date): string {
  const date = typeof dateInput === 'string' ? new Date(dateInput) : dateInput
  if (Number.isNaN(date.getTime())) return 'Date unavailable'
  return new Intl.DateTimeFormat('en-GB', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  }).format(date)
}

/**
 * Maps the 0-100 AI score to qualified, non-exaggerated wording.
 */
export function getScoreRating(score: number): ScoreRating {
  if (score >= 75) {
    return {
      label: 'Strong foundation',
      description:
        'Core sections parse cleanly. Review the ranked fixes below before submitting applications.',
      tier: 'strong',
    }
  }
  if (score >= 50) {
    return {
      label: 'Moderate foundation',
      description:
        'Key sections are readable, though open gaps below may reduce match quality in ATS screening.',
      tier: 'moderate',
    }
  }
  return {
    label: 'Needs revision',
    description:
      'Important structural or content gaps were detected. Address the highest-ranked fixes first.',
    tier: 'needs_revision',
  }
}

// ── Deduplication & Ranking Helpers ───────────────────────────────────────

const STOP_WORDS = new Set([
  'a', 'an', 'the', 'and', 'or', 'but', 'in', 'on', 'at', 'to', 'for', 'of',
  'with', 'by', 'from', 'is', 'are', 'was', 'were', 'be', 'been', 'being',
  'your', 'you', 'this', 'that', 'these', 'those', 'it', 'its', 'as', 'into',
  'could', 'should', 'would', 'may', 'might', 'can', 'add', 'include',
  'missing', 'lack', 'lacks', 'lacking', 'no', 'not', 'consider', 'ensure',
  'make', 'more', 'very', 'some', 'any', 'resume', 'cv', 'section',
])

function tokenize(text: string): Set<string> {
  const words = text
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, ' ')
    .split(/\s+/)
    .filter((w) => w.length > 2 && !STOP_WORDS.has(w))
  return new Set(words)
}

function jaccardSimilarity(a: Set<string>, b: Set<string>): number {
  if (a.size === 0 || b.size === 0) return 0
  let intersection = 0
  for (const token of a) {
    if (b.has(token)) intersection += 1
  }
  const union = a.size + b.size - intersection
  return union === 0 ? 0 : intersection / union
}

type TopicKey =
  | 'contact:phone'
  | 'contact:email'
  | 'contact:links'
  | 'education:cgpa'
  | 'metrics:quantify'
  | 'formatting:density'
  | 'section:summary'
  | 'section:projects'
  | 'section:experience'
  | 'section:education'
  | 'section:certifications'

function detectTopic(text: string): TopicKey | null {
  const lower = text.toLowerCase()
  if (/\b(phone|telephone|mobile|cell|contact number)\b/.test(lower)) {
    return 'contact:phone'
  }
  if (/\b(email|e-mail|mail address)\b/.test(lower)) {
    return 'contact:email'
  }
  if (/\b(linkedin|github|portfolio|website|url|links?)\b/.test(lower)) {
    return 'contact:links'
  }
  if (/\b(cgpa|gpa|grade point)\b/.test(lower)) {
    return 'education:cgpa'
  }
  if (
    /\b(quantif|measurable|metrics?|numbers?|percentages?|kpi|impact|outcomes?|results?)\b/.test(
      lower
    )
  ) {
    return 'metrics:quantify'
  }
  if (
    /\b(dense|wall of text|paragraph|bullet|concise|too long|lengthy|wordy|readability|skimmab)\b/.test(
      lower
    )
  ) {
    return 'formatting:density'
  }
  if (/\b(professional summary|career summary|objective|profile summary)\b/.test(lower)) {
    return 'section:summary'
  }
  if (/\bprojects?\b/.test(lower) && /\b(missing|no |add|lack)\b/.test(lower)) {
    return 'section:projects'
  }
  if (/\b(experience|internship|work history)\b/.test(lower) && /\b(missing|no |lack)\b/.test(lower)) {
    return 'section:experience'
  }
  if (/\beducation\b/.test(lower) && /\b(missing|no |lack)\b/.test(lower)) {
    return 'section:education'
  }
  if (/\bcertifications?\b/.test(lower)) {
    return 'section:certifications'
  }
  return null
}

function detectCompanyMatch(text: string, analysis: ResumeAnalysis): string | null {
  const lower = text.toLowerCase()
  for (const exp of analysis.sections.experience) {
    const company = exp.company.trim()
    if (company.length >= 3 && lower.includes(company.toLowerCase())) {
      return company
    }
  }
  for (const proj of analysis.sections.projects) {
    const name = proj.name.trim()
    if (name.length >= 3 && lower.includes(name.toLowerCase())) {
      return name
    }
  }
  return null
}

function inferLocation(
  text: string,
  topic: TopicKey | null,
  analysis: ResumeAnalysis
): string {
  const lower = text.toLowerCase()

  for (const exp of analysis.sections.experience) {
    const company = exp.company.trim()
    if (company.length >= 3 && lower.includes(company.toLowerCase())) {
      return `Work experience — ${company}`
    }
  }
  for (const proj of analysis.sections.projects) {
    const name = proj.name.trim()
    if (name.length >= 3 && lower.includes(name.toLowerCase())) {
      return `Projects — ${name}`
    }
  }

  if (
    topic === 'contact:phone' ||
    topic === 'contact:email' ||
    topic === 'contact:links' ||
    /\b(contact|header|phone|email|linkedin|github)\b/.test(lower)
  ) {
    return 'Header & contact'
  }
  if (
    topic === 'education:cgpa' ||
    topic === 'section:education' ||
    /\b(education|degree|university|college|cgpa|gpa|graduation)\b/.test(lower)
  ) {
    return 'Education'
  }
  if (
    topic === 'section:experience' ||
    /\b(experience|internship|role|company|employer|job)\b/.test(lower)
  ) {
    return 'Work experience'
  }
  if (topic === 'section:projects' || /\bprojects?\b/.test(lower)) {
    return 'Projects'
  }
  if (topic === 'section:certifications' || /\bcertifications?\b/.test(lower)) {
    return 'Certifications'
  }
  if (topic === 'section:summary' || /\b(summary|objective)\b/.test(lower)) {
    return 'Top summary'
  }
  if (/\bskills?\b/.test(lower)) {
    return 'Skills'
  }
  return 'Overall resume'
}

function classifySeverity(
  text: string,
  topic: TopicKey | null,
  source: 'missing_info' | 'weakness' | 'improvement'
): FixSeverity {
  // CGPA and dense descriptions are explicitly optional/polish items, not critical issues.
  if (topic === 'education:cgpa' || topic === 'formatting:density' || topic === 'section:certifications') {
    return 'optional'
  }
  if (topic === 'section:summary') {
    return 'optional'
  }
  if (
    topic === 'contact:phone' ||
    topic === 'contact:email' ||
    topic === 'section:experience' ||
    topic === 'section:education' ||
    topic === 'section:projects'
  ) {
    return 'issue'
  }
  if (source === 'missing_info') {
    return 'issue'
  }
  const lower = text.toLowerCase()
  if (/\b(missing|broken|unreadable|no dates|inconsistent|typo|error|unclear)\b/.test(lower)) {
    return 'issue'
  }
  return source === 'weakness' ? 'issue' : 'optional'
}

function buildWhyAndSuggestion(
  rawText: string,
  topic: TopicKey | null,
  severity: FixSeverity,
  mergedImprovement?: string
): { whyItMatters: string; suggestion: string } {
  if (topic === 'contact:phone') {
    return {
      whyItMatters:
        'Recruiters and ATS profiles rely on reachable contact details. Automated PDF extractors can also miss numbers placed inside headers, footers, or icons.',
      suggestion:
        'Check whether your phone number is missing from the document or placed in a non-text element. Keep it as plain, selectable text near the top of the page.',
    }
  }
  if (topic === 'contact:email') {
    return {
      whyItMatters:
        'Without a readable email address in plain text, recruiters and ATS systems cannot associate or follow up on your application.',
      suggestion:
        'Verify your email address is included as plain selectable text in the header rather than inside an image or PDF annotation.',
    }
  }
  if (topic === 'contact:links') {
    return {
      whyItMatters:
        'Direct links to GitHub, LinkedIn, or a portfolio let technical reviewers verify your code and background quickly.',
      suggestion:
        'Include full, clickable URLs in plain text (avoid hiding URLs only behind icon-only links that text parsers strip).',
    }
  }
  if (topic === 'education:cgpa') {
    return {
      whyItMatters:
        'Some campus and graduate programs filter by academic standing, while many industry roles do not require a CGPA.',
      suggestion:
        'Optional: include your CGPA only if it strengthens your profile or is explicitly requested by the employer.',
    }
  }
  if (topic === 'metrics:quantify') {
    return {
      whyItMatters:
        'Concrete outcomes help reviewers understand the scale and reliability of your work faster than general responsibilities.',
      suggestion:
        'Where you have verified results (such as latency reduced, users served, or test coverage), add specific numbers—only include metrics you can support.',
    }
  }
  if (topic === 'formatting:density') {
    return {
      whyItMatters:
        'Long prose blocks are harder for recruiters to scan in a first pass and can obscure key technical terms.',
      suggestion:
        'Split dense paragraphs into 2–4 short bullet points, each starting with a clear action verb and the technology used.',
    }
  }
  if (topic === 'section:summary') {
    return {
      whyItMatters:
        'A brief 2-line summary can orient reviewers to your target role, though it is optional if your experience and projects are already clear.',
      suggestion:
        'Optionally add a 2-sentence summary stating your target role, primary stack, and current graduation or experience level.',
    }
  }

  const whyItMatters =
    severity === 'issue'
      ? 'Addressing this gap improves how reliably ATS parsers and hiring reviewers interpret your qualifications.'
      : 'Refining this area makes your resume easier to scan and strengthens alignment with early-career roles.'

  const suggestion =
    mergedImprovement && mergedImprovement !== rawText
      ? mergedImprovement
      : rawText

  return { whyItMatters, suggestion }
}

function toSentenceCase(text: string): string {
  const trimmed = text.trim()
  if (!trimmed) return ''
  return trimmed.charAt(0).toUpperCase() + trimmed.slice(1)
}

interface RawCandidate {
  text: string
  source: 'missing_info' | 'weakness' | 'improvement'
  topic: TopicKey | null
  entity: string | null
  tokens: Set<string>
}

/**
 * Combines `missing_info`, `weaknesses`, and `improvements` into a single
 * deduplicated, prioritized list of fixes.
 */
export function buildRankedFixes(analysis: ResumeAnalysis): RankedFix[] {
  const rawItems: RawCandidate[] = [
    ...analysis.missing_info.map((text) => ({
      text: text.trim(),
      source: 'missing_info' as const,
      topic: detectTopic(text),
      entity: detectCompanyMatch(text, analysis),
      tokens: tokenize(text),
    })),
    ...analysis.weaknesses.map((text) => ({
      text: text.trim(),
      source: 'weakness' as const,
      topic: detectTopic(text),
      entity: detectCompanyMatch(text, analysis),
      tokens: tokenize(text),
    })),
    ...analysis.improvements.map((text) => ({
      text: text.trim(),
      source: 'improvement' as const,
      topic: detectTopic(text),
      entity: detectCompanyMatch(text, analysis),
      tokens: tokenize(text),
    })),
  ].filter((item) => item.text.length > 0)

  const groups: Array<{
    primary: RawCandidate
    mergedImprovement?: string
  }> = []

  for (const candidate of rawItems) {
    const existing = groups.find((g) => {
      // Same specific topic (e.g., both about phone number or CGPA or metrics)
      if (candidate.topic && g.primary.topic === candidate.topic) {
        // If both mention different companies/projects, keep separate; otherwise merge
        if (
          candidate.entity &&
          g.primary.entity &&
          candidate.entity.toLowerCase() !== g.primary.entity.toLowerCase()
        ) {
          return false
        }
        return true
      }
      // Same company/project entity + overlapping keywords (e.g., repeated Erudite feedback)
      if (
        candidate.entity &&
        g.primary.entity &&
        candidate.entity.toLowerCase() === g.primary.entity.toLowerCase() &&
        jaccardSimilarity(candidate.tokens, g.primary.tokens) >= 0.25
      ) {
        return true
      }
      // General high token overlap
      return jaccardSimilarity(candidate.tokens, g.primary.tokens) >= 0.48
    })

    if (existing) {
      if (candidate.source === 'improvement' && !existing.mergedImprovement) {
        existing.mergedImprovement = candidate.text
      }
    } else {
      groups.push({ primary: candidate })
    }
  }

  const mapped = groups.map((group) => {
    const { primary, mergedImprovement } = group
    const severity = classifySeverity(primary.text, primary.topic, primary.source)
    const location = inferLocation(primary.text, primary.topic, analysis)
    const { whyItMatters, suggestion } = buildWhyAndSuggestion(
      primary.text,
      primary.topic,
      severity,
      mergedImprovement
    )

    // Normalize issue title for phone number so it never falsely claims it's definitely missing
    let issue = toSentenceCase(primary.text)
    if (primary.topic === 'contact:phone') {
      issue = 'Phone number was not detected in the extracted text'
    }

    return {
      severity,
      issue,
      whyItMatters,
      location,
      suggestion: toSentenceCase(suggestion),
    }
  })

  // Sort genuine issues first, then optional improvements
  mapped.sort((a, b) => {
    if (a.severity === b.severity) return 0
    return a.severity === 'issue' ? -1 : 1
  })

  return mapped.map((item, idx) => ({
    id: `fix-${idx + 1}`,
    rank: idx + 1,
    ...item,
  }))
}

/**
 * Returns up to `limit` (default 3) unique, most meaningful strengths.
 */
export function selectTopStrengths(strengths: string[], limit = 3): string[] {
  const unique: string[] = []
  const seenTokens: Set<string>[] = []

  for (const raw of strengths) {
    const cleaned = raw.trim()
    if (!cleaned) continue
    const tokens = tokenize(cleaned)
    const isDuplicate = seenTokens.some((prev) => jaccardSimilarity(prev, tokens) >= 0.55)
    if (!isDuplicate) {
      unique.push(toSentenceCase(cleaned))
      seenTokens.push(tokens)
    }
    if (unique.length >= limit) break
  }

  return unique
}

// ── Skill Categorization ──────────────────────────────────────────────────

const SKILL_CATEGORY_RULES: Array<{ category: string; patterns: RegExp[] }> = [
  {
    category: 'Programming languages',
    patterns: [
      /^(python|javascript|typescript|java|c\+\+|c#|c|go|golang|rust|ruby|php|swift|kotlin|scala|r|sql|dart|bash|shell|html|css)$/i,
    ],
  },
  {
    category: 'AI & ML',
    patterns: [
      /\b(machine learning|deep learning|nlp|natural language|llm|rag|langchain|langgraph|pytorch|tensorflow|keras|scikit|sklearn|hugging ?face|transformers|openai|qwen|gemini|claude|computer vision|opencv|pandas|numpy|mlops|embeddings?|vector|prompt)\b/i,
    ],
  },
  {
    category: 'Backend & APIs',
    patterns: [
      /\b(fastapi|django|flask|node\.?js|express|nest\.?js|spring|asp\.?net|rails|laravel|graphql|rest|restful|grpc|microservices?|websocket|celery|pydantic|jwt|oauth|clerk)\b/i,
    ],
  },
  {
    category: 'Frontend & UI',
    patterns: [
      /\b(react|next\.?js|vue|nuxt|angular|svelte|tailwind|bootstrap|material ui|mui|shadcn|framer|redux|zustand|vite|webpack|sass|scss|css3|html5|accessibility|a11y)\b/i,
    ],
  },
  {
    category: 'Data & databases',
    patterns: [
      /\b(postgres|postgresql|mysql|sqlite|mongodb|mongo|redis|elasticsearch|dynamodb|firebase|supabase|prisma|sqlalchemy|mongoose|bigquery|snowflake|kafka|spark|etl)\b/i,
    ],
  },
  {
    category: 'Cloud & DevOps',
    patterns: [
      /\b(aws|azure|gcp|google cloud|alibaba cloud|docker|kubernetes|k8s|terraform|ci\/cd|github actions|jenkins|nginx|linux|vercel|render|netlify|cloudflare|serverless)\b/i,
    ],
  },
  {
    category: 'Tools & workflow',
    patterns: [
      /\b(git|github|gitlab|jira|figma|postman|swagger|openapi|pytest|jest|vitest|playwright|cypress|selenium|vs ?code|agile|scrum|notion|sentry)\b/i,
    ],
  },
]

/**
 * Groups flat detected skills into readable technical categories.
 */
export function categorizeSkills(skills: string[]): SkillCategoryGroup[] {
  const buckets = new Map<string, string[]>()
  const seen = new Set<string>()

  for (const raw of skills) {
    const skill = raw.trim()
    if (!skill) continue
    const key = skill.toLowerCase()
    if (seen.has(key)) continue
    seen.add(key)

    let matchedCategory = 'Other skills'
    for (const rule of SKILL_CATEGORY_RULES) {
      if (rule.patterns.some((re) => re.test(skill))) {
        matchedCategory = rule.category
        break
      }
    }

    const list = buckets.get(matchedCategory) ?? []
    list.push(skill)
    buckets.set(matchedCategory, list)
  }

  const orderedCategories = [
    ...SKILL_CATEGORY_RULES.map((r) => r.category),
    'Other skills',
  ]

  return orderedCategories
    .filter((cat) => (buckets.get(cat)?.length ?? 0) > 0)
    .map((category) => ({
      category,
      skills: buckets.get(category)!,
    }))
}

/**
 * Builds an honest, data-backed score breakdown using only fields actually
 * returned by the backend analysis (no fabricated weights or sub-scores).
 */
export function buildScoreBreakdown(
  result: ResumeAnalysisResponse,
  rankedFixes: RankedFix[]
): ScoreSignal[] {
  const { analysis, extracted_text_length } = result
  const { sections } = analysis

  const detectedSectionNames: string[] = []
  if (sections.education.length > 0) detectedSectionNames.push('Education')
  if (sections.experience.length > 0) detectedSectionNames.push('Experience')
  if (sections.projects.length > 0) detectedSectionNames.push('Projects')
  if (sections.certifications.length > 0) detectedSectionNames.push('Certifications')

  const issueCount = rankedFixes.filter((f) => f.severity === 'issue').length
  const optionalCount = rankedFixes.filter((f) => f.severity === 'optional').length

  return [
    {
      label: 'Parsed sections',
      value: `${detectedSectionNames.length} of 4`,
      detail:
        detectedSectionNames.length > 0
          ? detectedSectionNames.join(', ')
          : 'No standard sections structured',
      status: detectedSectionNames.length >= 3 ? 'positive' : 'attention',
    },
    {
      label: 'Extracted skills',
      value: `${analysis.skills_detected.length}`,
      detail:
        analysis.skills_detected.length > 0
          ? 'Technical and domain skills identified in text'
          : 'No explicit skills list detected',
      status: analysis.skills_detected.length >= 5 ? 'positive' : 'attention',
    },
    {
      label: 'Open items',
      value: `${rankedFixes.length}`,
      detail:
        rankedFixes.length === 0
          ? 'No gaps or fixes flagged'
          : `${issueCount} ${issueCount === 1 ? 'issue' : 'issues'}, ${optionalCount} optional`,
      status: issueCount > 0 ? 'attention' : 'positive',
    },
    {
      label: 'Readable text',
      value: `${extracted_text_length.toLocaleString()} chars`,
      detail:
        extracted_text_length >= 500
          ? 'Selectable PDF text extracted cleanly'
          : 'Very short text extracted — check PDF formatting',
      status: extracted_text_length >= 500 ? 'neutral' : 'attention',
    },
  ]
}

/**
 * Selects a relevant next action based on the user's actual analysis results.
 */
export function buildNextStep(
  result: ResumeAnalysisResponse,
  rankedFixes: RankedFix[]
): NextStepRecommendation {
  const { analysis } = result
  const issueCount = rankedFixes.filter((f) => f.severity === 'issue').length

  if (analysis.skills_detected.length === 0) {
    return {
      title: 'Complete your career profile',
      description:
        'No skills were extracted from this PDF. Update your Career Profile skills or upload a text-selectable resume so downstream tools stay accurate.',
      ctaLabel: 'Open career profile',
      ctaTo: '/profile',
    }
  }

  if (analysis.score < 60 && issueCount >= 2) {
    return {
      title: 'Address your top fixes, then benchmark against a role',
      description: `${issueCount} structural or content issues were found. You can still compare your ${analysis.skills_detected.length} extracted skills against a target job description.`,
      ctaLabel: 'Compare against a target role',
      ctaTo: '/skill-gap',
    }
  }

  return {
    title: 'Compare your skills against a target role',
    description: `Use your ${analysis.skills_detected.length} extracted skills to see which requirements you already meet and where to focus next.`,
    ctaLabel: 'Run skill gap analysis',
    ctaTo: '/skill-gap',
  }
}
