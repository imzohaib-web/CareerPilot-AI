import { useCallback, useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import {
  AlertCircle,
  AlertTriangle,
  ArrowRight,
  Bell,
  Check,
  ChevronLeft,
  ChevronRight,
  Clock3,
  Flame,
  Map as MapIcon,
  Trash2,
} from 'lucide-react'

import { Skeleton } from '../components/ui/Skeleton'
import { describeApiError } from '../services/apiClient'
import * as learningService from '../services/learning'
import * as roadmapService from '../services/roadmap'
import type {
  LearningAlertsResponse,
  RoadmapResponse,
  StudyCalendarResponse,
} from '../types'
import { findCurrentPhaseAndTask } from '../utils/roadmapInsights'
import {
  calculateCurrentStreak,
  calculateWeeklyProgress,
  formatCalendarDate,
  validateStudyMinutes,
} from '../utils/studyCalendarInsights'

const WEEKDAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun']
const QUICK_DURATIONS = [15, 30, 60, 120] as const
const TIMEZONE = Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC'

function monthKey(date: Date): string {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}`
}

function dayKey(date: Date): string {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(
    date.getDate()
  ).padStart(2, '0')}`
}

function addDaysToKey(key: string, delta: number): string {
  const d = new Date(`${key}T12:00:00`)
  d.setDate(d.getDate() + delta)
  return dayKey(d)
}

