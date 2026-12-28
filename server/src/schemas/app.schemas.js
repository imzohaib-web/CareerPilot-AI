import { z } from 'zod';

const ALLOWED_EXPERIENCE_LEVELS = ['student', 'fresh-graduate', 'early-career'];

function isValidIanaTimezone(tz) {
  try {
    Intl.DateTimeFormat(undefined, { timeZone: tz });
    return true;
  } catch {
    return false;
  }
}

// ── Profile ────────────────────────────────────────────────────────────────
export const profileUpsertSchema = z.object({
  education: z.string().max(200).default('').transform((s) => s.trim()),
  university: z.string().max(200).default('').transform((s) => s.trim()),
  experience_level: z
    .string()
    .max(50)
    .default('student')
    .transform((s) => s.trim().toLowerCase() || 'student')
    .refine((v) => ALLOWED_EXPERIENCE_LEVELS.includes(v), {
      message: `experience_level must be one of: ${ALLOWED_EXPERIENCE_LEVELS.join(', ')}`,
    }),
  target_role: z.string().max(200).default('').transform((s) => s.trim()),
  career_goal: z.string().max(1000).default('').transform((s) => s.trim()),
  skills: z
    .array(z.string())
    .max(50)
    .default([])
    .transform((arr) => arr.map((s) => s.trim()).filter(Boolean).slice(0, 50)),
});

// ── Roadmap Task Toggle ────────────────────────────────────────────────────
export const taskToggleParamsSchema = z.object({
  roadmapId: z.string().trim().min(1),
  taskId: z.string().trim().min(1),
});

export const taskToggleBodySchema = z.object({
  completed: z.boolean(),
});

// ── Learning Assessments ───────────────────────────────────────────────────
export const assessmentIdParamsSchema = z.object({
  assessmentId: z.string().trim().min(1),
});

export const skillQuizSubmissionSchema = z.object({
  answers: z
    .array(
      z.object({
        question_id: z.string().trim().min(1),
        selected_option: z.coerce.number().int().min(0).max(3),
      })
    )
    .length(10),
});

export const alertIdParamsSchema = z.object({
  alertId: z.string().trim().min(1),
});

// ── Study Calendar & Preferences ───────────────────────────────────────────
export const calendarQuerySchema = z.object({
  month: z.string().regex(/^\d{4}-\d{2}$/, 'month must be YYYY-MM'),
  timezone: z
    .string()
    .min(1)
    .max(64)
    .default('UTC')
    .refine(isValidIanaTimezone, { message: 'Use a valid IANA timezone.' }),
});

export const studyDateParamsSchema = z.object({
  studyDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'studyDate must be YYYY-MM-DD'),
});

export const studyDayUpdateSchema = z.object({
  completed: z.boolean(),
  minutes: z.coerce.number().int().min(0).max(1440).default(0),
  note: z.string().max(500).default(''),
});

export const studyPreferencesUpdateSchema = z.object({
  missed_day_threshold: z.coerce.number().int().min(1).max(30),
  timezone: z
    .string()
    .min(1)
    .max(64)
    .default('UTC')
    .refine(isValidIanaTimezone, { message: 'Use a valid IANA timezone.' }),
});
