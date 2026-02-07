import crypto from 'crypto';

// Simple password hashing using crypto (in production use bcryptjs)
export function hashPassword(password: string): string {
  const salt = crypto.randomBytes(16).toString('hex');
  const hash = crypto.pbkdf2Sync(password, salt, 100000, 64, 'sha512').toString('hex');
  return `${salt}:${hash}`;
}

export function verifyPassword(password: string, hash: string): boolean {
  const [salt, originalHash] = hash.split(':');
  const newHash = crypto.pbkdf2Sync(password, salt, 100000, 64, 'sha512').toString('hex');
  return newHash === originalHash;
}

// Simple JWT-like token generation using crypto
const SECRET = process.env.AUTH_SECRET || 'dev-secret-key-change-in-production';

export function generateToken(userId: string, expiresIn: number = 7 * 24 * 60 * 60 * 1000): string {
  const payload = {
    userId,
    iat: Date.now(),
    exp: Date.now() + expiresIn
  };
  const payloadStr = JSON.stringify(payload);
  const signature = crypto
    .createHmac('sha256', SECRET)
    .update(payloadStr)
    .digest('hex');
  return Buffer.from(`${payloadStr}.${signature}`).toString('base64');
}

export function verifyToken(token: string): { userId: string } | null {
  try {
    const decoded = Buffer.from(token, 'base64').toString('utf-8');
    const [payloadStr, signature] = decoded.split('.');
    const expectedSignature = crypto
      .createHmac('sha256', SECRET)
      .update(payloadStr)
      .digest('hex');

    if (signature !== expectedSignature) {
      return null;
    }

    const payload = JSON.parse(payloadStr);
    if (payload.exp < Date.now()) {
      return null;
    }

    return { userId: payload.userId };
  } catch (err) {
    return null;
  }
}

export function generateId(): string {
  return crypto.randomBytes(12).toString('hex');
}
