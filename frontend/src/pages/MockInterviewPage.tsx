import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { motion, useReducedMotion } from 'framer-motion'
import {
  AlertCircle,
  ArrowRight,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  HelpCircle,
  Keyboard,
  Mic,
  MicOff,
  RefreshCw,
  ShieldCheck,
  Video,
  VideoOff,
  Volume2,
  VolumeX,
  Zap,
} from 'lucide-react'

import { GroundedSourcesSection } from '../components/common/GroundedSourcesSection'
import { ProgressRing } from '../components/ui/ProgressRing'
import { Skeleton } from '../components/ui/Skeleton'
import { describeApiError } from '../services/apiClient'
import * as interviewService from '../services/interview'
import * as profileService from '../services/profile'
import * as skillGapService from '../services/skillGap'
import type {
  InterviewQuestion,
  InterviewResponse,
  UserAnswer,
} from '../types'
import {
  formatInterviewModeLabel,
  splitActionsAndStrengths,
  type InterviewMode,
} from '../utils/interviewInsights'
import { formatResumeDate } from '../utils/resumeInsights'
import { formatExperienceLevel } from '../utils/roadmapInsights'
import { formatRoleTitle, normalizeSecondPerson } from '../utils/skillGapInsights'

const QUESTION_COUNTS = [2, 3, 4, 5] as const

function scoreBadgeStyle(score: number): string {
  if (score >= 75) return 'bg-[#F0FDF4] border-[#BBF7D0] text-[#166534]'
  return 'bg-[#FFFBEB] border-[#FDE68A] text-[#92400E]'
}

function formatCategoryLabel(cat: string): string {
  if (!cat) return 'General'
  return cat.charAt(0).toUpperCase() + cat.slice(1).toLowerCase()
}

