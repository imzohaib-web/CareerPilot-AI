import type {
  DashboardResponse,
  InterviewResponse,
  RoadmapResponse,
  SkillGapResponse,
  StudyCalendarResponse,
} from '../types'

export type ModuleStatus = 'not_started' | 'in_progress' | 'completed' | 'needs_attention'

export interface JourneyStage {
  id: number
  key: 'profile' | 'resume' | 'skillgap' | 'roadmap' | 'interview'
  label: string
  to: string
  status: ModuleStatus
  statusLabel: string
  detail: string
}

export type SkillEvidenceSource = 'verified' | 'resume' | 'claimed'

export interface EvidenceSkill {
  name: string
  source: SkillEvidenceSource
  score?: number
  verifiedAt?: string
}

export function pluralize(count: number, singular: string, plural?: string): string {
  const word = count === 1 ? singular : (plural ?? `${singular}s`)
  return `${count} ${word}`
}

export function getShortcutHint(): string {
  if (typeof navigator !== 'undefined') {
    const platform = (navigator.platform || navigator.userAgent || '').toLowerCase()
    if (platform.includes('mac')) {
      return '⌘K'
    }
  }
  return 'Ctrl+K'
}

export function isInterviewCompleted(
  dashboard: DashboardResponse | null,
  interview: InterviewResponse | null,
): boolean {
  if (!dashboard?.interview?.has_interview) return false
  if (interview && interview.status && interview.status !== 'completed') {
    return false
  }
  return true
}

export function getModuleCompletionMap(
  dashboard: DashboardResponse | null,
  roadmap?: RoadmapResponse | null,
  skillGap?: SkillGapResponse | null,
  interview?: InterviewResponse | null,
): Record<'profile' | 'resume' | 'skillgap' | 'roadmap' | 'interview', ModuleStatus> {
  if (!dashboard) {
    return {
      profile: 'not_started',
      resume: 'not_started',
      skillgap: 'not_started',
      roadmap: 'not_started',
      interview: 'not_started',
    }
  }

  const profileStatus: ModuleStatus = !dashboard.profile.has_profile
    ? 'not_started'
    : dashboard.profile.completeness >= 80
    ? 'completed'
    : 'needs_attention'

  const resumeStatus: ModuleStatus = !dashboard.resume.has_analysis
    ? 'not_started'
    : dashboard.resume.score >= 70
    ? 'completed'
    : 'needs_attention'

  const skillGapStatus: ModuleStatus = skillGap?.analysis ? 'completed' : 'not_started'

  const roadmapPct = dashboard.roadmap?.completion_percentage ?? 0
  const hasRoadmap = Boolean(dashboard.roadmap?.has_roadmap || roadmap?.roadmap)
  const roadmapStatus: ModuleStatus = !hasRoadmap
    ? 'not_started'
    : roadmapPct >= 100
    ? 'completed'
    : 'in_progress'

  const interviewDone = isInterviewCompleted(dashboard, interview ?? null)
  const interviewStatus: ModuleStatus = interviewDone
    ? 'completed'
    : interview && interview.status === 'in_progress'
    ? 'in_progress'
    : 'not_started'

  return {
    profile: profileStatus,
    resume: resumeStatus,
    skillgap: skillGapStatus,
    roadmap: roadmapStatus,
    interview: interviewStatus,
  }
}

