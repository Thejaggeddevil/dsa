import { RequestHandler } from 'express';
import { z } from 'zod';
import { userDb, streakDb, sessionDb } from '../db/database';
import { hashPassword, verifyPassword, generateToken, generateId } from '../auth/utils';
import { User } from '../db/schema';

const SignupSchema = z.object({
  name: z.string().min(1, 'Name is required').max(100),
  email: z.string().email('Invalid email'),
  password: z.string().min(6, 'Password must be at least 6 characters')
});

const LoginSchema = z.object({
  email: z.string().email('Invalid email'),
  password: z.string().min(1, 'Password is required')
});

export interface AuthResponse {
  success: boolean;
  message?: string;
  user?: {
    id: string;
    name: string;
    email: string;
  };
  token?: string;
}

export const handleSignup: RequestHandler<any, AuthResponse> = async (req, res) => {
  try {
    const validation = SignupSchema.safeParse(req.body);
    if (!validation.success) {
      return res.status(400).json({
        success: false,
        message: validation.error.issues[0]?.message || 'Validation failed'
      });
    }

    const { name, email, password } = validation.data;

    // Check if user exists
    if (userDb.findByEmail(email)) {
      return res.status(409).json({
        success: false,
        message: 'Email already registered'
      });
    }

    // Create user
    const userId = generateId();
    const user: User = {
      id: userId,
      name,
      email,
      passwordHash: hashPassword(password),
      createdAt: new Date(),
      updatedAt: new Date()
    };

    userDb.create(user);

    // Initialize streak for user
    streakDb.getOrCreate(userId);

    // Generate token
    const token = generateToken(userId);

    // Create session
    const sessionId = generateId();
    sessionDb.create({
      id: sessionId,
      userId,
      token,
      createdAt: new Date(),
      expiresAt: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000)
    });

    res.status(201).json({
      success: true,
      message: 'Account created successfully',
      user: {
        id: user.id,
        name: user.name,
        email: user.email
      },
      token
    });
  } catch (err) {
    console.error('Signup error:', err);
    res.status(500).json({
      success: false,
      message: 'Server error'
    });
  }
};

export const handleLogin: RequestHandler<any, AuthResponse> = async (req, res) => {
  try {
    const validation = LoginSchema.safeParse(req.body);
    if (!validation.success) {
      return res.status(400).json({
        success: false,
        message: validation.error.issues[0]?.message || 'Validation failed'
      });
    }

    const { email, password } = validation.data;

    // Find user
    const user = userDb.findByEmail(email);
    if (!user || !verifyPassword(password, user.passwordHash)) {
      return res.status(401).json({
        success: false,
        message: 'Invalid email or password'
      });
    }

    // Generate token
    const token = generateToken(user.id);

    // Create session
    const sessionId = generateId();
    sessionDb.create({
      id: sessionId,
      userId: user.id,
      token,
      createdAt: new Date(),
      expiresAt: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000)
    });

    res.json({
      success: true,
      message: 'Login successful',
      user: {
        id: user.id,
        name: user.name,
        email: user.email
      },
      token
    });
  } catch (err) {
    console.error('Login error:', err);
    res.status(500).json({
      success: false,
      message: 'Server error'
    });
  }
};

export interface ValidateResponse {
  valid: boolean;
  user?: {
    id: string;
    name: string;
    email: string;
  };
}

export const handleValidateToken: RequestHandler<any, ValidateResponse> = async (req, res) => {
  try {
    const token = req.headers.authorization?.replace('Bearer ', '');

    if (!token) {
      return res.status(401).json({
        valid: false
      });
    }

    const session = sessionDb.findByToken(token);
    if (!session || new Date() > session.expiresAt) {
      return res.status(401).json({
        valid: false
      });
    }

    const user = userDb.findById(session.userId);
    if (!user) {
      return res.status(401).json({
        valid: false
      });
    }

    res.json({
      valid: true,
      user: {
        id: user.id,
        name: user.name,
        email: user.email
      }
    });
  } catch (err) {
    console.error('Validate error:', err);
    res.status(500).json({
      valid: false
    });
  }
};

export const handleLogout: RequestHandler = async (req, res) => {
  try {
    const token = req.headers.authorization?.replace('Bearer ', '');
    if (token) {
      const session = sessionDb.findByToken(token);
      if (session) {
        sessionDb.delete(session.id);
      }
    }

    res.json({
      success: true,
      message: 'Logged out successfully'
    });
  } catch (err) {
    console.error('Logout error:', err);
    res.status(500).json({
      success: false,
      message: 'Server error'
    });
  }
};
