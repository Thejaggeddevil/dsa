import { RequestHandler } from 'express';
import { z } from 'zod';
import { revisionSchedules } from '../db/firestore';

/**
 * IMPLEMENTATION GUIDE:
 * 
 * This route handler expects:
 * 1. Firebase Auth token validation middleware (extracts userId from token)
 * 2. Firestore access for reading/writing data
 * 
 * Currently shows the expected API contract
 */

const SubmissionSchema = z.object({
  questionName: z.string().min(1).max(500),
  platform: z.enum(['leetcode', 'gfg', 'other']),
  difficulty: z.enum(['easy', 'medium', 'hard']),
  topic: z.string().min(1).max(100),
  solveType: z.enum(['self', 'hint', 'solution'])
});

// Points calculation
function calculatePoints(difficulty: string, solveType: string): number {
  const basePoints = {
    easy: 5,
    medium: 10,
    hard: 15
  };

  const base = basePoints[difficulty as keyof typeof basePoints] || 10;

  if (solveType === 'self') return base;
  if (solveType === 'hint') return Math.round(base * 0.7);
  return Math.round(base * 0.4);
}

function getTodayDate(): string {
  return new Date().toISOString().split('T')[0];
}

function addDaysToDate(dateStr: string, days: number): string {
  const date = new Date(dateStr);
  date.setDate(date.getDate() + days);
  return date.toISOString().split('T')[0];
}

/**
 * POST /api/submissions/submit
 * Submit a DSA question solution
 */
export const handleSubmitQuestion: RequestHandler = async (req, res) => {
  try {
    // REQUIRED: Extract userId from Firebase Auth token
    const userId = (req as any).userId; // Set by auth middleware
    
    if (!userId) {
      return res.status(401).json({
        success: false,
        message: 'Unauthorized'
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
    const { questionName, platform, difficulty, topic, solveType } = validation.data;
    const points = calculatePoints(difficulty, solveType);

    /**
     * TODO: Implement with Firestore
     * 
     * 1. Check if user already submitted today (Firestore query)
     * 2. Create submission document
     * 3. Schedule revisions based on difficulty
     * 4. Update streak if needed
     * 5. Return updated stats
     */

    res.status(201).json({
      success: true,
      message: 'Question submitted successfully',
      submission: {
        questionName,
        platform,
        difficulty,
        topic,
        solveType,
        points,
        timestamp: new Date().toISOString()
      }
    });
  } catch (error) {
    console.error('Submit error:', error);
    res.status(500).json({
      success: false,
      message: 'Server error'
    });
  }
};

/**
 * GET /api/streak
 * Get user's current streak and stats
 */
export const handleGetStreak: RequestHandler = async (req, res) => {
  try {
    const userId = (req as any).userId;
    
    if (!userId) {
      return res.status(401).json({
        success: false,
        message: 'Unauthorized'
      });
    }

    /**
     * TODO: Implement with Firestore
     * 
     * 1. Get streak document for user
     * 2. Get all submissions for current month (for grid)
     * 3. Check if streak needs to be reset (no submission yesterday)
     * 4. Return stats + streak data
     */

    res.json({
      success: true,
      stats: {
        currentStreak: 0,
        maxStreak: 0,
        totalActiveDays: 0,
        totalPoints: 0
      },
      streakData: {},
      submittedToday: 0
    });
  } catch (error) {
    console.error('Get streak error:', error);
    res.status(500).json({
      success: false,
      message: 'Server error'
    });
  }
};

/**
 * Revision scheduling logic
 */
function scheduleRevisions(
  submissionId: string,
  userId: string,
  difficulty: string,
  today: string
): Array<{ scheduledDate: string; revisionNumber: number }> {
  const schedule = revisionSchedules[difficulty as keyof typeof revisionSchedules] || [];
  
  return schedule.map((days, index) => ({
    scheduledDate: addDaysToDate(today, days),
    revisionNumber: index + 1
  }));
}