export function buildJourneyStages(
  dashboard: DashboardResponse | null,
  roadmap: RoadmapResponse | null,
  skillGap: SkillGapResponse | null,
  interview: InterviewResponse | null,
): JourneyStage[] {
  const statuses = getModuleCompletionMap(dashboard, roadmap, skillGap, interview)

  const labelFor = (status: ModuleStatus): string => {
    switch (status) {
      case 'completed':
        return 'Completed'
      case 'in_progress':
        return 'In progress'
      case 'needs_attention':
        return 'Needs attention'
      default:
        return 'Not started'
    }
  }

  return [
    {
      id: 1,
      key: 'profile',
      label: 'Profile',
      to: '/profile',
      status: statuses.profile,
      statusLabel: labelFor(statuses.profile),
      detail: dashboard?.profile.has_profile
        ? `${dashboard.profile.completeness}% complete`
        : 'Target role & skills',
    },
    {
      id: 2,
      key: 'resume',
      label: 'Resume',
      to: '/resume',
      status: statuses.resume,
      statusLabel: labelFor(statuses.resume),
      detail: dashboard?.resume.has_analysis
        ? `${dashboard.resume.score}/100 ATS`
        : 'Upload PDF resume',
    },
    {
      id: 3,
      key: 'skillgap',
      label: 'Skill Gap',
      to: '/skill-gap',
      status: statuses.skillgap,
      statusLabel: labelFor(statuses.skillgap),
      detail: skillGap?.analysis
        ? `${skillGap.analysis.match_score}% role match`
        : 'Compare against role',
    },
    {
      id: 4,
      key: 'roadmap',
      label: 'Roadmap',
      to: '/roadmap',
      status: statuses.roadmap,
      statusLabel: labelFor(statuses.roadmap),
      detail: dashboard?.roadmap?.has_roadmap
        ? `${dashboard.roadmap.completion_percentage}% complete`
        : 'Weekly learning plan',
    },
    {
      id: 5,
      key: 'interview',
      label: 'Mock Interview',
      to: '/interview',
      status: statuses.interview,
      statusLabel: labelFor(statuses.interview),
      detail: isInterviewCompleted(dashboard, interview)
        ? `${dashboard?.interview?.latest_score ?? 0}/100 score`
        : statuses.interview === 'in_progress'
        ? 'Session in progress'
        : 'Practice & evaluate',
    },
  ]
}

export function buildEvidenceSkillInventory(dashboard: DashboardResponse | null): EvidenceSkill[] {
  if (!dashboard) return []

  const seen = new Set<string>()
  const skills: EvidenceSkill[] = []

  const addSkill = (
    rawName: string,
    source: SkillEvidenceSource,
    score?: number,
    verifiedAt?: string,
  ) => {
    const normalized = rawName.trim().replace(/\s+/g, ' ')
    const key = normalized.toLowerCase()
    if (!key || seen.has(key)) return
    seen.add(key)
    skills.push({ name: normalized, source, score, verifiedAt })
  }

  for (const skill of dashboard.verified_skills ?? []) {
    addSkill(skill.name, 'verified', skill.score, skill.verified_at)
  }
  for (const skill of dashboard.resume.skills_detected ?? []) {
    addSkill(skill, 'resume')
  }
  for (const skill of dashboard.profile.skills ?? []) {
    addSkill(skill, 'claimed')
  }

  return skills
}

export interface LearningConsistencySummary {
  hasData: boolean
  activeDays: number
  totalMinutes: number
  missedDays: number
  missedAlert: string | null
  recentDays: Array<{ date: string; minutes: number }>
}

export function summarizeLearningConsistency(
  calendar: StudyCalendarResponse | null,
): LearningConsistencySummary {
  if (!calendar || !Array.isArray(calendar.days)) {
    return {
      hasData: false,
      activeDays: 0,
      totalMinutes: 0,
      missedDays: 0,
      missedAlert: null,
      recentDays: [],
    }
  }

  const loggedDays = calendar.days
    .filter((d) => d.minutes > 0)
    .sort((a, b) => a.date.localeCompare(b.date))

  const totalMinutes = loggedDays.reduce((sum, d) => sum + d.minutes, 0)

  return {
    hasData: loggedDays.length > 0 && totalMinutes > 0,
    activeDays: loggedDays.length,
    totalMinutes,
    missedDays: calendar.active_missed_days ?? 0,
    missedAlert: calendar.missed_alert ?? null,
    recentDays: loggedDays.slice(-7),
  }
}
