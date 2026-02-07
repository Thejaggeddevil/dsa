import { RequestHandler } from 'express';
import { z } from 'zod';
import { revisionDb, submissionDb, streakDb } from '../db/database';
import { extractUserFromToken } from './submissions';

const MarkRevisionSchema = z.object({
  revisionId: z.string().min(1, 'Revision ID is required')
});

// Get today's date as YYYY-MM-DD
function getTodayDate(): string {
  return new Date().toISOString().split('T')[0];
}

export interface DueRevision {
  id: string;
  submissionId: string;
  questionName: string;
  difficulty: string;
  topic: string;
  revisionNumber: number;
  scheduledDate: string;
  daysSinceLastRevision: number;
}

export interface DueRevisionsResponse {
  success: boolean;
  revisions?: DueRevision[];
  totalPoints?: number;
}

export const handleGetDueRevisions: RequestHandler<any, DueRevisionsResponse> = async (req, res) => {
  try {
    const userId = extractUserFromToken(req);
    if (!userId) {
      return res.status(401).json({
        success: false
      });
    }

    const today = getTodayDate();
    const dueRevisions = revisionDb.findDueByUserIdAndDate(userId, today);

    const result: DueRevision[] = dueRevisions.map(rev => {
      const submission = submissionDb.findById(rev.submissionId);
      const daysSince = rev.lastRevisedAt
        ? Math.floor(
            (new Date().getTime() - new Date(rev.lastRevisedAt).getTime()) /
              (1000 * 60 * 60 * 24)
          )
        : Math.floor((new Date().getTime() - new Date(rev.id).getTime()) / (1000 * 60 * 60 * 24));

      return {
        id: rev.id,
        submissionId: rev.submissionId,
        questionName: submission?.questionName || 'Unknown',
        difficulty: submission?.difficulty || 'unknown',
        topic: submission?.topic || 'Unknown',
        revisionNumber: rev.revisionNumber,
        scheduledDate: rev.scheduledDate,
        daysSinceLastRevision: Math.max(0, daysSince)
      };
    });

    res.json({
      success: true,
      revisions: result
    });
  } catch (err) {
    console.error('Get due revisions error:', err);
    res.status(500).json({
      success: false
    });
  }
};

export interface MarkRevisionResponse {
  success: boolean;
  message?: string;
  pointsEarned?: number;
}

export const handleMarkRevision: RequestHandler<any, MarkRevisionResponse> = async (req, res) => {
  try {
    const userId = extractUserFromToken(req);
    if (!userId) {
      return res.status(401).json({
        success: false,
        message: 'Unauthorized'
      });
    }

    const validation = MarkRevisionSchema.safeParse(req.body);
    if (!validation.success) {
      return res.status(400).json({
        success: false,
        message: validation.error.issues[0]?.message || 'Validation failed'
      });
    }

    const revision = revisionDb.findById(validation.data.revisionId);
    if (!revision || revision.userId !== userId) {
      return res.status(404).json({
        success: false,
        message: 'Revision not found'
      });
    }

    // Ensure revision is date-locked (can only mark on scheduled date or later)
    const today = getTodayDate();
    if (today < revision.scheduledDate) {
      return res.status(400).json({
        success: false,
        message: 'Revision is not yet due'
      });
    }

    if (revision.completedDate) {
      return res.status(400).json({
        success: false,
        message: 'Revision already marked as completed'
      });
    }

    // Mark revision as complete
    revision.completedDate = today;
    revision.lastRevisedAt = new Date();
    revisionDb.update(revision);

    // Award points
    const streak = streakDb.getOrCreate(userId);
    streak.totalPoints += revision.points;
    streak.updatedAt = new Date();
    streakDb.update(streak);

    res.json({
      success: true,
      message: 'Revision marked as complete!',
      pointsEarned: revision.points
    });
  } catch (err) {
    console.error('Mark revision error:', err);
    res.status(500).json({
      success: false,
      message: 'Server error'
    });
  }
};

export interface RevisionHistoryResponse {
  success: boolean;
  revisions?: any[];
}

export const handleGetRevisionHistory: RequestHandler<any, RevisionHistoryResponse> = async (req, res) => {
  try {
    const userId = extractUserFromToken(req);
    if (!userId) {
      return res.status(401).json({
        success: false
      });
    }

    const allRevisions = revisionDb.findByUserId(userId);

    const result = allRevisions.map(rev => {
      const submission = submissionDb.findById(rev.submissionId);
      return {
        id: rev.id,
        submissionId: rev.submissionId,
        questionName: submission?.questionName || 'Unknown',
        difficulty: submission?.difficulty || 'unknown',
        topic: submission?.topic || 'Unknown',
        revisionNumber: rev.revisionNumber,
        scheduledDate: rev.scheduledDate,
        completedDate: rev.completedDate,
        status: rev.completedDate ? 'completed' : 'pending'
      };
    });

    res.json({
      success: true,
      revisions: result
    });
  } catch (err) {
    console.error('Get revision history error:', err);
    res.status(500).json({
      success: false
    });
  }
};