export function MockInterviewPage() {
  const shouldReduceMotion = useReducedMotion()

  // ── Setup / Config State ──
  const [targetRole, setTargetRole] = useState('')
  const [experienceLevel, setExperienceLevel] = useState('student')
  const [questionCount, setQuestionCount] = useState<number>(3)
  const [focusSkills, setFocusSkills] = useState('')
  const [mode, setMode] = useState<InterviewMode>('video')

  // ── Session State ──
  const [isInitialLoading, setIsInitialLoading] = useState(true)
  const [isLoading, setIsLoading] = useState(false)
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [isImporting, setIsImporting] = useState(false)
  const [interview, setInterview] = useState<InterviewResponse | null>(null)
  const [answers, setAnswers] = useState<Record<string, string>>({})
  const [currentIdx, setCurrentIdx] = useState(0)
  const [error, setError] = useState<string | null>(null)
  const [importNotice, setImportNotice] = useState<string | null>(null)
  const [expandedHint, setExpandedHint] = useState<string | null>(null)
  const [expandedIdeals, setExpandedIdeals] = useState<Record<string, boolean>>({})

  // ── Media & Device Check State ──
  const videoRef = useRef<HTMLVideoElement>(null)
  const mediaStreamRef = useRef<MediaStream | null>(null)
  const [cameraOn, setCameraOn] = useState(false)
  const [micOn, setMicOn] = useState(false)
  const [deviceCheckStatus, setDeviceCheckStatus] = useState<{
    checked: boolean
    cameraOk: boolean
    micOk: boolean
    message: string
  } | null>(null)
  const [isCheckingDevices, setIsCheckingDevices] = useState(false)
  const [isListening, setIsListening] = useState(false)
  const [isSpeaking, setIsSpeaking] = useState(false)
  const recognitionRef = useRef<unknown>(null)

  // ── Initial Load (Previous Interview + Profile Prefill) ──
  const loadInitialData = useCallback(async () => {
    setIsInitialLoading(true)
    try {
      const [prevInterview, profile, gap] = await Promise.all([
        interviewService.fetchLatestInterview().catch(() => null),
        profileService.fetchProfile().catch(() => null),
        skillGapService.fetchLatestSkillGap().catch(() => null),
      ])

      if (profile) {
        if (profile.target_role) {
          setTargetRole((prev) => prev || formatRoleTitle(profile.target_role))
        }
        if (profile.experience_level) {
          setExperienceLevel(profile.experience_level)
        }
        if (profile.skills.length > 0) {
          setFocusSkills((prev) => prev || profile.skills.slice(0, 5).join(', '))
        }
      }

      if (gap) {
        const missing = [
          ...(gap.analysis.missing_technical_skills ?? []),
          ...(gap.analysis.missing_soft_skills ?? []),
        ].filter(Boolean)
        if (missing.length > 0) {
          setFocusSkills(missing.slice(0, 5).join(', '))
        }
        if (!profile?.target_role && gap.target_role) {
          setTargetRole((prev) => prev || formatRoleTitle(gap.target_role))
        }
      }

      if (prevInterview) {
        setInterview(prevInterview)
      }
    } finally {
      setIsInitialLoading(false)
    }
  }, [])

  useEffect(() => {
    loadInitialData()
  }, [loadInitialData])

  // ── Cleanup Media on Unmount ──
  useEffect(() => {
    return () => {
      mediaStreamRef.current?.getTracks().forEach((t) => t.stop())
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      ;(recognitionRef.current as any)?.abort?.()
      window.speechSynthesis?.cancel()
    }
  }, [])

  function stopAllMedia() {
    mediaStreamRef.current?.getTracks().forEach((t) => t.stop())
    mediaStreamRef.current = null
    if (videoRef.current) videoRef.current.srcObject = null
    setCameraOn(false)
    setMicOn(false)
  }

  // ── Device Check Before Live Interview ──
  async function handleDeviceCheck() {
    setIsCheckingDevices(true)
    setError(null)
    try {
      if (!navigator.mediaDevices?.getUserMedia) {
        setDeviceCheckStatus({
          checked: true,
          cameraOk: false,
          micOk: false,
          message:
            'Browser media APIs are unavailable here. Switch to Standard Text mode to continue.',
        })
        return
      }
      const constraints =
        mode === 'video' ? { video: true, audio: true } : { audio: true }
      const stream = await navigator.mediaDevices.getUserMedia(constraints)
      const hasVideo = stream.getVideoTracks().length > 0
      const hasAudio = stream.getAudioTracks().length > 0
      stream.getTracks().forEach((t) => t.stop())

      setDeviceCheckStatus({
        checked: true,
        cameraOk: mode === 'video' ? hasVideo : true,
        micOk: hasAudio,
        message:
          mode === 'video'
            ? 'Camera and microphone access verified.'
            : 'Microphone access verified.',
      })
    } catch {
      setDeviceCheckStatus({
        checked: true,
        cameraOk: false,
        micOk: false,
        message:
          'Permission denied or device unavailable. Check browser permissions or switch to Standard Text mode.',
      })
    } finally {
      setIsCheckingDevices(false)
    }
  }

  // ── Camera & Mic Controls During Session ──
  async function toggleCamera() {
    if (cameraOn) {
      mediaStreamRef.current?.getVideoTracks().forEach((t) => t.stop())
      if (videoRef.current) videoRef.current.srcObject = null
      setCameraOn(false)
      return
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: true,
        audio: micOn,
      })
      mediaStreamRef.current = stream
      if (videoRef.current) {
        videoRef.current.srcObject = stream
        videoRef.current.play()
      }
      setCameraOn(true)
    } catch {
      setError(
        'Camera access was denied. You can continue answering in text or grant camera permission in your browser.'
      )
    }
  }

  async function toggleMic() {
    if (micOn) {
      mediaStreamRef.current?.getAudioTracks().forEach((t) => {
        t.enabled = false
      })
      setMicOn(false)
      return
    }
    try {
      if (!mediaStreamRef.current) {
        const stream = await navigator.mediaDevices.getUserMedia({ audio: true })
        mediaStreamRef.current = stream
      } else {
        const audioTracks = mediaStreamRef.current.getAudioTracks()
        if (audioTracks.length > 0) {
          audioTracks.forEach((t) => {
            t.enabled = true
          })
        } else {
          const stream = await navigator.mediaDevices.getUserMedia({ audio: true })
          stream.getAudioTracks().forEach((t) => mediaStreamRef.current?.addTrack(t))
        }
      }
      setMicOn(true)
    } catch {
      setError('Microphone access was denied. Please check browser permissions or type your response.')
    }
  }

  function speakQuestion(text: string) {
    if (!('speechSynthesis' in window)) return
    if (isSpeaking) {
      window.speechSynthesis.cancel()
      setIsSpeaking(false)
      return
    }
    const utter = new SpeechSynthesisUtterance(text)
    utter.rate = 0.95
    utter.onend = () => setIsSpeaking(false)
    utter.onerror = () => setIsSpeaking(false)
    setIsSpeaking(true)
    window.speechSynthesis.speak(utter)
  }

  function toggleSpeechRecognition(questionId: string) {
    const SpeechRecognitionAPI =
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition

    if (!SpeechRecognitionAPI) {
      setError('Voice dictation is not supported in this browser. Please type your response.')
      return
    }

    if (isListening) {
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      ;(recognitionRef.current as any)?.stop()
      setIsListening(false)
      return
    }

    try {
      const rec = new SpeechRecognitionAPI()
      rec.continuous = true
      rec.interimResults = true
      rec.lang = 'en-US'

      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      rec.onresult = (event: any) => {
        let final = ''
        for (let i = event.resultIndex; i < event.results.length; ++i) {
          if (event.results[i].isFinal) {
            final += event.results[i][0].transcript + ' '
          }
        }
        if (final) {
          setAnswers((prev) => ({
            ...prev,
            [questionId]: (prev[questionId] ? prev[questionId] + ' ' : '') + final.trim(),
          }))
        }
      }

      rec.onerror = () => setIsListening(false)
      rec.onend = () => setIsListening(false)

      recognitionRef.current = rec
      rec.start()
      setIsListening(true)
    } catch {
      setError('Could not initialize voice dictation.')
    }
  }

  async function handleImportContext() {
    setIsImporting(true)
    setError(null)
    setImportNotice(null)
    try {
      const [profile, gap] = await Promise.all([
        profileService.fetchProfile().catch(() => null),
        skillGapService.fetchLatestSkillGap().catch(() => null),
      ])

      if (profile) {
        const normalized = profile.target_role ? formatRoleTitle(profile.target_role) : ''
        if (normalized) setTargetRole(normalized)
        setExperienceLevel(profile.experience_level || 'student')
        if (profile.skills.length > 0) {
          setFocusSkills(profile.skills.slice(0, 5).join(', '))
        }
        setImportNotice(`Synced from profile (${normalized || 'General'})`)
      }

      if (gap) {
        const missing = [
          ...gap.analysis.missing_technical_skills,
          ...gap.analysis.missing_soft_skills,
        ]
        if (missing.length > 0) {
          setFocusSkills(missing.slice(0, 5).join(', '))
          setImportNotice((prev) =>
            prev ? `${prev} and Skill Gap` : 'Synced focus skills from Skill Gap'
          )
        }
      }
    } catch (err) {
      setError(describeApiError(err).message)
    } finally {
      setIsImporting(false)
    }
  }

  async function startSessionWithParams(params: {
    role: string
    level: string
    count: number
    skills: string[]
  }) {
    setIsLoading(true)
    setError(null)
    setImportNotice(null)

    try {
      const res = await interviewService.startInterview({
        target_role: formatRoleTitle(params.role),
        experience_level: params.level,
        question_count: params.count,
        focus_skills: params.skills,
      })

      setInterview(res)
      setCurrentIdx(0)
      setAnswers({})
      setExpandedHint(null)
      setExpandedIdeals({})

      if (mode === 'video') {
        void toggleCamera()
      }
    } catch (err) {
      setError(describeApiError(err).message)
    } finally {
      setIsLoading(false)
    }
  }

  async function handleStartInterview() {
    if (!targetRole.trim()) {
      setError('Add a target role to start.')
      return
    }
    const skillsList = focusSkills
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean)

    await startSessionWithParams({
      role: targetRole,
      level: experienceLevel,
      count: questionCount,
      skills: skillsList,
    })
  }

  async function handlePracticeAgain() {
    if (!interview) return
    const roleToUse = interview.target_role || targetRole
    const levelToUse = interview.experience_level || experienceLevel
    const countToUse = interview.questions.length || questionCount
    const skillsList = focusSkills
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean)

    setTargetRole(formatRoleTitle(roleToUse))
    setExperienceLevel(levelToUse)
    setQuestionCount(countToUse)

    await startSessionWithParams({
      role: roleToUse,
      level: levelToUse,
      count: countToUse,
      skills: skillsList,
    })
  }

  async function handleSubmitInterview() {
    if (!interview) return
    setIsSubmitting(true)
    setError(null)

    const payloadAnswers: UserAnswer[] = interview.questions.map((q) => ({
      question_id: q.id,
      answer: answers[q.id]?.trim() || '',
    }))

    try {
      const evaluated = await interviewService.submitInterview(interview.id, {
        answers: payloadAnswers,
      })
      setInterview(evaluated)
      stopAllMedia()
    } catch (err) {
      setError(describeApiError(err).message)
    } finally {
      setIsSubmitting(false)
    }
  }

  const questions = interview?.questions || []
  const currentQ: InterviewQuestion | undefined = questions[currentIdx]
  const isEvaluated =
    Boolean(interview?.feedback) ||
    interview?.status === 'completed' ||
    interview?.status === 'evaluated'

  const sessionInsights = useMemo(() => {
    if (!interview?.feedback) return null
    return splitActionsAndStrengths(
      interview.feedback.recommended_actions ?? [],
      interview.feedback.evaluations ?? []
    )
  }, [interview])

  return (
    <div className="mx-auto w-full max-w-4xl px-4 sm:px-6 lg:px-8 py-6 sm:py-8 space-y-6">
      {/* ── Page Header ─────────────────────────────────────────────────── */}
      <header className="pb-4 border-b border-[#E3E0D8] flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-[#181715]">Mock interview</h1>
          <p className="mt-1 text-sm text-[#57534E] max-w-2xl">
            Practice role-specific technical and behavioral questions with structured feedback.
          </p>
        </div>

        {interview && (
          <button
            type="button"
            onClick={() => {
              stopAllMedia()
              setInterview(null)
              setCurrentIdx(0)
              setAnswers({})
              setError(null)
            }}
            className="inline-flex items-center gap-1.5 rounded-lg border border-[#D4D0C7] bg-white px-3.5 py-2 text-xs font-medium text-[#181715] hover:bg-[#FAF9F6] transition-colors self-start sm:self-auto shrink-0"
          >
            <RefreshCw className="h-3.5 w-3.5 text-[#57534E]" />
            <span>New session</span>
          </button>
        )}
      </header>

      {/* ── Initial Loading Skeleton ────────────────────────────────────── */}
      {isInitialLoading && (
        <div className="space-y-4" aria-busy="true" aria-label="Loading mock interview">
          <div className="bg-white rounded-xl border border-[#E3E0D8] p-6 space-y-3">
            <Skeleton className="h-5 w-40" />
            <Skeleton className="h-28 w-full rounded-lg" />
          </div>
        </div>
      )}

      {/* ── Setup Lobby (when no active session) ────────────────────────── */}
      {!isInitialLoading && !interview && (
        <section
          aria-label="Interview setup"
          className="bg-white rounded-xl border border-[#E3E0D8] p-5 sm:p-6 shadow-card space-y-5"
        >
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4 border-b border-[#EDEAE2]">
            <div>
              <h2 className="text-sm font-semibold text-[#181715]">Configure session</h2>
              <p className="text-xs text-[#57534E]">
                Confirm your target role, experience level, question count, and practice mode.
              </p>
            </div>

            <button
              type="button"
              onClick={handleImportContext}
              disabled={isImporting}
              className="inline-flex items-center gap-1.5 rounded-lg border border-[#D4D0C7] bg-white px-3 py-1.5 text-xs font-medium text-[#181715] hover:bg-[#FAF9F6] disabled:opacity-50 transition-colors self-start sm:self-auto shrink-0"
            >
              <Zap className="h-3.5 w-3.5 text-[#57534E]" />
              <span>{isImporting ? 'Syncing…' : 'Sync from Profile & Skill Gap'}</span>
            </button>
          </div>

          {importNotice && (
            <div className="flex items-center gap-2 rounded-lg bg-[#F0FDF4] border border-[#BBF7D0] px-3.5 py-2.5 text-xs text-[#166534]">
              <CheckCircle2 className="h-4 w-4 text-[#15803D] shrink-0" />
              <span>{importNotice}</span>
            </div>
          )}

          <div className="grid gap-4 md:grid-cols-2">
            <div>
              <label
                htmlFor="interview-role-input"
                className="block text-xs font-medium text-[#181715] mb-1.5"
              >
                Target role
              </label>
              <input
                id="interview-role-input"
                type="text"
                value={targetRole}
                onChange={(e) => setTargetRole(e.target.value)}
                placeholder="e.g. AI Engineer, Backend Engineer"
                className="w-full rounded-lg border border-[#D4D0C7] bg-white px-3 py-2 text-sm text-[#181715] placeholder:text-[#78716C] focus:border-[#181715] focus:outline-none focus:ring-1 focus:ring-[#181715] transition-colors"
              />
            </div>

            <div>
              <label
                htmlFor="interview-level-select"
                className="block text-xs font-medium text-[#181715] mb-1.5"
              >
                Experience level
              </label>
              <select
                id="interview-level-select"
                value={experienceLevel}
                onChange={(e) => setExperienceLevel(e.target.value)}
                className="w-full rounded-lg border border-[#D4D0C7] bg-white px-3 py-2 text-sm text-[#181715] focus:border-[#181715] focus:outline-none focus:ring-1 focus:ring-[#181715] transition-colors"
              >
                <option value="student">Student</option>
                <option value="fresh-graduate">Fresh graduate (0–1 yrs)</option>
                <option value="early-career">Early career (1–3 yrs)</option>
                <option value="mid-level">Mid-level (3–5 yrs)</option>
                <option value="senior">Senior (5+ yrs)</option>
              </select>
            </div>

            <div>
              <label
                htmlFor="interview-skills-input"
                className="block text-xs font-medium text-[#181715] mb-1.5"
              >
                Focus skills or topics (optional)
              </label>
              <input
                id="interview-skills-input"
                type="text"
                value={focusSkills}
                onChange={(e) => setFocusSkills(e.target.value)}
                placeholder="e.g. Python, FastAPI, System Design"
                className="w-full rounded-lg border border-[#D4D0C7] bg-white px-3 py-2 text-sm text-[#181715] placeholder:text-[#78716C] focus:border-[#181715] focus:outline-none focus:ring-1 focus:ring-[#181715] transition-colors"
              />
            </div>

            {/* Question Count Buttons: 2, 3, 4, 5 */}
            <div>
              <span className="block text-xs font-medium text-[#181715] mb-1.5">
                Number of questions
              </span>
              <div className="grid grid-cols-4 gap-2" role="group" aria-label="Number of questions">
                {QUESTION_COUNTS.map((count) => {
                  const selected = questionCount === count
                  return (
                    <button
                      key={count}
                      type="button"
                      aria-pressed={selected}
                      onClick={() => setQuestionCount(count)}
                      className={`rounded-lg border py-2 text-sm font-mono tabular-nums font-semibold transition-colors ${
                        selected
                          ? 'border-[#181715] bg-[#181715] text-white'
                          : 'border-[#D4D0C7] bg-white text-[#181715] hover:bg-[#FAF9F6]'
                      }`}
                    >
                      {count}
                    </button>
                  )
                })}
              </div>
            </div>
          </div>

          {/* Mode Selection */}
          <div className="space-y-2">
            <span className="block text-xs font-medium text-[#181715]">Interview mode</span>
            <div className="grid gap-3 sm:grid-cols-3">
              {[
                {
                  id: 'video',
                  label: 'Video & Voice',
                  desc: 'Local camera preview with voice dictation and audio playback',
                  icon: Video,
                },
                {
                  id: 'voice',
                  label: 'Voice Only',
                  desc: 'Audio question playback with microphone dictation',
                  icon: Mic,
                },
                {
                  id: 'text',
                  label: 'Standard Text',
                  desc: 'Type your answers directly with structured AI feedback',
                  icon: Keyboard,
                },
              ].map((m) => {
                const Icon = m.icon
                const isSelected = mode === m.id
                return (
                  <button
                    key={m.id}
                    type="button"
                    aria-pressed={isSelected}
                    onClick={() => {
                      setMode(m.id as InterviewMode)
                      setDeviceCheckStatus(null)
                    }}
                    className={`flex flex-col items-start rounded-xl border p-3.5 text-left transition-colors ${
                      isSelected
                        ? 'border-[#181715] bg-[#FAF9F6]'
                        : 'border-[#E3E0D8] bg-white hover:bg-[#FAF9F6]'
                    }`}
                  >
                    <Icon
                      className={`h-4 w-4 mb-2 ${
                        isSelected ? 'text-[#181715]' : 'text-[#57534E]'
                      }`}
                    />
                    <span className="text-xs font-semibold text-[#181715]">{m.label}</span>
                    <span className="text-xs text-[#57534E] mt-0.5 leading-snug">{m.desc}</span>
                  </button>
                )
              })}
            </div>
          </div>

          {/* Camera & Microphone Transparency + Device Check */}
          {(mode === 'video' || mode === 'voice') && (
            <div className="rounded-xl border border-[#E3E0D8] bg-[#FAF9F6] p-4 space-y-3">
              <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
                <div className="flex items-start gap-2.5">
                  <ShieldCheck className="h-4 w-4 text-[#181715] shrink-0 mt-0.5" />
                  <div className="space-y-1 text-xs text-[#44403C]">
                    <p className="font-semibold text-[#181715]">
                      Camera & microphone transparency
                    </p>
                    <ul className="space-y-1 leading-relaxed">
                      <li>
                        <strong className="text-[#181715]">Why requested:</strong>{' '}
                        {mode === 'video'
                          ? 'Displays a local camera preview for realistic practice and uses your microphone for browser voice dictation.'
                          : 'Uses your microphone for browser voice dictation.'}
                      </li>
                      <li>
                        <strong className="text-[#181715]">Recording:</strong> Audio and video are not recorded or uploaded.
                      </li>
                      <li>
                        <strong className="text-[#181715]">Stored & evaluated:</strong> Only your text answers (typed or dictated), questions, and evaluation feedback are saved and evaluated.
                      </li>
                    </ul>
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={handleDeviceCheck}
                    disabled={isCheckingDevices}
                    className="rounded-lg border border-[#D4D0C7] bg-white px-3 py-1.5 text-xs font-medium text-[#181715] hover:bg-[#F5F3EE] disabled:opacity-50 transition-colors"
                  >
                    {isCheckingDevices
                      ? 'Checking…'
                      : mode === 'video'
                      ? 'Check camera & mic'
                      : 'Check microphone'}
                  </button>
                  <button
                    type="button"
                    onClick={() => setMode('text')}
                    className="rounded-lg px-2.5 py-1.5 text-xs font-medium text-[#57534E] underline underline-offset-2 hover:text-[#181715]"
                  >
                    Switch to text mode
                  </button>
                </div>
              </div>

              {deviceCheckStatus && (
                <p
                  role="status"
                  className={`text-xs font-medium rounded-lg px-3 py-2 border ${
                    deviceCheckStatus.micOk && deviceCheckStatus.cameraOk
                      ? 'bg-[#F0FDF4] border-[#BBF7D0] text-[#166534]'
                      : 'bg-[#FFFBEB] border-[#FDE68A] text-[#92400E]'
                  }`}
                >
                  {deviceCheckStatus.message}
                </p>
              )}
            </div>
          )}

          {error && <ErrorBanner message={error} />}

          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-3 border-t border-[#EDEAE2]">
            <p className="text-xs text-[#57534E]">
              {!targetRole.trim()
                ? 'Add a target role to start'
                : 'Questions are tailored to your role, experience level, and focus skills.'}
            </p>

            <button
              type="button"
              onClick={handleStartInterview}
              disabled={isLoading || !targetRole.trim()}
              className="w-full sm:w-auto inline-flex items-center justify-center gap-2 rounded-lg bg-[#181715] px-4 py-2.5 text-xs font-semibold text-white shadow-xs hover:bg-[#292524] disabled:opacity-45 disabled:pointer-events-none transition-colors shrink-0"
            >
              {isLoading ? (
                <>
                  <RefreshCw className="h-3.5 w-3.5 animate-spin" />
                  <span>Preparing questions…</span>
                </>
              ) : (
                <>
                  <span>Start interview</span>
                  <ArrowRight className="h-3.5 w-3.5" />
                </>
              )}
            </button>
          </div>
        </section>
      )}

      {/* ── Active Session (In Progress) ────────────────────────────────── */}
      {!isInitialLoading && interview && !isEvaluated && currentQ && (
        <div className="space-y-5">
          {/* Compact Active Session Header */}
          <div className="bg-white rounded-xl border border-[#E3E0D8] px-5 py-3.5 shadow-card flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-2 text-xs">
              <span className="text-sm font-semibold text-[#181715]">
                {formatRoleTitle(interview.target_role)}
              </span>
              <span className="text-[#78716C]" aria-hidden="true">·</span>
              <span className="text-[#57534E]">
                {formatExperienceLevel(interview.experience_level) || 'Student'}
              </span>
              <span className="text-[#78716C]" aria-hidden="true">·</span>
              <span className="font-mono tabular-nums text-[#44403C]">
                Question {currentIdx + 1} of {questions.length}
              </span>
            </div>

            <div className="flex items-center gap-1.5">
              {questions.map((q, idx) => (
                <button
                  key={q.id}
                  type="button"
                  onClick={() => setCurrentIdx(idx)}
                  aria-label={`Question ${idx + 1}`}
                  className={`h-7 w-7 rounded-md font-mono tabular-nums font-semibold text-xs transition-colors ${
                    currentIdx === idx
                      ? 'bg-[#181715] text-white'
                      : answers[q.id]?.trim()
                      ? 'bg-[#F0FDF4] text-[#166534] border border-[#BBF7D0]'
                      : 'bg-[#FAF9F6] text-[#57534E] border border-[#E3E0D8] hover:text-[#181715]'
                  }`}
                >
                  {idx + 1}
                </button>
              ))}
            </div>
          </div>

          {error && <ErrorBanner message={error} />}

          <div
            className={`grid gap-6 items-start ${
              mode === 'text' ? 'grid-cols-1' : 'lg:grid-cols-12'
            }`}
          >
            {mode !== 'text' && (
              <div className="lg:col-span-5 space-y-3">
                {mode === 'video' && (
                  <div className="relative overflow-hidden rounded-xl border border-[#181715] bg-[#181715] aspect-video flex items-center justify-center">
                    <video
                      ref={videoRef}
                      autoPlay
                      playsInline
                      muted
                      className={`h-full w-full object-cover ${cameraOn ? 'block' : 'hidden'}`}
                    />

                    {!cameraOn && (
                      <div className="flex flex-col items-center justify-center text-[#A8A29E] space-y-1.5 p-4 text-center">
                        <VideoOff className="h-5 w-5" />
                        <p className="text-xs font-medium text-white">Camera preview off</p>
                        <p className="text-[11px] text-[#A8A29E]">
                          Local preview only — video is not recorded.
                        </p>
                      </div>
                    )}

                    {cameraOn && (
                      <div className="absolute top-2.5 left-2.5 rounded bg-[#181715]/80 px-2 py-0.5 text-[11px] font-medium text-white">
                        Local preview
                      </div>
                    )}
                  </div>
                )}

                <div className="flex items-center justify-center gap-2 rounded-xl border border-[#E3E0D8] bg-white p-2.5 shadow-card">
                  {mode === 'video' && (
                    <button
                      type="button"
                      onClick={toggleCamera}
                      className={`flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-medium border transition-colors ${
                        cameraOn
                          ? 'bg-[#181715] text-white border-[#181715]'
                          : 'bg-white text-[#181715] border-[#D4D0C7] hover:bg-[#FAF9F6]'
                      }`}
                    >
                      {cameraOn ? <Video className="h-3.5 w-3.5" /> : <VideoOff className="h-3.5 w-3.5" />}
                      <span>{cameraOn ? 'Stop camera' : 'Start camera'}</span>
                    </button>
                  )}

                  <button
                    type="button"
                    onClick={toggleMic}
                    className={`flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-medium border transition-colors ${
                      micOn
                        ? 'bg-[#181715] text-white border-[#181715]'
                        : 'bg-white text-[#181715] border-[#D4D0C7] hover:bg-[#FAF9F6]'
                    }`}
                  >
                    {micOn ? <Mic className="h-3.5 w-3.5" /> : <MicOff className="h-3.5 w-3.5" />}
                    <span>{micOn ? 'Mute mic' : 'Enable mic'}</span>
                  </button>
                </div>
              </div>
            )}

            <div className={mode === 'text' ? '' : 'lg:col-span-7'}>
              <div className="bg-white rounded-xl border border-[#E3E0D8] p-5 sm:p-6 shadow-card space-y-4">
                <div className="flex items-center justify-between gap-2">
                  <span className="rounded-md bg-[#FAF9F6] border border-[#E3E0D8] px-2.5 py-0.5 text-xs font-medium text-[#44403C]">
                    {formatCategoryLabel(currentQ.category)}
                  </span>

                  {mode !== 'text' && (
                    <button
                      type="button"
                      onClick={() => speakQuestion(currentQ.question)}
                      className="inline-flex items-center gap-1.5 rounded-lg border border-[#D4D0C7] bg-white px-2.5 py-1 text-xs font-medium text-[#181715] hover:bg-[#FAF9F6] transition-colors"
                    >
                      {isSpeaking ? (
                        <VolumeX className="h-3.5 w-3.5" />
                      ) : (
                        <Volume2 className="h-3.5 w-3.5" />
                      )}
                      <span>{isSpeaking ? 'Stop audio' : 'Read aloud'}</span>
                    </button>
                  )}
                </div>

                <h2 className="text-base font-semibold text-[#181715] leading-snug">
                  {currentQ.question}
                </h2>

                {currentQ.hint && (
                  <div className="rounded-lg border border-[#E3E0D8] bg-[#FAF9F6] p-3">
                    <button
                      type="button"
                      onClick={() =>
                        setExpandedHint(expandedHint === currentQ.id ? null : currentQ.id)
                      }
                      aria-expanded={expandedHint === currentQ.id}
                      className="flex items-center justify-between w-full text-left text-xs font-semibold text-[#181715]"
                    >
                      <span className="flex items-center gap-1.5">
                        <HelpCircle className="h-3.5 w-3.5 text-[#57534E]" />
                        <span>Answer guidance</span>
                      </span>
                      {expandedHint === currentQ.id ? (
                        <ChevronUp className="h-3.5 w-3.5 text-[#57534E]" />
                      ) : (
                        <ChevronDown className="h-3.5 w-3.5 text-[#57534E]" />
                      )}
                    </button>

                    {expandedHint === currentQ.id && (
                      <p className="mt-2 pt-2 border-t border-[#EDEAE2] text-xs text-[#44403C] leading-relaxed">
                        {normalizeSecondPerson(currentQ.hint)}
                      </p>
                    )}
                  </div>
                )}

                <div className="space-y-1.5">
                  <div className="flex items-center justify-between">
                    <label
                      htmlFor="interview-answer-input"
                      className="text-xs font-medium text-[#181715]"
                    >
                      Your response
                    </label>
                    {mode !== 'text' && (
                      <button
                        type="button"
                        onClick={() => toggleSpeechRecognition(currentQ.id)}
                        className={`inline-flex items-center gap-1 rounded-md border px-2.5 py-1 text-xs font-medium transition-colors ${
                          isListening
                            ? 'bg-[#FFFBEB] border-[#FDE68A] text-[#92400E]'
                            : 'bg-white border-[#D4D0C7] text-[#181715] hover:bg-[#FAF9F6]'
                        }`}
                      >
                        <Mic className="h-3 w-3" />
                        <span>{isListening ? 'Listening…' : 'Dictate with voice'}</span>
                      </button>
                    )}
                  </div>

                  <textarea
                    id="interview-answer-input"
                    rows={6}
                    value={answers[currentQ.id] || ''}
                    onChange={(e) =>
                      setAnswers((prev) => ({ ...prev, [currentQ.id]: e.target.value }))
                    }
                    placeholder="Type your response here..."
                    className="w-full rounded-lg border border-[#D4D0C7] bg-white p-3 text-sm text-[#181715] placeholder:text-[#78716C] focus:border-[#181715] focus:outline-none focus:ring-1 focus:ring-[#181715] transition-colors leading-relaxed"
                  />

                  <div className="flex justify-between text-xs text-[#57534E]">
                    <span className="font-mono tabular-nums">
                      {(answers[currentQ.id] || '').trim().split(/\s+/).filter(Boolean).length}{' '}
                      words
                    </span>
                    <span>Evaluated on clarity, depth, and technical accuracy</span>
                  </div>
                </div>

                <div className="flex items-center justify-between pt-3 border-t border-[#EDEAE2]">
                  <button
                    type="button"
                    disabled={currentIdx === 0}
                    onClick={() => setCurrentIdx((prev) => Math.max(0, prev - 1))}
                    className="rounded-lg border border-[#D4D0C7] bg-white px-3.5 py-2 text-xs font-medium text-[#181715] hover:bg-[#FAF9F6] disabled:opacity-40 transition-colors"
                  >
                    Previous
                  </button>

                  {currentIdx < questions.length - 1 ? (
                    <button
                      type="button"
                      onClick={() => setCurrentIdx((prev) => Math.min(questions.length - 1, prev + 1))}
                      className="inline-flex items-center gap-1.5 rounded-lg bg-[#181715] px-4 py-2 text-xs font-semibold text-white hover:bg-[#292524] transition-colors"
                    >
                      <span>Next question</span>
                      <ArrowRight className="h-3.5 w-3.5" />
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={handleSubmitInterview}
                      disabled={isSubmitting}
                      className="inline-flex items-center gap-1.5 rounded-lg bg-[#181715] px-4 py-2 text-xs font-semibold text-white hover:bg-[#292524] disabled:opacity-50 transition-colors"
                    >
                      {isSubmitting ? (
                        <>
                          <RefreshCw className="h-3.5 w-3.5 animate-spin" />
                          <span>Evaluating…</span>
                        </>
                      ) : (
                        <>
                          <CheckCircle2 className="h-3.5 w-3.5" />
                          <span>Submit for evaluation</span>
                        </>
                      )}
                    </button>
                  )}
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ── Results Page (1. Summary -> 2. Next actions -> 3. Questions -> 4. Strengths & Improvements -> 5. Sources) ── */}
      {!isInitialLoading && interview && isEvaluated && interview.feedback && sessionInsights && (
        <motion.div
          initial={shouldReduceMotion ? false : { opacity: 0, y: 6 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.25, ease: [0.16, 1, 0.3, 1] }}
          className="space-y-6"
        >
          {/* 1. Session Summary & Score (Single Compact Card) */}
          <section
            aria-label="Session summary"
            className="bg-white rounded-xl border border-[#E3E0D8] p-5 sm:p-6 shadow-card space-y-4"
          >
            <div className="flex flex-col sm:flex-row sm:items-center gap-5">
              <div className="flex items-center gap-4">
                <ProgressRing
                  value={interview.feedback.overall_score}
                  size={84}
                  strokeWidth={7}
                  variant={interview.feedback.overall_score >= 75 ? 'success' : 'warning'}
                  showValue={false}
                  label={`Session score ${interview.feedback.overall_score} out of 100`}
                />
                <div>
                  <p className="text-xs font-medium text-[#57534E]">Session score</p>
                  <p className="text-2xl sm:text-3xl font-bold tracking-tight text-[#181715] font-mono tabular-nums whitespace-nowrap">
                    {interview.feedback.overall_score}/100{' '}
                    <span className="text-sm font-sans font-medium text-[#57534E]">
                      in this session
                    </span>
                  </p>
                </div>
              </div>

              <div className="sm:border-l sm:border-[#EDEAE2] sm:pl-5 space-y-1 flex-1">
                <h2 className="text-base font-semibold text-[#181715]">
                  {formatRoleTitle(interview.target_role)}
                </h2>
                <p className="text-xs text-[#57534E] flex flex-wrap items-center gap-x-2 gap-y-1">
                  <span>{formatExperienceLevel(interview.experience_level) || 'Student'}</span>
                  <span aria-hidden="true">·</span>
                  <span className="font-mono tabular-nums">{questions.length} questions</span>
                  <span aria-hidden="true">·</span>
                  <span>{formatInterviewModeLabel(mode)}</span>
                  <span aria-hidden="true">·</span>
                  <span className="font-mono tabular-nums">
                    {formatResumeDate(interview.completed_at || interview.created_at)}
                  </span>
                </p>
              </div>
            </div>

            {interview.feedback.summary && (
              <p className="text-sm text-[#44403C] leading-relaxed pt-4 border-t border-[#EDEAE2]">
                {normalizeSecondPerson(interview.feedback.summary)}
              </p>
            )}
          </section>

          {/* 2. Next Actions (Above Sources, with "Practice this again") */}
          <section
            aria-label="Next actions"
            className="bg-white rounded-xl border border-[#E3E0D8] p-5 sm:p-6 shadow-card space-y-4"
          >
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <h2 className="text-base font-semibold text-[#181715]">Next actions</h2>
                <p className="text-xs text-[#57534E]">
                  Focus on these concrete steps before running another practice round.
                </p>
              </div>

              <button
                type="button"
                onClick={handlePracticeAgain}
                disabled={isLoading}
                className="inline-flex items-center justify-center gap-2 rounded-lg bg-[#181715] px-4 py-2 text-xs font-semibold text-white shadow-xs hover:bg-[#292524] disabled:opacity-50 transition-colors self-start sm:self-auto shrink-0"
              >
                <RefreshCw className={`h-3.5 w-3.5 ${isLoading ? 'animate-spin' : ''}`} />
                <span>{isLoading ? 'Preparing…' : 'Practice this again'}</span>
              </button>
            </div>

            {sessionInsights.actions.length > 0 ? (
              <ul className="space-y-2 pt-2 border-t border-[#EDEAE2]">
                {sessionInsights.actions.map((act, idx) => (
                  <li key={idx} className="flex items-start gap-2.5 text-sm text-[#44403C]">
                    <span className="mt-2 h-1.5 w-1.5 rounded-full bg-[#181715] shrink-0" />
                    <span>{act}</span>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="text-xs text-[#57534E] pt-2 border-t border-[#EDEAE2]">
                Review the question-by-question notes below and practice another round to reinforce these topics.
              </p>
            )}
          </section>

          {/* 3. Question-by-Question Feedback */}
          <section aria-label="Question feedback" className="space-y-4">
            <h2 className="text-base font-semibold text-[#181715]">Question-by-question feedback</h2>

            {interview.feedback.evaluations.map((qEval, idx) => {
              const matchingQ = interview.questions.find((q) => q.id === qEval.question_id)
              const submittedAnswer =
                (matchingQ && answers[matchingQ.id]?.trim()) ||
                interview.answers?.find((a) => a.question_id === qEval.question_id)?.answer?.trim() ||
                ''
              const isIdealOpen = Boolean(expandedIdeals[qEval.question_id])

              return (
                <article
                  key={qEval.question_id}
                  className="bg-white rounded-xl border border-[#E3E0D8] p-5 sm:p-6 shadow-card space-y-4"
                >
                  {/* 1) Question */}
                  <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-2">
                    <div className="flex items-start gap-2.5 min-w-0">
                      <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-md bg-[#FAF9F6] border border-[#E3E0D8] text-xs font-semibold font-mono tabular-nums text-[#181715]">
                        {idx + 1}
                      </span>
                      <div className="space-y-1 min-w-0">
                        {matchingQ?.category && (
                          <span className="inline-block rounded bg-[#FAF9F6] border border-[#E3E0D8] px-2 py-0.5 text-[11px] font-medium text-[#57534E]">
                            {formatCategoryLabel(matchingQ.category)}
                          </span>
                        )}
                        <h3 className="text-sm font-semibold text-[#181715] leading-snug">
                          {matchingQ?.question || `Question ${idx + 1}`}
                        </h3>
                      </div>
                    </div>

                    {/* 3) Evaluation and score (one line) */}
                    <span
                      className={`inline-flex items-center rounded-md border px-2.5 py-1 text-xs font-semibold font-mono tabular-nums whitespace-nowrap self-start shrink-0 ${scoreBadgeStyle(
                        qEval.score
                      )}`}
                    >
                      {qEval.score}/100
                    </span>
                  </div>

                  {/* 2) Your answer (prominent and readable) */}
                  <div className="rounded-lg bg-[#FAF9F6] border border-[#E3E0D8] p-3.5 space-y-1">
                    <p className="text-xs font-semibold text-[#181715]">Your answer</p>
                    <p className="text-sm text-[#181715] leading-relaxed">
                      {submittedAnswer || 'No answer was submitted for this question.'}
                    </p>
                  </div>

                  {/* 4) Strengths & 5) Improvements (Amber for improvements) */}
                  <div className="grid gap-3 sm:grid-cols-2">
                    {qEval.strengths.length > 0 && (
                      <div className="rounded-lg border border-[#BBF7D0] bg-[#F0FDF4]/60 p-3.5 space-y-1.5">
                        <p className="text-xs font-semibold text-[#166534]">Strengths</p>
                        <ul className="space-y-1 text-xs text-[#181715] leading-relaxed">
                          {qEval.strengths.map((s, i) => (
                            <li key={i} className="flex items-start gap-2">
                              <span className="mt-1.5 h-1.5 w-1.5 rounded-full bg-[#15803D] shrink-0" />
                              <span>{normalizeSecondPerson(s)}</span>
                            </li>
                          ))}
                        </ul>
                      </div>
                    )}

                    {qEval.improvements.length > 0 && (
                      <div className="rounded-lg border border-[#FDE68A] bg-[#FFFBEB]/80 p-3.5 space-y-1.5">
                        <p className="text-xs font-semibold text-[#92400E]">Improvements</p>
                        <ul className="space-y-1 text-xs text-[#181715] leading-relaxed">
                          {qEval.improvements.map((imp, i) => (
                            <li key={i} className="flex items-start gap-2">
                              <span className="mt-1.5 h-1.5 w-1.5 rounded-full bg-[#B45309] shrink-0" />
                              <span>{normalizeSecondPerson(imp)}</span>
                            </li>
                          ))}
                        </ul>
                      </div>
                    )}
                  </div>

                  {/* 6) Ideal answer outline (collapsed by default) */}
                  {qEval.ideal_answer && (
                    <div className="rounded-lg border border-[#E3E0D8] bg-[#FAF9F6] overflow-hidden">
                      <button
                        type="button"
                        aria-expanded={isIdealOpen}
                        onClick={() =>
                          setExpandedIdeals((prev) => ({
                            ...prev,
                            [qEval.question_id]: !prev[qEval.question_id],
                          }))
                        }
                        className="w-full px-3.5 py-2.5 flex items-center justify-between text-left text-xs font-semibold text-[#181715] hover:bg-[#F5F3EE] transition-colors"
                      >
                        <span>Ideal answer outline</span>
                        {isIdealOpen ? (
                          <ChevronUp className="h-3.5 w-3.5 text-[#57534E]" />
                        ) : (
                          <ChevronDown className="h-3.5 w-3.5 text-[#57534E]" />
                        )}
                      </button>

                      {isIdealOpen && (
                        <div className="px-3.5 pb-3.5 pt-2 border-t border-[#EDEAE2] text-xs text-[#44403C] leading-relaxed">
                          {normalizeSecondPerson(qEval.ideal_answer)}
                        </div>
                      )}
                    </div>
                  )}
                </article>
              )
            })}
          </section>

          {/* 4. Session Strengths & Improvements Summary */}
          {(sessionInsights.strengths.length > 0 || sessionInsights.improvements.length > 0) && (
            <section
              aria-label="Strengths and improvements"
              className="grid gap-4 md:grid-cols-2"
            >
              {sessionInsights.strengths.length > 0 && (
                <div className="bg-white rounded-xl border border-[#E3E0D8] p-5 shadow-card space-y-2.5">
                  <h2 className="text-sm font-semibold text-[#181715]">Session strengths</h2>
                  <ul className="space-y-2 text-xs text-[#44403C] leading-relaxed">
                    {sessionInsights.strengths.map((item, idx) => (
                      <li key={idx} className="flex items-start gap-2">
                        <CheckCircle2 className="h-3.5 w-3.5 text-[#15803D] shrink-0 mt-0.5" />
                        <span>{item}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              )}

              {sessionInsights.improvements.length > 0 && (
                <div className="bg-white rounded-xl border border-[#E3E0D8] p-5 shadow-card space-y-2.5">
                  <h2 className="text-sm font-semibold text-[#181715]">Key improvements</h2>
                  <ul className="space-y-2 text-xs text-[#44403C] leading-relaxed">
                    {sessionInsights.improvements.map((item, idx) => (
                      <li key={idx} className="flex items-start gap-2">
                        <span className="mt-1.5 h-1.5 w-1.5 rounded-full bg-[#B45309] shrink-0" />
                        <span>{item}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              )}
            </section>
          )}

          {/* 5. Requirement Sources (Where Applicable) */}
          {interview.feedback.rubric_sources &&
            interview.feedback.rubric_sources.length > 0 && (
              <GroundedSourcesSection
                sources={interview.feedback.rubric_sources}
                title="Requirement sources"
                subtitle="Reference question banks and evaluation guides consulted for this session."
              />
            )}
        </motion.div>
      )}
    </div>
  )
}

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
