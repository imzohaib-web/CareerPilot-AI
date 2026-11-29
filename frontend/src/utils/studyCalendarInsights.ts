import type { RoadmapResponse, StudyDayRecord } from '../types'

/**
 * Formats a YYYY-MM-DD key or Date as "29 Nov 2026".
 */
export function formatCalendarDate(input: string | Date): string {
  const date = typeof input === 'string' ? new Date(`${input.slice(0, 10)}T12:00:00`) : input
  if (Number.isNaN(date.getTime())) return 'Date unavailable'
  return new Intl.DateTimeFormat('en-GB', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  }).format(date)
}

function toDayKey(date: Date): string {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(
    date.getDate()
  ).padStart(2, '0')}`
}

function addDays(dayKeyStr: string, delta: number): string {
  const d = new Date(`${dayKeyStr}T12:00:00`)
  d.setDate(d.getDate() + delta)
  return toDayKey(d)
}

/**
 * Computes the current consecutive study streak ending today (or yesterday if today isn't logged yet).
 */
export function calculateCurrentStreak(
  days: StudyDayRecord[],
  todayKey: string,
  startDateKey?: string
): number {
  const loggedSet = new Set(days.filter((d) => d.minutes > 0).map((d) => d.date))
  if (loggedSet.size === 0) return 0

  let cursor = loggedSet.has(todayKey) ? todayKey : addDays(todayKey, -1)
  if (!loggedSet.has(cursor)) return 0

  let streak = 0
  while (loggedSet.has(cursor)) {
    if (startDateKey && cursor < startDateKey) break
    streak += 1
    cursor = addDays(cursor, -1)
  }
  return streak
}

/**
 * Computes total logged hours in the current Mon–Sun week containing `todayKey`.
 */
export function calculateWeeklyProgress(
  days: StudyDayRecord[],
  todayKey: string,
  roadmap: RoadmapResponse | null
): {
  loggedHours: number
  loggedMinutes: number
  goalHours: number | null
  percentage: number
} {
  const todayDate = new Date(`${todayKey}T12:00:00`)
  const dayOfWeek = (todayDate.getDay() + 6) % 7 // Mon=0 .. Sun=6
  const weekStart = addDays(todayKey, -dayOfWeek)
  const weekEnd = addDays(weekStart, 6)

  const loggedMinutes = days
    .filter((d) => d.date >= weekStart && d.date <= weekEnd && d.minutes > 0)
    .reduce((sum, d) => sum + d.minutes, 0)

  const loggedHours = Math.round((loggedMinutes / 60) * 10) / 10
  const goalHours = roadmap?.weekly_hours && roadmap.weekly_hours > 0 ? roadmap.weekly_hours : null
  const percentage =
    goalHours !== null ? Math.min(100, Math.round((loggedHours / goalHours) * 100)) : 0

  return { loggedHours, loggedMinutes, goalHours, percentage }
}

/**
 * Validates study duration input (must be an integer from 1 to 1440 minutes).
 */
export function validateStudyMinutes(rawValue: string): {
  valid: boolean
  minutes: number | null
  error: string | null
} {
  const trimmed = rawValue.trim()
  if (!trimmed) {
    return { valid: false, minutes: null, error: 'Enter a study duration in minutes.' }
  }
  const num = Number(trimmed)
  if (!Number.isFinite(num) || !Number.isInteger(num)) {
    return { valid: false, minutes: null, error: 'Duration must be a whole number of minutes.' }
  }
  if (num <= 0) {
    return { valid: false, minutes: null, error: 'Duration must be at least 1 minute.' }
  }
  if (num > 1440) {
    return {
      valid: false,
      minutes: null,
      error: 'Duration cannot exceed 1,440 minutes (24 hours) in a single day.',
    }
  }
  return { valid: true, minutes: num, error: null }
}
