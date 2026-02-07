# DSA Streak Platform - Setup Guide

## Overview

This is a **production-grade DSA accountability platform** built with:
- **Frontend**: React + Firebase Authentication
- **Backend**: Express.js + Firebase/Firestore
- **Database**: Firebase Firestore
- **Styling**: TailwindCSS with dark theme (sky blue accents)

## Quick Start

### 1. Firebase Configuration

#### Step 1.1: Create Firebase Project

1. Go to [Firebase Console](https://console.firebase.google.com/)
2. Create a new project (or use existing)
3. Enable Authentication methods:
   - Email/Password
   - Google OAuth
   - GitHub OAuth

#### Step 1.2: Get Firebase Web Config

1. In Firebase Console, go to **Project Settings** > **Your apps**
2. Create a web app if not exists
3. Copy the config object

#### Step 1.3: Configure Frontend

Create `.env.local` in the root directory:

```env
REACT_APP_FIREBASE_API_KEY=your_api_key
REACT_APP_FIREBASE_AUTH_DOMAIN=your_project.firebaseapp.com
REACT_APP_FIREBASE_PROJECT_ID=your_project_id
REACT_APP_FIREBASE_STORAGE_BUCKET=your_project.appspot.com
REACT_APP_FIREBASE_MESSAGING_SENDER_ID=your_sender_id
REACT_APP_FIREBASE_APP_ID=your_app_id
```

The values are read in `client/config/firebase.ts`

### 2. Backend Setup (Firebase Admin SDK)

#### Step 2.1: Install Firebase Admin SDK

```bash
pnpm add firebase-admin
```

#### Step 2.2: Get Service Account Key

1. In Firebase Console, go to **Project Settings** > **Service Accounts**
2. Click **Generate New Private Key**
3. Save the JSON file as `server/config/serviceAccountKey.json`

⚠️ **IMPORTANT**: Add to `.gitignore`:
```
server/config/serviceAccountKey.json
```

Never commit service account keys!

#### Step 2.3: Create Firebase Admin Initialization

Create `server/config/firebase-admin.ts`:

```typescript
import admin from 'firebase-admin';
import * as fs from 'fs';
import * as path from 'path';

const serviceAccountPath = path.join(process.cwd(), 'server/config/serviceAccountKey.json');
const serviceAccount = JSON.parse(fs.readFileSync(serviceAccountPath, 'utf-8'));

admin.initializeApp({
  credential: admin.credential.cert(serviceAccount),
  projectId: process.env.REACT_APP_FIREBASE_PROJECT_ID
});

export const auth = admin.auth();
export const db = admin.firestore();
export { admin };
```

#### Step 2.4: Update Server Index

Update `server/index.ts` to use Firebase routes:

```typescript
import { firebaseAuthMiddleware } from './middleware/firebase-auth';
import { handleSubmitQuestion, handleGetStreak } from './routes/submissions-v2';
import { handleGetHistory } from './routes/history-revisions-v2';
import { handleGetDueRevisions, handleMarkRevision } from './routes/history-revisions-v2';

// ... in createServer():

// Apply Firebase auth middleware to protected routes
app.use('/api/submissions', firebaseAuthMiddleware);
app.use('/api/history', firebaseAuthMiddleware);
app.use('/api/revisions', firebaseAuthMiddleware);
app.use('/api/streak', firebaseAuthMiddleware);

// Routes
app.post('/api/submissions/submit', handleSubmitQuestion);
app.get('/api/streak', handleGetStreak);
app.get('/api/history', handleGetHistory);
app.get('/api/revisions/due', handleGetDueRevisions);
app.post('/api/revisions/mark', handleMarkRevision);
```

### 3. Database Schema (Firestore)

The platform uses these Firestore collections:

#### `/users/{uid}`
```typescript
{
  uid: string;
  email: string;
  displayName: string;
  createdAt: timestamp;
  updatedAt: timestamp;
}
```

#### `/submissions/{submissionId}`
```typescript
{
  userId: string; // indexed
  questionName: string;
  platform: 'leetcode' | 'gfg' | 'other';
  difficulty: 'easy' | 'medium' | 'hard';
  topic: string;
  solveType: 'self' | 'hint' | 'solution';
  timestamp: timestamp;
  submittedDate: string; // YYYY-MM-DD (indexed)
}
```

#### `/revisions/{revisionId}`
```typescript
{
  userId: string; // indexed
  submissionId: string; // indexed
  difficulty: 'easy' | 'medium' | 'hard';
  scheduledDate: string; // YYYY-MM-DD (indexed)
  completedDate?: string;
  revisionNumber: number;
  lastRevisedAt?: timestamp;
}
```

#### `/streaks/{userId}`
```typescript
{
  currentStreak: number;
  maxStreak: number;
  lastSubmissionDate?: string;
  totalActiveDays: number;
  createdAt: timestamp;
  updatedAt: timestamp;
}
```

### 4. Firestore Security Rules

Create security rules in Firebase Console under **Firestore Database** > **Rules**:

```
rules_version = '2';
service cloud.firestore {
  match /databases/{database}/documents {
    // Users can only read/write their own documents
    match /users/{userId} {
      allow read, write: if request.auth.uid == userId;
    }
    
    match /submissions/{document=**} {
      allow read, write: if request.auth.uid == resource.data.userId;
    }
    
    match /revisions/{document=**} {
      allow read, write: if request.auth.uid == resource.data.userId;
    }
    
    match /streaks/{userId} {
      allow read, write: if request.auth.uid == userId;
    }
  }
}
```

### 5. OAuth Configuration

#### Google OAuth

1. Enable Google Sign-In in Firebase Authentication
2. No additional configuration needed

#### GitHub OAuth

1. Go to [GitHub Developer Settings](https://github.com/settings/developers)
2. Create OAuth App:
   - Application name: DSA Streak
   - Authorization callback URL: `https://YOUR_DOMAIN/__/auth/handler`
3. Get Client ID and Secret
4. In Firebase Console, go to Authentication > Sign-in method > GitHub
5. Paste Client ID and Secret

## API Endpoints

### Authentication (Firebase handles this client-side)

- `POST /api/auth/signup` - Custom email/password signup (optional)
- `POST /api/auth/login` - Custom login (optional)

### Submissions

- `POST /api/submissions/submit` - Submit a question
  - Body: `{ questionName, platform, difficulty, topic, solveType }`
  - Returns: `{ success, submission, stats }`

- `GET /api/streak` - Get streak stats and grid data
  - Returns: `{ success, stats, streakData }`

### History

- `GET /api/history` - Get complete submission history with streak grid
  - Returns: `{ success, dailyHistory, stats, streakData }`

### Revisions

- `GET /api/revisions/due` - Get revisions due today
  - Returns: `{ success, revisions[] }`

- `POST /api/revisions/mark` - Mark revision as completed
  - Body: `{ revisionId }`
  - Returns: `{ success, pointsEarned }`

- `GET /api/revisions/history` - Get all revisions
  - Returns: `{ success, revisions[] }`

## Revision Schedules

Revisions are automatically scheduled based on question difficulty:

| Difficulty | Schedule (days after solving) |
|-----------|------|
| Easy      | +3, +7, +21 |
| Medium    | +1, +3, +7, +21 |
| Hard      | +1, +2, +5, +10, +21 |

## Points System

- **+10** → Medium/Hard self-solved
- **+5** → Honest "needed hints"
- **+2** → Completed revision
- **-5** → Missed revision

## Streak Rules

- **1 submission per day = streak continues**
- **0 submissions per day = streak resets**
- Unlimited submissions per day (all after first count for points)
- Submissions locked to calendar day
- Backend-validated (no frontend cheating)

## Deployment

### Option 1: Netlify (Recommended)

1. Connect GitHub repo to Netlify
2. Build command: `pnpm build`
3. Publish directory: `dist/spa`
4. Set environment variables in Netlify dashboard
5. Backend deploys as Netlify Function

### Option 2: Vercel

1. Connect GitHub repo to Vercel
2. Build command: `pnpm build`
3. Output directory: `dist/spa`
4. Set environment variables
5. Automatic API routes handling

### Option 3: Self-hosted

1. Build: `pnpm build`
2. Start: `pnpm start`
3. Server runs on port specified in environment

## Environment Variables

Create `.env` and `.env.local`:

```env
# Frontend
REACT_APP_FIREBASE_API_KEY=...
REACT_APP_FIREBASE_AUTH_DOMAIN=...
REACT_APP_FIREBASE_PROJECT_ID=...
REACT_APP_FIREBASE_STORAGE_BUCKET=...
REACT_APP_FIREBASE_MESSAGING_SENDER_ID=...
REACT_APP_FIREBASE_APP_ID=...

# Backend
FIREBASE_SERVICE_ACCOUNT=path/to/serviceAccountKey.json
NODE_ENV=production
PORT=8080
```

## Development with Firebase Emulator

For local development without connecting to Firebase:

```bash
# Install Firebase CLI
npm install -g firebase-tools

# Start emulator
firebase emulators:start

# Set environment variables
export FIREBASE_EMULATOR_HOST=localhost:9099
```

## Troubleshooting

### "Failed to resolve import firebase/app"
- Run: `pnpm install`
- Restart dev server: `pnpm run dev`

### "Token verification failed"
- Check service account key is correct
- Verify Firebase project ID matches config
- Check auth middleware is applied

### "Firestore quota exceeded"
- Check Firestore indexes are created
- Optimize queries to use indexed fields
- Consider implementing caching

## Support

For issues:
1. Check [Firebase Documentation](https://firebase.google.com/docs)
2. Review [Security Rules Guide](https://firebase.google.com/docs/firestore/security/start)
3. Check [React Firebase Guide](https://github.com/FirebaseExtended/reactfire)

---

**Created with ❤️ by mansi.dev**
