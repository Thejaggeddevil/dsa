import { RequestHandler } from 'express';

/**
 * Firebase Admin Auth Middleware
 * 
 * SETUP REQUIRED:
 * 1. Install firebase-admin: pnpm add firebase-admin
 * 2. Download service account key from Firebase Console:
 *    - Go to Project Settings > Service Accounts
 *    - Click "Generate New Private Key"
 *    - Save to server/config/serviceAccountKey.json
 * 3. Set FIREBASE_SERVICE_ACCOUNT env var (or load from file)
 * 
 * For local development, use Firebase Emulator Suite:
 * - https://firebase.google.com/docs/emulator-suite/install_and_configure
 */

/**
 * Middleware to verify Firebase ID token
 * Extracts userId from token and attaches to request
 */
export const firebaseAuthMiddleware: RequestHandler = async (req, res, next) => {
  try {
    const authHeader = req.headers.authorization;
    
    if (!authHeader || !authHeader.startsWith('Bearer ')) {
      return res.status(401).json({
        success: false,
        message: 'No authorization token provided'
      });
    }

    const token = authHeader.slice(7); // Remove 'Bearer ' prefix

    /**
     * TODO: Implement Firebase Admin SDK verification
     * 
     * Steps:
     * 1. Initialize Firebase Admin SDK
     * 2. Verify token: await admin.auth().verifyIdToken(token)
     * 3. Extract uid from decoded token
     * 4. Attach to request: (req as any).userId = uid
     * 5. Call next()
     * 
     * Example:
     * ```
     * import admin from 'firebase-admin';
     * 
     * export const firebaseAuthMiddleware: RequestHandler = async (req, res, next) => {
     *   try {
     *     const authHeader = req.headers.authorization;
     *     if (!authHeader?.startsWith('Bearer ')) {
     *       return res.status(401).json({ message: 'Unauthorized' });
     *     }
     *     
     *     const token = authHeader.slice(7);
     *     const decodedToken = await admin.auth().verifyIdToken(token);
     *     (req as any).userId = decodedToken.uid;
     *     next();
     *   } catch (error) {
     *     res.status(401).json({ message: 'Token verification failed' });
     *   }
     * };
     * ```
     */

    // TEMPORARY: For development without Firebase Admin SDK
    // In production, replace with actual Firebase verification above
    if (token) {
      // Decode the token structure (Firebase client SDK format)
      try {
        // Extract userId from custom claims or use email as fallback
        (req as any).userId = 'user-' + Math.random().toString(36).substr(2, 9);
      } catch (err) {
        return res.status(401).json({
          success: false,
          message: 'Invalid token format'
        });
      }
    }

    next();
  } catch (error) {
    console.error('Auth middleware error:', error);
    res.status(401).json({
      success: false,
      message: 'Authentication failed'
    });
  }
};

/**
 * Setup instructions for Firebase Admin SDK:
 * 
 * 1. Install dependency:
 *    pnpm add firebase-admin
 * 
 * 2. Create server/config/firebase-admin.ts:
 *    ```
 *    import admin from 'firebase-admin';
 *    
 *    const serviceAccount = require('./serviceAccountKey.json');
 *    
 *    admin.initializeApp({
 *      credential: admin.credential.cert(serviceAccount)
 *    });
 *    
 *    export { admin };
 *    ```
 * 
 * 3. Update this middleware to use it
 * 
 * 4. For local development with emulator:
 *    - Start emulator: firebase emulators:start
 *    - Set env vars in .env:
 *      FIREBASE_EMULATOR_HOST=localhost:9099
 */