export function StudyCalendarPage() {
  const [visibleMonth, setVisibleMonth] = useState(() => {
    const now = new Date()
    return new Date(now.getFullYear(), now.getMonth(), 1)
  })
  const [selectedDay, setSelectedDay] = useState(() => dayKey(new Date()))
  const [data, setData] = useState<StudyCalendarResponse | null>(null)
  const [roadmap, setRoadmap] = useState<RoadmapResponse | null>(null)
  const [alerts, setAlerts] = useState<LearningAlertsResponse | null>(null)

  const [isLoading, setIsLoading] = useState(true)
  const [isSaving, setIsSaving] = useState(false)
  const [minutesInput, setMinutesInput] = useState('30')
  const [selectedTaskId, setSelectedTaskId] = useState('')
  const [note, setNote] = useState('')
  const [validationError, setValidationError] = useState<string | null>(null)
  const [confirmDelete, setConfirmDelete] = useState(false)
  const [showAlertsList, setShowAlertsList] = useState(false)
  const [markingAlertId, setMarkingAlertId] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)

  const loadCalendar = useCallback(async () => {
    setIsLoading(true)
    setError(null)
    try {
      const [calendarRes, roadmapRes, alertsRes] = await Promise.all([
        learningService.fetchStudyCalendar(monthKey(visibleMonth), TIMEZONE),
        roadmapService.fetchLatestRoadmap().catch(() => null),
        learningService.fetchLearningAlerts().catch(() => null),
      ])
      setData(calendarRes)
      setRoadmap(roadmapRes)
      setAlerts(alertsRes)
    } catch (err) {
      setError(describeApiError(err).message)
      setData(null)
    } finally {
      setIsLoading(false)
    }
  }, [visibleMonth])

  useEffect(() => {
    void loadCalendar()
  }, [loadCalendar])

  const recordsByDay = useMemo(
    () => new Map(data?.days.map((entry) => [entry.date, entry]) ?? []),
    [data?.days]
  )
  const selectedRecord = recordsByDay.get(selectedDay)

  const roadmapTasks = useMemo(() => {
    if (!roadmap) return []
    return roadmap.roadmap.phases.flatMap((phase) =>
      phase.tasks.map((task) => ({
        id: task.id,
        label: `Phase ${phase.phase_number}: ${task.title}`,
        title: task.title,
      }))
    )
  }, [roadmap])

  const activeTaskId = useMemo(() => {
    if (!roadmap) return ''
    return findCurrentPhaseAndTask(roadmap).currentTask?.id ?? ''
  }, [roadmap])

  useEffect(() => {
    setValidationError(null)
    setConfirmDelete(false)
    if (selectedRecord) {
      setMinutesInput(String(selectedRecord.minutes || 30))
      setNote(selectedRecord.note ?? '')
      setSelectedTaskId('')
    } else {
      setMinutesInput('30')
      setNote('')
      setSelectedTaskId(activeTaskId)
    }
  }, [selectedDay, selectedRecord, activeTaskId])

  const calendarCells = useMemo(() => {
    const year = visibleMonth.getFullYear()
    const month = visibleMonth.getMonth()
    const leadingBlanks = (new Date(year, month, 1).getDay() + 6) % 7
    const daysInMonth = new Date(year, month + 1, 0).getDate()
    return [
      ...Array.from({ length: leadingBlanks }, () => null),
      ...Array.from({ length: daysInMonth }, (_, index) => new Date(year, month, index + 1)),
    ]
  }, [visibleMonth])

  const monthLabel = visibleMonth.toLocaleDateString(undefined, {
    month: 'long',
    year: 'numeric',
  })
  const today = dayKey(new Date())
  const startDate = data?.roadmap_start_date ?? ''
  const isSelectedDayAllowed = Boolean(startDate) && selectedDay >= startDate && selectedDay <= today

  // Compute missed day keys when active_missed_days > 0
  const missedDayKeys = useMemo(() => {
    const set = new Set<string>()
    if (!data || data.active_missed_days <= 0) return set
    for (let i = 1; i <= data.active_missed_days; i++) {
      const k = addDaysToKey(today, -i)
      if (startDate && k >= startDate && !recordsByDay.has(k)) {
        set.add(k)
      }
    }
    return set
  }, [data, today, startDate, recordsByDay])

  const currentStreak = useMemo(
    () => (data ? calculateCurrentStreak(data.days, today, startDate) : 0),
    [data, today, startDate]
  )

  const weeklyProgress = useMemo(
    () => (data ? calculateWeeklyProgress(data.days, today, roadmap) : null),
    [data, today, roadmap]
  )

  function shiftMonth(offset: number) {
    const nextMonth = new Date(
      visibleMonth.getFullYear(),
      visibleMonth.getMonth() + offset,
      1
    )
    setVisibleMonth(nextMonth)
    setSelectedDay(dayKey(nextMonth))
  }

  async function handleSaveSession(e?: React.FormEvent) {
    if (e) e.preventDefault()
    if (!isSelectedDayAllowed || isSaving) return

    const check = validateStudyMinutes(minutesInput)
    if (!check.valid || check.minutes === null) {
      setValidationError(check.error)
      return
    }

    setValidationError(null)
    setIsSaving(true)
    setError(null)

    const pickedTask = roadmapTasks.find((t) => t.id === selectedTaskId)
    const trimmedNote = note.trim()
    const composedNote = pickedTask
      ? trimmedNote
        ? `${pickedTask.title} — ${trimmedNote}`
        : pickedTask.title
      : trimmedNote

    try {
      await learningService.updateStudyDay(selectedDay, {
        completed: true,
        minutes: check.minutes,
        note: composedNote.slice(0, 500),
      })
      await loadCalendar()
    } catch (err) {
      setError(describeApiError(err).message)
    } finally {
      setIsSaving(false)
    }
  }

  async function handleDeleteSession() {
    if (!isSelectedDayAllowed || isSaving) return
    setIsSaving(true)
    setError(null)
    try {
      await learningService.updateStudyDay(selectedDay, {
        completed: false,
        minutes: 0,
        note: '',
      })
      setConfirmDelete(false)
      await loadCalendar()
    } catch (err) {
      setError(describeApiError(err).message)
    } finally {
      setIsSaving(false)
    }
  }

  async function changeAlertThreshold(value: number) {
    if (!data || isSaving) return
    setIsSaving(true)
    setError(null)
    try {
      await learningService.updateStudyPreferences({
        missed_day_threshold: value,
        timezone: TIMEZONE,
      })
      await loadCalendar()
    } catch (err) {
      setError(describeApiError(err).message)
    } finally {
      setIsSaving(false)
    }
  }

  async function handleMarkAlertRead(alertId: string) {
    if (!alerts || markingAlertId) return
    setMarkingAlertId(alertId)
    try {
      const updated = await learningService.markLearningAlertRead(alertId)
      setAlerts({
        alerts: alerts.alerts.map((a) => (a.id === alertId ? updated : a)),
        unread_count: Math.max(0, alerts.unread_count - 1),
      })
    } catch (err) {
      setError(describeApiError(err).message)
    } finally {
      setMarkingAlertId(null)
    }
  }

  return (
    <main className="mx-auto w-full max-w-5xl space-y-6 px-4 py-6 sm:px-6 sm:py-8 lg:px-8">
      {/* ── Page Header ─────────────────────────────────────────────────── */}
      <header className="flex flex-col gap-4 border-b border-[#E3E0D8] pb-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-[#181715]">Study calendar</h1>
          <p className="mt-1 text-sm text-[#57534E]">
            Log your study time and keep your roadmap on track.
          </p>
        </div>

        <Link
          to="/roadmap"
          className="inline-flex items-center gap-1.5 self-start rounded-lg border border-[#D4D0C7] bg-white px-3.5 py-2 text-xs font-medium text-[#181715] transition-colors hover:bg-[#FAF9F6] sm:self-auto shrink-0"
        >
          <MapIcon className="h-3.5 w-3.5 text-[#57534E]" aria-hidden="true" />
          <span>View roadmap</span>
          <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
        </Link>
      </header>

      {/* ── Error Banner ────────────────────────────────────────────────── */}
      {error && (
        <div
          role="alert"
          className="flex flex-col gap-3 rounded-xl border border-[#FECACA] bg-[#FEF2F2] p-4 sm:flex-row sm:items-center sm:justify-between"
        >
          <div className="flex items-center gap-2 text-xs font-medium text-[#991B1B]">
            <AlertCircle className="h-4 w-4 shrink-0 text-[#B91C1C]" />
            <span>{error}</span>
          </div>
          <div className="flex shrink-0 gap-3">
            <button
              type="button"
              onClick={() => void loadCalendar()}
              className="text-xs font-semibold text-[#991B1B] underline underline-offset-2"
            >
              Retry
            </button>
            <Link to="/roadmap" className="text-xs font-semibold text-[#991B1B] underline underline-offset-2">
              Open roadmap
            </Link>
          </div>
        </div>
      )}

      {/* ── Initial Loading Skeleton ────────────────────────────────────── */}
      {isLoading && !data && (
        <div className="space-y-4" aria-busy="true" aria-label="Loading study calendar">
          <div className="grid gap-3 sm:grid-cols-3">
            <Skeleton className="h-24 rounded-xl" />
            <Skeleton className="h-24 rounded-xl" />
            <Skeleton className="h-24 rounded-xl" />
          </div>
          <Skeleton className="h-80 rounded-xl" />
        </div>
      )}

      {/* ── Active Missed-Day Warning (Only shown when missed days > 0) ─── */}
      {data && (data.active_missed_days > 0 || data.missed_alert) && (
        <section
          role="status"
          className="flex items-start gap-3 rounded-xl border border-[#FDE68A] bg-[#FFFBEB] px-4 py-3.5"
        >
          <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-[#B45309]" aria-hidden="true" />
          <div className="text-xs">
            <h2 className="font-semibold text-[#92400E]">Missed-day reminder</h2>
            <p className="mt-0.5 text-[#92400E]">
              {data.missed_alert ||
                `You have ${data.active_missed_days} ${
                  data.active_missed_days === 1 ? 'missed day' : 'consecutive missed days'
                } since your last logged study session.`}
            </p>
          </div>
        </section>
      )}

      {data && (
        <>
          {data.storage_mode === 'memory' && (
            <section
              role="status"
              className="rounded-xl border border-[#FDE68A] bg-[#FFFBEB] px-4 py-3 text-xs leading-relaxed text-[#92400E]"
            >
              Database is offline. Study logs are temporarily held in memory and may not survive a restart.
            </section>
          )}

          {/* ── Summary Stats ───────────────────────────────────────────── */}
          <section aria-label="Study statistics" className="grid gap-4 sm:grid-cols-3">
            <div className="rounded-xl border border-[#E3E0D8] bg-white p-4 shadow-card space-y-1">
              <p className="text-xs font-medium text-[#57534E]">Roadmap</p>
              <p className="text-sm font-semibold text-[#181715] line-clamp-2 leading-snug">
                {data.roadmap_title}
              </p>
              <p className="text-xs text-[#57534E] font-mono tabular-nums">
                Tracking since {formatCalendarDate(data.roadmap_start_date)}
              </p>
            </div>

            <div className="rounded-xl border border-[#E3E0D8] bg-white p-4 shadow-card space-y-2">
              <p className="text-xs font-medium text-[#57534E]">Weekly goal</p>
              {weeklyProgress && weeklyProgress.goalHours !== null ? (
                <>
                  <p className="text-sm font-semibold text-[#181715] font-mono tabular-nums">
                    {weeklyProgress.loggedHours} of {weeklyProgress.goalHours} hours this week
                  </p>
                  <div
                    role="progressbar"
                    aria-valuenow={weeklyProgress.percentage}
                    aria-valuemin={0}
                    aria-valuemax={100}
                    aria-label="Weekly study goal progress"
                    className="h-1.5 w-full overflow-hidden rounded-full bg-[#EFECE4]"
                  >
                    <div
                      className="h-full rounded-full bg-[#181715] transition-all duration-300"
                      style={{ width: `${weeklyProgress.percentage}%` }}
                    />
                  </div>
                </>
              ) : (
                <p className="text-sm font-semibold text-[#181715] font-mono tabular-nums">
                  {weeklyProgress?.loggedHours ?? 0} hours logged this week
                </p>
              )}
            </div>

            <div className="rounded-xl border border-[#E3E0D8] bg-white p-4 shadow-card space-y-1">
              <p className="text-xs font-medium text-[#57534E]">Current streak</p>
              <p className="flex items-center gap-2 text-2xl font-bold text-[#181715] font-mono tabular-nums">
                <Flame
                  className={`h-5 w-5 ${currentStreak > 0 ? 'text-[#B45309]' : 'text-[#A8A29E]'}`}
                  aria-hidden="true"
                />
                <span>
                  {currentStreak} {currentStreak === 1 ? 'day' : 'days'}
                </span>
              </p>
              <p className="text-xs text-[#57534E] font-mono tabular-nums">
                {data.days.length} {data.days.length === 1 ? 'day' : 'days'} logged this month
              </p>
            </div>
          </section>

          {/* ── Main Calendar + Logging Panel ───────────────────────────── */}
          <section className="grid gap-5 lg:grid-cols-[minmax(0,1.45fr)_minmax(280px,0.9fr)] items-start">
            {/* Monthly Calendar */}
            <div className="rounded-xl border border-[#E3E0D8] bg-white p-4 sm:p-5 shadow-card">
              <div className="mb-4 flex items-center justify-between gap-3">
                <div>
                  <h2 className="text-base font-semibold text-[#181715]">{monthLabel}</h2>
                  <p className="text-xs text-[#57534E]">
                    Select a day from {formatCalendarDate(data.roadmap_start_date)} through today.
                  </p>
                </div>
                <div className="flex gap-1">
                  <button
                    type="button"
                    aria-label="Previous month"
                    onClick={() => shiftMonth(-1)}
                    className="rounded-lg border border-[#D4D0C7] bg-white p-2 text-[#181715] hover:bg-[#FAF9F6] transition-colors"
                  >
                    <ChevronLeft className="h-4 w-4" />
                  </button>
                  <button
                    type="button"
                    aria-label="Next month"
                    onClick={() => shiftMonth(1)}
                    className="rounded-lg border border-[#D4D0C7] bg-white p-2 text-[#181715] hover:bg-[#FAF9F6] transition-colors"
                  >
                    <ChevronRight className="h-4 w-4" />
                  </button>
                </div>
              </div>

              <div className="grid grid-cols-7 gap-1.5">
                {WEEKDAYS.map((weekday) => (
                  <div
                    key={weekday}
                    className="py-1 text-center text-xs font-medium text-[#57534E]"
                  >
                    {weekday}
                  </div>
                ))}
                {calendarCells.map((day, index) => {
                  if (!day) return <div key={`blank-${index}`} aria-hidden="true" />
                  const key = dayKey(day)
                  const record = recordsByDay.get(key)
                  const isFuture = key > today
                  const beforeRoadmap = key < startDate
                  const isToday = key === today
                  const isMissed = missedDayKeys.has(key)
                  const isSelected = key === selectedDay

                  let cellClasses =
                    'border-[#E3E0D8] bg-white text-[#181715] hover:bg-[#FAF9F6]'
                  if (isFuture || beforeRoadmap) {
                    cellClasses =
                      'cursor-not-allowed border-transparent bg-[#FAF9F6] text-[#A8A29E]'
                  } else if (isSelected) {
                    cellClasses =
                      'border-[#181715] bg-[#FAF9F6] text-[#181715] ring-1 ring-[#181715]'
                  } else if (record) {
                    cellClasses =
                      'border-[#BBF7D0] bg-[#F0FDF4]/60 text-[#181715] hover:bg-[#F0FDF4]'
                  } else if (isMissed) {
                    cellClasses =
                      'border-[#FDE68A] bg-[#FFFBEB]/70 text-[#92400E] hover:bg-[#FFFBEB]'
                  }

                  return (
                    <button
                      key={key}
                      type="button"
                      disabled={isFuture || beforeRoadmap}
                      onClick={() => setSelectedDay(key)}
                      aria-label={`${formatCalendarDate(key)}${
                        record ? `, studied ${record.minutes} minutes` : ''
                      }${isMissed ? ', missed day' : ''}${isToday ? ', today' : ''}`}
                      aria-pressed={isSelected}
                      className={`relative flex h-10 sm:h-11 flex-col items-center justify-center rounded-lg border text-xs font-medium transition-colors ${cellClasses}`}
                    >
                      <span className="font-mono tabular-nums">{day.getDate()}</span>
                      {record ? (
                        <span className="flex items-center gap-0.5 text-[10px] font-mono tabular-nums text-[#166534]">
                          <span className="h-1.5 w-1.5 rounded-full bg-[#15803D]" />
                          <span className="hidden sm:inline">{record.minutes}m</span>
                        </span>
                      ) : isMissed ? (
                        <span className="h-1.5 w-1.5 rounded-full bg-[#B45309] mt-0.5" />
                      ) : null}
                      {isToday && (
                        <span
                          className="absolute right-1.5 top-1.5 h-1.5 w-1.5 rounded-full bg-[#181715]"
                          aria-hidden="true"
                        />
                      )}
                    </button>
                  )
                })}
              </div>

              {/* Legend */}
              <div className="mt-4 flex flex-wrap items-center gap-x-4 gap-y-2 border-t border-[#EDEAE2] pt-3.5 text-xs text-[#57534E]">
                <span className="inline-flex items-center gap-1.5">
                  <span className="h-2.5 w-2.5 rounded-sm border border-[#BBF7D0] bg-[#F0FDF4]" />
                  <span>Logged</span>
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <span className="h-2.5 w-2.5 rounded-sm border border-[#E3E0D8] bg-white" />
                  <span>Not logged</span>
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <span className="h-2.5 w-2.5 rounded-sm border border-[#FDE68A] bg-[#FFFBEB]" />
                  <span>Missed</span>
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <span className="h-2 w-2 rounded-full bg-[#181715]" />
                  <span>Today</span>
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <span className="h-2.5 w-2.5 rounded-sm bg-[#FAF9F6] border border-[#EDEAE2]" />
                  <span>Future</span>
                </span>
              </div>
            </div>

            {/* Right Sidebar: Study Logger + Alert Settings */}
            <aside className="space-y-4">
              <form
                onSubmit={handleSaveSession}
                className="rounded-xl border border-[#E3E0D8] bg-white p-5 shadow-card space-y-4"
              >
                <div>
                  <div className="flex items-center gap-2">
                    <Clock3 className="h-4 w-4 text-[#181715]" aria-hidden="true" />
                    <h2 className="text-sm font-semibold text-[#181715]">
                      {selectedRecord ? 'Edit study session' : 'Log study session'}
                    </h2>
                  </div>
                  <p className="mt-0.5 text-xs text-[#57534E] font-mono tabular-nums">
                    {formatCalendarDate(selectedDay)}
                  </p>
                </div>

                {selectedRecord && (
                  <div className="rounded-lg border border-[#BBF7D0] bg-[#F0FDF4] px-3 py-2 text-xs text-[#166534]">
                    Logged: <span className="font-mono tabular-nums">{selectedRecord.minutes}m</span>
                    {selectedRecord.note ? ` · ${selectedRecord.note}` : ''}
                  </div>
                )}

                {/* Quick Duration Choices */}
                <div className="space-y-1.5">
                  <span className="block text-xs font-medium text-[#181715]">Quick duration</span>
                  <div className="grid grid-cols-4 gap-1.5">
                    {QUICK_DURATIONS.map((preset) => {
                      const active = Number(minutesInput) === preset
                      return (
                        <button
                          key={preset}
                          type="button"
                          disabled={!isSelectedDayAllowed || isSaving}
                          onClick={() => {
                            setMinutesInput(String(preset))
                            setValidationError(null)
                          }}
                          className={`rounded-lg border py-1.5 text-xs font-mono tabular-nums font-medium transition-colors disabled:opacity-45 ${
                            active
                              ? 'border-[#181715] bg-[#181715] text-white'
                              : 'border-[#D4D0C7] bg-white text-[#181715] hover:bg-[#FAF9F6]'
                          }`}
                        >
                          {preset}m
                        </button>
                      )
                    })}
                  </div>
                </div>

                <div>
                  <label
                    className="block text-xs font-medium text-[#181715] mb-1.5"
                    htmlFor="study-minutes"
                  >
                    Learning time (minutes)
                  </label>
                  <input
                    id="study-minutes"
                    type="number"
                    value={minutesInput}
                    onChange={(event) => {
                      setMinutesInput(event.target.value)
                      if (validationError) setValidationError(null)
                    }}
                    disabled={!isSelectedDayAllowed || isSaving}
                    className="w-full rounded-lg border border-[#D4D0C7] bg-white px-3 py-2 text-sm text-[#181715] font-mono tabular-nums focus:border-[#181715] focus:outline-none focus:ring-1 focus:ring-[#181715] disabled:bg-[#FAF9F6]"
                  />
                </div>

                {roadmapTasks.length > 0 && (
                  <div>
                    <label
                      htmlFor="roadmap-task-select"
                      className="block text-xs font-medium text-[#181715] mb-1.5"
                    >
                      Roadmap task (optional)
                    </label>
                    <select
                      id="roadmap-task-select"
                      value={selectedTaskId}
                      onChange={(e) => setSelectedTaskId(e.target.value)}
                      disabled={!isSelectedDayAllowed || isSaving}
                      className="w-full rounded-lg border border-[#D4D0C7] bg-white px-3 py-2 text-xs text-[#181715] focus:border-[#181715] focus:outline-none focus:ring-1 focus:ring-[#181715] disabled:bg-[#FAF9F6]"
                    >
                      <option value="">General study (no specific task)</option>
                      {roadmapTasks.map((t) => (
                        <option key={t.id} value={t.id}>
                          {t.label}
                        </option>
                      ))}
                    </select>
                  </div>
                )}

                <div>
                  <label
                    className="block text-xs font-medium text-[#181715] mb-1.5"
                    htmlFor="study-note"
                  >
                    Note <span className="font-normal text-[#57534E]">(optional)</span>
                  </label>
                  <textarea
                    id="study-note"
                    value={note}
                    onChange={(event) => setNote(event.target.value.slice(0, 500))}
                    maxLength={500}
                    rows={3}
                    disabled={!isSelectedDayAllowed || isSaving}
                    placeholder="What did you work on?"
                    className="w-full resize-y rounded-lg border border-[#D4D0C7] bg-white px-3 py-2 text-sm text-[#181715] placeholder:text-[#78716C] focus:border-[#181715] focus:outline-none focus:ring-1 focus:ring-[#181715] disabled:bg-[#FAF9F6]"
                  />
                </div>

                {validationError && (
                  <p
                    role="alert"
                    className="rounded-lg border border-[#FECACA] bg-[#FEF2F2] px-3 py-2 text-xs font-medium text-[#991B1B]"
                  >
                    {validationError}
                  </p>
                )}

                <button
                  type="submit"
                  disabled={!data || !isSelectedDayAllowed || isSaving}
                  className="w-full inline-flex items-center justify-center gap-2 rounded-lg bg-[#181715] px-4 py-2.5 text-xs font-semibold text-white shadow-xs hover:bg-[#292524] disabled:opacity-45 disabled:pointer-events-none transition-colors"
                >
                  <Check className="h-3.5 w-3.5" />
                  <span>
                    {isSaving
                      ? 'Saving…'
                      : selectedRecord
                      ? 'Update session'
                      : 'Mark day complete'}
                  </span>
                </button>

                {selectedRecord && !confirmDelete && (
                  <button
                    type="button"
                    disabled={isSaving}
                    onClick={() => setConfirmDelete(true)}
                    className="w-full inline-flex items-center justify-center gap-1.5 text-xs font-medium text-[#57534E] hover:text-[#991B1B] transition-colors disabled:opacity-50"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                    <span>Remove session</span>
                  </button>
                )}

                {selectedRecord && confirmDelete && (
                  <div className="rounded-lg border border-[#FECACA] bg-[#FEF2F2] p-3 space-y-2">
                    <p className="text-xs font-medium text-[#991B1B]">
                      Remove logged session for {formatCalendarDate(selectedDay)}?
                    </p>
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        disabled={isSaving}
                        onClick={() => void handleDeleteSession()}
                        className="rounded-md bg-[#B91C1C] px-3 py-1.5 text-xs font-semibold text-white hover:bg-[#991B1B] disabled:opacity-50"
                      >
                        Confirm remove
                      </button>
                      <button
                        type="button"
                        disabled={isSaving}
                        onClick={() => setConfirmDelete(false)}
                        className="rounded-md border border-[#D4D0C7] bg-white px-3 py-1.5 text-xs font-medium text-[#181715] hover:bg-[#FAF9F6]"
                      >
                        Cancel
                      </button>
                    </div>
                  </div>
                )}

                {!isSelectedDayAllowed && data && (
                  <p className="text-xs text-[#57534E]">
                    Choose a date between {formatCalendarDate(data.roadmap_start_date)} and today.
                  </p>
                )}
              </form>

              {/* Alert Settings & Recent Alerts (Neutral Card) */}
              <section
                aria-label="Alert settings"
                className="rounded-xl border border-[#E3E0D8] bg-white p-5 shadow-card space-y-3"
              >
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <Bell className="h-4 w-4 text-[#57534E]" aria-hidden="true" />
                    <h2 className="text-sm font-semibold text-[#181715]">Alert settings</h2>
                  </div>
                  {alerts && alerts.unread_count > 0 && (
                    <span className="rounded-md bg-[#FFFBEB] border border-[#FDE68A] px-2 py-0.5 text-[11px] font-medium text-[#92400E] font-mono tabular-nums">
                      {alerts.unread_count} unread
                    </span>
                  )}
                </div>

                <p className="text-xs leading-relaxed text-[#57534E]">
                  Show an in-app reminder after this many consecutive days without a study log.
                </p>

                <label className="sr-only" htmlFor="missed-day-threshold">
                  Missed days before alert
                </label>
                <select
                  id="missed-day-threshold"
                  value={data?.missed_day_threshold ?? 1}
                  disabled={!data || isSaving}
                  onChange={(event) => void changeAlertThreshold(Number(event.target.value))}
                  className="w-full rounded-lg border border-[#D4D0C7] bg-white px-3 py-2 text-sm font-medium text-[#181715] focus:border-[#181715] focus:outline-none focus:ring-1 focus:ring-[#181715] disabled:bg-[#FAF9F6]"
                >
                  {Array.from({ length: 30 }, (_, index) => index + 1).map((days) => (
                    <option key={days} value={days}>
                      {days} {days === 1 ? 'missed day' : 'consecutive missed days'}
                    </option>
                  ))}
                </select>

                {alerts && alerts.alerts.length > 0 && (
                  <div className="pt-2 border-t border-[#EDEAE2] space-y-2">
                    <button
                      type="button"
                      onClick={() => setShowAlertsList((prev) => !prev)}
                      aria-expanded={showAlertsList}
                      className="text-xs font-medium text-[#181715] underline underline-offset-2 hover:text-[#44403C]"
                    >
                      {showAlertsList
                        ? 'Hide recent alerts'
                        : `View recent alerts (${alerts.alerts.length})`}
                    </button>

                    {showAlertsList && (
                      <ul className="space-y-2 pt-1">
                        {alerts.alerts.slice(0, 5).map((alert) => (
                          <li
                            key={alert.id}
                            className="rounded-lg border border-[#EDEAE2] bg-[#FAF9F6] p-2.5 text-xs space-y-1"
                          >
                            <div className="flex items-start justify-between gap-2">
                              <span className="font-semibold text-[#181715]">{alert.title}</span>
                              {!alert.is_read && (
                                <button
                                  type="button"
                                  disabled={markingAlertId === alert.id}
                                  onClick={() => void handleMarkAlertRead(alert.id)}
                                  className="text-[11px] font-medium text-[#181715] underline shrink-0"
                                >
                                  Mark read
                                </button>
                              )}
                            </div>
                            <p className="text-[#44403C]">{alert.message}</p>
                          </li>
                        ))}
                      </ul>
                    )}
                  </div>
                )}
              </section>
            </aside>
          </section>
        </>
      )}
    </main>
  )
}
