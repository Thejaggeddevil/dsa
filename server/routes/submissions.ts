import { RequestHandler } from 'express';
import { z } from 'zod';
import { submissionDb, streakDb, revisionDb, userDb } from '../db/database';
import { generateId, verifyToken } from '../auth/utils';
import { Submission, Revision } from '../db/schema';

const SubmissionSchema = z.object({
  questionName: z.string().min(1, 'Question name is required').max(500),
  platform: z.enum(['leetcode', 'gfg', 'other']),
  difficulty: z.enum(['easy', 'medium', 'hard']),
  topic: z.string().min(1, 'Topic is required').max(100),
  solveType: z.enum(['self', 'hint', 'solution'])
});

// Middleware to extract and verify token
export function extractUserFromToken(req: any): string | null {
  const token = req.headers.authorization?.replace('Bearer ', '');
  if (!token) return null;

  const payload = verifyToken(token);
  return payload?.userId || null;
}

// Calculate points based on solve type and difficulty
function calculatePoints(difficulty: string, solveType: string): number {
  const basePoints = {
    easy: 3,
    medium: 7,
    hard: 10
  };

  const base = basePoints[difficulty as keyof typeof basePoints] || 5;

  if (solveType === 'self') return base;
  if (solveType === 'hint') return Math.round(base * 0.7);
  if (solveType === 'solution') return Math.round(base * 0.4);

  return base;
}

// Get today's date as YYYY-MM-DD
function getTodayDate(): string {
  return new Date().toISOString().split('T')[0];
}

// Add days to a date
function addDaysToDate(date: string, days: number): string {
  const d = new Date(date);
  d.setDate(d.getDate() + days);
  return d.toISOString().split('T')[0];
}

// Update streak after submission
function updateStreakAfterSubmission(userId: string): void {
  const streak = streakDb.getOrCreate(userId);
  const today = getTodayDate();

  // Check if there's already a submission today
  const existingToday = submissionDb.findByUserIdAndDate(userId, today);
  if (existingToday && existingToday.submittedDate === today) {
    // Already submitted today, don't update streak
    return;
  }

  const yesterday = addDaysToDate(today, -1);
  const lastSubmissionDate = streak.lastSubmissionDate;

  if (lastSubmissionDate === yesterday) {
    // Continue streak
    streak.currentStreak += 1;
    if (streak.currentStreak > streak.longestStreak) {
      streak.longestStreak = streak.currentStreak;
    }
  } else if (lastSubmissionDate !== today) {
    // Reset or start streak
    streak.currentStreak = 1;
  }

  streak.lastSubmissionDate = today;
  streak.updatedAt = new Date();
  streakDb.update(streak);
}

// Check and reset streak if a day is missed
function checkAndResetStreak(userId: string): void {
  const streak = streakDb.getOrCreate(userId);
  if (!streak.lastSubmissionDate) return;

  const today = getTodayDate();
  const yesterday = addDaysToDate(today, -1);

  // If last submission was more than 1 day ago, reset streak
  if (streak.lastSubmissionDate !== today && streak.lastSubmissionDate !== yesterday) {
    streak.currentStreak = 0;
    streak.updatedAt = new Date();
    streakDb.update(streak);
  }
}

export interface SubmitResponse {
  success: boolean;
  message?: string;
  submission?: any;
  streak?: any;
}

