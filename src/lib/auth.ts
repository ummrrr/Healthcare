import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import { NextRequest, NextResponse } from 'next/server';
import prisma from './db';

const JWT_SECRET = process.env.JWT_SECRET || 'healthcare-secure-default-secret-key';

export interface TokenPayload {
  userId: string;
  email: string;
  role: 'PATIENT' | 'DOCTOR' | 'ADMIN';
  name: string;
  doctorId?: string;
}

export async function hashPassword(password: string): Promise<string> {
  const salt = await bcrypt.genSalt(10);
  return bcrypt.hash(password, salt);
}

export async function comparePassword(password: string, hash: string): Promise<boolean> {
  return bcrypt.compare(password, hash);
}

export function signToken(payload: TokenPayload): string {
  return jwt.sign(payload, JWT_SECRET, { expiresIn: '7d' });
}

export function verifyToken(token: string): TokenPayload | null {
  try {
    return jwt.verify(token, JWT_SECRET) as TokenPayload;
  } catch {
    return null;
  }
}

export function getTokenFromRequest(req: NextRequest): string | null {
  const authHeader = req.headers.get('authorization');
  if (authHeader && authHeader.startsWith('Bearer ')) {
    return authHeader.substring(7);
  }
  const cookieToken = req.cookies.get('token')?.value;
  if (cookieToken) return cookieToken;
  return null;
}

export function getAuthenticatedUser(req: NextRequest): TokenPayload | null {
  const token = getTokenFromRequest(req);
  if (!token) return null;
  return verifyToken(token);
}

export function requireAuth(req: NextRequest, allowedRoles?: ('PATIENT' | 'DOCTOR' | 'ADMIN')[]) {
  const user = getAuthenticatedUser(req);
  if (!user) {
    return { error: 'Unauthorized: Authentication required', status: 401, user: null };
  }
  if (allowedRoles && !allowedRoles.includes(user.role)) {
    return { error: 'Forbidden: Insufficient permissions for this role', status: 403, user: null };
  }
  return { error: null, status: 200, user };
}
