/**
 * Firebase Firestore Integration
 * 
 * SETUP REQUIRED:
 * 1. Initialize Firebase Admin SDK with your service account key
 * 2. Set the FIREBASE_SERVICE_ACCOUNT environment variable with the JSON key path
 * 3. Or use Firebase Emulator for local development
 * 
 * For now, this shows the expected data structure
 */

export interface UserDocument {
  uid: string;
  email: string;
  displayName: string;
  createdAt: Date;
  updatedAt: Date;
}

export interface SubmissionDocument {
  id: string;
  userId: string;
  questionName: string;
  platform: 'leetcode' | 'gfg' | 'other';
  difficulty: 'easy' | 'medium' | 'hard';
  topic: string;
  solveType: 'self' | 'hint' | 'solution';
  timestamp: Date;
  submittedDate: string; // YYYY-MM-DD
}

export interface RevisionDocument {
  id: string;
  userId: string;
  submissionId: string;
  difficulty: 'easy' | 'medium' | 'hard';
  scheduledDate: string; // YYYY-MM-DD
  completedDate?: string;
  revisionNumber: number;
  lastRevisedAt?: Date;
}

export interface StreakDocument {
  userId: string;
  currentStreak: number;
  maxStreak: number;
  lastSubmissionDate?: string;
  totalActiveDays: number;
  createdAt: Date;
  updatedAt: Date;
}

/**
 * Firestore Collections Structure:
 * 
 * /users/{uid}
 *   - uid: string
 *   - email: string
 *   - displayName: string
 *   - createdAt: timestamp
 *   - updatedAt: timestamp
 * 
 * /submissions/{submissionId}
 *   - userId: string (indexed)
 *   - questionName: string
 *   - platform: enum
 *   - difficulty: enum
 *   - topic: string
 *   - solveType: enum
 *   - timestamp: timestamp
 *   - submittedDate: string (indexed)
 * 
 * /revisions/{revisionId}
 *   - userId: string (indexed)
 *   - submissionId: string (indexed)
 *   - difficulty: enum
 *   - scheduledDate: string (indexed)
 *   - completedDate: string
 *   - revisionNumber: number
 * 
 * /streaks/{userId}
 *   - currentStreak: number
 *   - maxStreak: number
 *   - lastSubmissionDate: string
 *   - totalActiveDays: number
 *   - createdAt: timestamp
 *   - updatedAt: timestamp
 */

export const revisionSchedules = {
  easy: [3, 7, 21], // days
  medium: [1, 3, 7, 21],
  hard: [1, 2, 5, 10, 21]
};