export const handleSubmitQuestion: RequestHandler<any, SubmitResponse> = async (req, res) => {
  try {
    const userId = extractUserFromToken(req);
    if (!userId) {
      return res.status(401).json({
        success: false,
        message: 'Unauthorized'
      });
    }

    const user = userDb.findById(userId);
    if (!user) {
      return res.status(404).json({
        success: false,
        message: 'User not found'
      });
    }

    const validation = SubmissionSchema.safeParse(req.body);
    if (!validation.success) {
      return res.status(400).json({
        success: false,
        message: validation.error.issues[0]?.message || 'Validation failed'
      });
    }

    const today = getTodayDate();

    // Check if already submitted today
    const existingToday = submissionDb.findByUserIdAndDate(userId, today);
    if (existingToday) {
      return res.status(409).json({
        success: false,
        message: 'You have already submitted a question today. Only one submission per day is allowed.'
      });
    }

    const { questionName, platform, difficulty, topic, solveType } = validation.data;
    const points = calculatePoints(difficulty, solveType);

    // Create submission
    const submissionId = generateId();
    const submission: Submission = {
      id: submissionId,
      userId,
      questionName,
      platform,
      difficulty,
      topic,
      solveType,
      submittedAt: new Date(),
      submittedDate: today,
      points
    };

    submissionDb.create(submission);

    // Update streak
    updateStreakAfterSubmission(userId);

    // Update points
    const streak = streakDb.getOrCreate(userId);
    streak.totalPoints += points;
    streakDb.update(streak);

    // Schedule revisions
    scheduleRevisions(userId, submissionId);

    const updatedStreak = streakDb.getOrCreate(userId);

    res.status(201).json({
      success: true,
      message: 'Question submitted successfully!',
      submission: {
        id: submission.id,
        questionName: submission.questionName,
        platform: submission.platform,
        difficulty: submission.difficulty,
        topic: submission.topic,
        solveType: submission.solveType,
        points: submission.points,
        submittedAt: submission.submittedAt
      },
      streak: {
        currentStreak: updatedStreak.currentStreak,
        longestStreak: updatedStreak.longestStreak,
        totalPoints: updatedStreak.totalPoints,
        lastSubmissionDate: updatedStreak.lastSubmissionDate
      }
    });
  } catch (err) {
    console.error('Submit question error:', err);
    res.status(500).json({
      success: false,
      message: 'Server error'
    });
  }
};

// Schedule revisions for a submission
function scheduleRevisions(userId: string, submissionId: string): void {
  const revisionSchedule = [1, 3, 7, 21]; // Days after submission
  const today = getTodayDate();

  revisionSchedule.forEach((days, index) => {
    const scheduledDate = addDaysToDate(today, days);
    const revisionId = generateId();

    revisionDb.create({
      id: revisionId,
      submissionId,
      userId,
      scheduledDate,
      revisionNumber: index + 1,
      points: 2 // Small bonus for doing revisions
    });
  });
}

export interface StreakResponse {
  success: boolean;
  streak?: {
    currentStreak: number;
    longestStreak: number;
    totalPoints: number;
    lastSubmissionDate?: string;
  };
}

export const handleGetStreak: RequestHandler<any, StreakResponse> = async (req, res) => {
  try {
    const userId = extractUserFromToken(req);
    if (!userId) {
      return res.status(401).json({
        success: false
      });
    }

    // Check and reset streak if needed
    checkAndResetStreak(userId);

    const streak = streakDb.getOrCreate(userId);

    res.json({
      success: true,
      streak: {
        currentStreak: streak.currentStreak,
        longestStreak: streak.longestStreak,
        totalPoints: streak.totalPoints,
        lastSubmissionDate: streak.lastSubmissionDate
      }
    });
  } catch (err) {
    console.error('Get streak error:', err);
    res.status(500).json({
      success: false
    });
  }
};

export interface SubmissionsResponse {
  success: boolean;
  submissions?: any[];
}

export const handleGetSubmissions: RequestHandler<any, SubmissionsResponse> = async (req, res) => {
  try {
    const userId = extractUserFromToken(req);
    if (!userId) {
      return res.status(401).json({
        success: false
      });
    }

    const submissions = submissionDb.findByUserId(userId);

    res.json({
      success: true,
      submissions: submissions.map(s => ({
        id: s.id,
        questionName: s.questionName,
        platform: s.platform,
        difficulty: s.difficulty,
        topic: s.topic,
        solveType: s.solveType,
        points: s.points,
        submittedAt: s.submittedAt,
        submittedDate: s.submittedDate
      }))
    });
  } catch (err) {
    console.error('Get submissions error:', err);
    res.status(500).json({
      success: false
    });
  }
};
