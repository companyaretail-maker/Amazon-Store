import type { Request, Response, NextFunction } from 'express';
import type { DecodedIdToken } from 'firebase-admin/auth';
import { adminAuth } from '../lib/firebase-admin.ts';

export interface AuthRequest extends Request {
  user?: DecodedIdToken;
}

const DEFAULT_OWNER_EMAILS = ['companyaretail@gmail.com', 'a1retailco00@gmail.com'];

export const OWNER_EMAILS: string[] = (
  process.env.ADMIN_OWNER_EMAIL?.trim()
    ? process.env.ADMIN_OWNER_EMAIL.split(',')
    : DEFAULT_OWNER_EMAILS
)
  .map((e) => e.trim().toLowerCase())
  .filter(Boolean);

export const OWNER_EMAIL = OWNER_EMAILS[0] || 'companyaretail@gmail.com';

function extractBearerToken(req: Request): string | null {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    return null;
  }
  const token = authHeader.slice('Bearer '.length).trim();
  return token.length > 0 ? token : null;
}

export const requireAuth = async (
  req: AuthRequest,
  res: Response,
  next: NextFunction
) => {
  const token = extractBearerToken(req);
  if (!token) {
    res.status(401).json({ error: 'Unauthorized: Missing token' });
    return;
  }

  try {
    const decodedToken = await adminAuth.verifyIdToken(token);
    req.user = decodedToken;
    next();
  } catch (error) {
    console.error('Error verifying Firebase ID token:', error);
    res.status(401).json({ error: 'Unauthorized: Invalid token' });
  }
};

export const requireOwner = async (
  req: AuthRequest,
  res: Response,
  next: NextFunction
) => {
  const token = extractBearerToken(req);
  if (!token) {
    res.status(401).json({ error: 'Unauthorized: Owner sign-in required' });
    return;
  }

  try {
    const decodedToken = await adminAuth.verifyIdToken(token);
    const email = (decodedToken.email || '').trim().toLowerCase();
    if (!email || decodedToken.email_verified !== true || !OWNER_EMAILS.includes(email)) {
      res.status(403).json({ error: 'Forbidden: Store owner account required' });
      return;
    }
    req.user = decodedToken;
    next();
  } catch (error) {
    console.error('Error verifying owner Firebase ID token:', error);
    res.status(401).json({ error: 'Unauthorized: Invalid or expired session token' });
  }
};

export const optionalAuth = async (
  req: AuthRequest,
  _res: Response,
  next: NextFunction
) => {
  const token = extractBearerToken(req);
  if (!token) {
    next();
    return;
  }

  try {
    const decodedToken = await adminAuth.verifyIdToken(token);
    req.user = decodedToken;
  } catch {
    // Allow guest checkout fallback if token is absent or expired
  }
  next();
};
