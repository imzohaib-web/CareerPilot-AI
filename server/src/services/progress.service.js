import { ObjectId } from 'mongodb';
import { dbManager as defaultDbManager } from '../config/database.js';
import { COLLECTIONS } from '../models/collections.js';
import { learningService as defaultLearningService } from './learning.service.js';

function computeProfileCompleteness(doc) {
  if (!doc) return 0;
  let score = 0;
  if (doc.education?.trim()) score += 20;
  if (doc.university?.trim()) score += 15;
  if (doc.experience_level?.trim()) score += 15;
  if (doc.target_role?.trim()) score += 20;
  if (doc.career_goal?.trim()) score += 15;
  if (Array.isArray(doc.skills) && doc.skills.length > 0) score += 15;
  return score;
}

/**
 * Progress dashboard aggregation service.
 */
export function createProgressService(
  dbManager = defaultDbManager,
  learningService = defaultLearningService
) {
  async function getDashboard(userId) {
    const oid = new ObjectId(userId);
    let profileDoc = null;
    let resumeDoc = null;
    let totalResumes = 0;
    let roadmapDoc = null;
    let interviewDoc = null;
    let totalInterviews = 0;

    if (dbManager.isConnected()) {
      const db = dbManager.getDb();
      [
        profileDoc,
        resumeDoc,
        totalResumes,
        roadmapDoc,
        interviewDoc,
        totalInterviews,
      ] = await Promise.all([
        db.collection(COLLECTIONS.CAREER_PROFILES).findOne({ user_id: oid }),
        db
          .collection(COLLECTIONS.RESUMES)
          .findOne({ user_id: oid }, { sort: { analyzed_at: -1 } }),
        db.collection(COLLECTIONS.RESUMES).countDocuments({ user_id: oid }),
        db
          .collection(COLLECTIONS.ROADMAPS)
          .findOne({ user_id: oid }, { sort: { created_at: -1 } }),
        db
          .collection(COLLECTIONS.INTERVIEWS)
          .findOne(
            { user_id: oid, status: 'completed' },
            { sort: { completed_at: -1, created_at: -1 } }
          ),
        db
          .collection(COLLECTIONS.INTERVIEWS)
          .countDocuments({ user_id: oid, status: 'completed' }),
      ]);
    }

    const verifiedSkills = await learningService.getVerifiedSkills(userId);

    const profileCompleteness = computeProfileCompleteness(profileDoc);
    const profileProgress = {
      has_profile: profileDoc !== null,
      completeness: profileCompleteness,
      target_role: profileDoc?.target_role ?? '',
      experience_level: profileDoc?.experience_level ?? '',
      career_goal: profileDoc?.career_goal ?? '',
      skills_count: Array.isArray(profileDoc?.skills) ? profileDoc.skills.length : 0,
      skills: Array.isArray(profileDoc?.skills) ? profileDoc.skills : [],
    };

    const resumeScore = resumeDoc?.analysis?.score ?? 0;
    const resumeSkills = resumeDoc?.analysis?.skills_detected ?? [];
    const resumeImprovements = resumeDoc?.analysis?.improvements ?? [];
    const resumeProgress = {
      has_analysis: resumeDoc !== null,
      score: resumeScore,
      skills_detected: resumeSkills,
      skills_count: resumeSkills.length,
      improvements_count: resumeImprovements.length,
      improvements: resumeImprovements.slice(0, 5),
      analyzed_at:
        resumeDoc?.analyzed_at instanceof Date
          ? resumeDoc.analyzed_at.toISOString()
          : resumeDoc?.analyzed_at ?? null,
      total_analyses: totalResumes,
    };

    const phases = roadmapDoc?.roadmap?.phases ?? [];
    const allTasks = phases.flatMap((p) => p.tasks ?? []);
    const completedSet = new Set(roadmapDoc?.completed_tasks ?? []);
    const totalTasks = allTasks.length;
    const completedCount = allTasks.filter((t) => completedSet.has(t.id)).length;
    const completionPct =
      totalTasks > 0 ? Math.round((completedCount / totalTasks) * 100) : 0;

    const roadmapProgress = {
      has_roadmap: roadmapDoc !== null,
      title: roadmapDoc?.roadmap?.title ?? '',
      target_role: roadmapDoc?.target_role ?? '',
      total_tasks: totalTasks,
      completed_tasks_count: completedCount,
      completion_percentage: completionPct,
    };

    const interviewScore = interviewDoc?.feedback?.overall_score ?? 0;
    const interviewProgress = {
      has_interview: interviewDoc !== null,
      latest_score: interviewScore,
      total_interviews: totalInterviews,
      target_role: interviewDoc?.target_role ?? '',
    };

    const readinessScore = Math.min(
      100,
      Math.round(
        profileCompleteness * 0.2 +
          resumeScore * 0.35 +
          completionPct * 0.25 +
          interviewScore * 0.2
      )
    );

    const sectionsDone = [
      profileDoc !== null,
      resumeDoc !== null,
      roadmapDoc !== null,
      interviewDoc !== null,
    ].filter(Boolean).length;
    const overallProgress = Math.round((sectionsDone / 4) * 100);

    const nextSteps = [];
    if (!profileDoc) {
      nextSteps.push({
        label: 'Complete your career profile',
        action: '/profile',
        priority: 'high',
      });
    }
    if (!resumeDoc) {
      nextSteps.push({
        label: 'Upload your PDF resume for AI analysis',
        action: '/resume',
        priority: 'high',
      });
    }
    if (!roadmapDoc) {
      nextSteps.push({
        label: 'Generate a personalized learning roadmap',
        action: '/roadmap',
        priority: 'medium',
      });
    } else if (completionPct < 100) {
      nextSteps.push({
        label: 'Continue your learning roadmap tasks',
        action: '/roadmap',
        priority: 'medium',
      });
    }
    if (!interviewDoc) {
      nextSteps.push({
        label: 'Practice with an AI mock interview',
        action: '/interview',
        priority: 'low',
      });
    }

    return {
      profile: profileProgress,
      resume: resumeProgress,
      roadmap: roadmapProgress,
      interview: interviewProgress,
      verified_skills: verifiedSkills,
      readiness_score: readinessScore,
      overall_progress: overallProgress,
      next_steps: nextSteps,
    };
  }

  return { getDashboard };
}

export const progressService = createProgressService();
