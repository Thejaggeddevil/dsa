// Simple in-memory database with file persistence
// In production, replace with proper DB (PostgreSQL, MySQL, etc.)

export interface User {
  id: string;
  name: string;
  email: string;
  passwordHash: string;
  createdAt: Date;
  updatedAt: Date;
}

export interface Submission {
  id: string;
  userId: string;
  questionName: string;
  platform: 'leetcode' | 'gfg' | 'other';
  difficulty: 'easy' | 'medium' | 'hard';
  topic: string;
  solveType: 'self' | 'hint' | 'solution';
  submittedAt: Date;
  submittedDate: string; // YYYY-MM-DD
  points: number;
}

export interface Revision {
  id: string;
  submissionId: string;
  userId: string;
  scheduledDate: string; // YYYY-MM-DD
  completedDate?: string; // YYYY-MM-DD
  revisionNumber: number; // 1, 2, 3, or 4
  lastRevisedAt?: Date;
  points: number;
}

export interface Streak {
  userId: string;
  currentStreak: number;
  longestStreak: number;
  lastSubmissionDate?: string; // YYYY-MM-DD
  totalPoints: number;
  createdAt: Date;
  updatedAt: Date;
}

export interface Session {
  id: string;
  userId: string;
  token: string;
  createdAt: Date;
  expiresAt: Date;
}
