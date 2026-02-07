import { RequestHandler } from 'express';
import { z } from 'zod';
import { userDb } from '../db/database';
import { extractUserFromToken } from './submissions';

const UpdateProfileSchema = z.object({
  name: z.string().min(1, 'Name is required').max(100).optional()
});

export interface UserProfile {
  id: string;
  name: string;
  email: string;
}

export interface ProfileResponse {
  success: boolean;
  message?: string;
  user?: UserProfile;
}

export const handleGetProfile: RequestHandler<any, ProfileResponse> = async (req, res) => {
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

    res.json({
      success: true,
      user: {
        id: user.id,
        name: user.name,
        email: user.email
      }
    });
  } catch (err) {
    console.error('Get profile error:', err);
    res.status(500).json({
      success: false,
      message: 'Server error'
    });
  }
};

export const handleUpdateProfile: RequestHandler<any, ProfileResponse> = async (req, res) => {
  try {
    const userId = extractUserFromToken(req);
    if (!userId) {
      return res.status(401).json({
        success: false,
        message: 'Unauthorized'
      });
    }

    const validation = UpdateProfileSchema.safeParse(req.body);
    if (!validation.success) {
      return res.status(400).json({
        success: false,
        message: validation.error.issues[0]?.message || 'Validation failed'
      });
    }

    const user = userDb.findById(userId);
    if (!user) {
      return res.status(404).json({
        success: false,
        message: 'User not found'
      });
    }

    if (validation.data.name) {
      user.name = validation.data.name;
      user.updatedAt = new Date();
      userDb.update(user);
    }

    res.json({
      success: true,
      message: 'Profile updated successfully',
      user: {
        id: user.id,
        name: user.name,
        email: user.email
      }
    });
  } catch (err) {
    console.error('Update profile error:', err);
    res.status(500).json({
      success: false,
      message: 'Server error'
    });
  }
};
