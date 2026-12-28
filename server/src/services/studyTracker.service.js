import { ObjectId } from 'mongodb';
import { dbManager as defaultDbManager } from '../config/database.js';
import { COLLECTIONS } from '../models/collections.js';
import { BadRequestError, ConflictError, NotFoundError } from '../utils/errors.js';

export const PASS_THRESHOLD = 70;

function formatDateInTz(date, timeZone) {
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).formatToParts(date);
  const map = Object.fromEntries(parts.map((p) => [p.type, p.value]));
  return `${map.year}-${map.month}-${map.day}`;
}

function addDays(dateStr, delta) {
  const d = new Date(`${dateStr}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + delta);
  return d.toISOString().slice(0, 10);
}

/**
 * Study calendar, streak/missed-day calculation, and learning preferences service.
 */
export function createStudyTrackerService(dbManager = defaultDbManager) {
  const offlineDays = new Map();
  const offlinePrefs = new Map();

  async function getLatestRoadmap(userId) {
    if (!dbManager.isConnected()) return null;
    return dbManager
      .getDb()
      .collection(COLLECTIONS.ROADMAPS)
      .findOne({ user_id: new ObjectId(userId) }, { sort: { created_at: -1 } });
  }

  async function getPrefsDoc(userId) {
    if (!dbManager.isConnected()) {
      return (
        offlinePrefs.get(userId) ?? {
          missed_day_threshold: 3,
          timezone: 'UTC',
        }
      );
    }
    const doc = await dbManager
      .getDb()
      .collection(COLLECTIONS.LEARNING_PREFERENCES)
      .findOne({ user_id: new ObjectId(userId) });
    return {
      missed_day_threshold: doc?.missed_day_threshold ?? 3,
      timezone: doc?.timezone ?? 'UTC',
    };
  }

  function computeMissedDays(loggedDatesSet, startDateStr, todayStr) {
    const yesterdayStr = addDays(todayStr, -1);
    if (yesterdayStr < startDateStr) return 0;

    let missed = 0;
    let cursor = yesterdayStr;
    while (cursor >= startDateStr && !loggedDatesSet.has(cursor)) {
      missed += 1;
      cursor = addDays(cursor, -1);
      if (missed >= 365) break;
    }
    return missed;
  }

  async function getCalendar(userId, month, timezoneName = 'UTC') {
    const roadmap = await getLatestRoadmap(userId);
    if (!roadmap) {
      throw new NotFoundError('Generate a roadmap before tracking daily learning.');
    }

    const prefs = await getPrefsDoc(userId);
    const tz = timezoneName || prefs.timezone || 'UTC';
    const startDate = formatDateInTz(
      roadmap.created_at instanceof Date ? roadmap.created_at : new Date(roadmap.created_at),
      tz
    );
    const todayStr = formatDateInTz(new Date(), tz);

    let allDays = [];
    if (dbManager.isConnected()) {
      allDays = await dbManager
        .getDb()
        .collection(COLLECTIONS.LEARNING_DAYS)
        .find({
          user_id: new ObjectId(userId),
          roadmap_id: roadmap._id,
        })
        .sort({ date: 1 })
        .toArray();
    } else {
      allDays = offlineDays.get(`${userId}:${String(roadmap._id)}`) ?? [];
    }

    const loggedSet = new Set(allDays.map((d) => d.date));
    const activeMissed = computeMissedDays(loggedSet, startDate, todayStr);
    const threshold = prefs.missed_day_threshold;
    const missedAlert =
      activeMissed >= threshold
        ? `You have missed ${activeMissed} consecutive day(s) on your ${roadmap.target_role || 'learning'} roadmap.`
        : null;

    const monthDays = allDays
      .filter((d) => String(d.date).startsWith(month))
      .map((d) => ({
        date: d.date,
        minutes: d.minutes ?? 0,
        note: d.note ?? '',
        updated_at:
          d.updated_at instanceof Date ? d.updated_at.toISOString() : String(d.updated_at),
      }));

    return {
      roadmap_id: String(roadmap._id),
      roadmap_title: roadmap.roadmap?.title || roadmap.target_role || 'Learning Roadmap',
      roadmap_start_date: startDate,
      month,
      timezone: tz,
      storage_mode: dbManager.isConnected() ? 'mongodb' : 'memory',
      days: monthDays,
      missed_day_threshold: threshold,
      active_missed_days: activeMissed,
      missed_alert: missedAlert,
    };
  }

  async function updateStudyDay(userId, studyDate, payload) {
    const roadmap = await getLatestRoadmap(userId);
    if (!roadmap) {
      throw new NotFoundError('Generate a roadmap before tracking daily learning.');
    }

    const now = new Date();
    if (!dbManager.isConnected()) {
      const key = `${userId}:${String(roadmap._id)}`;
      const current = offlineDays.get(key) ?? [];
      const filtered = current.filter((d) => d.date !== studyDate);
      if (payload.completed) {
        filtered.push({
          date: studyDate,
          minutes: payload.minutes,
          note: payload.note,
          updated_at: now,
        });
      }
      offlineDays.set(key, filtered);
      return;
    }

    const col = dbManager.getDb().collection(COLLECTIONS.LEARNING_DAYS);
    const filter = {
      user_id: new ObjectId(userId),
      roadmap_id: roadmap._id,
      date: studyDate,
    };

    if (!payload.completed) {
      await col.deleteOne(filter);
      return;
    }

    await col.updateOne(
      filter,
      {
        $set: {
          minutes: payload.minutes,
          note: payload.note,
          updated_at: now,
        },
        $setOnInsert: {
          _id: new ObjectId(),
          user_id: new ObjectId(userId),
          roadmap_id: roadmap._id,
          date: studyDate,
          created_at: now,
        },
      },
      { upsert: true }
    );
  }

  async function updatePreferences(userId, payload) {
    const now = new Date();
    if (!dbManager.isConnected()) {
      offlinePrefs.set(userId, {
        missed_day_threshold: payload.missed_day_threshold,
        timezone: payload.timezone,
      });
      return {
        missed_day_threshold: payload.missed_day_threshold,
        timezone: payload.timezone,
      };
    }

    await dbManager
      .getDb()
      .collection(COLLECTIONS.LEARNING_PREFERENCES)
      .updateOne(
        { user_id: new ObjectId(userId) },
        {
          $set: {
            missed_day_threshold: payload.missed_day_threshold,
            timezone: payload.timezone,
            updated_at: now,
          },
          $setOnInsert: {
            _id: new ObjectId(),
            user_id: new ObjectId(userId),
            created_at: now,
          },
        },
        { upsert: true }
      );

    return {
      missed_day_threshold: payload.missed_day_threshold,
      timezone: payload.timezone,
    };
  }

  async function refreshMissedAlert(userId) {
    if (!dbManager.isConnected()) return;
    const roadmap = await getLatestRoadmap(userId);
    if (!roadmap) return;

    const prefs = await getPrefsDoc(userId);
    const tz = prefs.timezone || 'UTC';
    const startDate = formatDateInTz(
      roadmap.created_at instanceof Date ? roadmap.created_at : new Date(roadmap.created_at),
      tz
    );
    const todayStr = formatDateInTz(new Date(), tz);
    const days = await dbManager
      .getDb()
      .collection(COLLECTIONS.LEARNING_DAYS)
      .find({ user_id: new ObjectId(userId), roadmap_id: roadmap._id })
      .toArray();

    const missed = computeMissedDays(new Set(days.map((d) => d.date)), startDate, todayStr);
    if (missed < prefs.missed_day_threshold) return;

    const dedupeKey = `missed:${String(roadmap._id)}:${todayStr}`;
    const alertsCol = dbManager.getDb().collection(COLLECTIONS.LEARNING_ALERTS);
    const existing = await alertsCol.findOne({
      user_id: new ObjectId(userId),
      dedupe_key: dedupeKey,
    });
    if (existing) return;

    await alertsCol.insertOne({
      _id: new ObjectId(),
      user_id: new ObjectId(userId),
      dedupe_key: dedupeKey,
      title: 'Learning streak reminder',
      message: `You have missed ${missed} consecutive day(s) on your roadmap. Log a study session today to stay on track.`,
      category: 'missed_days',
      is_read: false,
      email_status: 'not_configured',
      created_at: new Date(),
    });
  }

  return {
    getCalendar,
    updateStudyDay,
    updatePreferences,
    refreshMissedAlert,
  };
}

export const studyTrackerService = createStudyTrackerService();
