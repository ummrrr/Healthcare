import { NextRequest, NextResponse } from 'next/server';
import prisma from '@/lib/db';
import { comparePassword, signToken } from '@/lib/auth';

const DEMO_USERS = [
  { id: 'demo-admin-1', email: 'admin@clinic.com', password: 'admin123', name: 'Dr. Arjun Verma', role: 'ADMIN' },
  { id: 'demo-doc-1', email: 'dr.priya@clinic.com', password: 'password123', name: 'Dr. Priya Sharma', role: 'DOCTOR', doctorId: 'doc-id-1' },
  { id: 'demo-doc-2', email: 'dr.rohan@clinic.com', password: 'password123', name: 'Dr. Rohan Desai', role: 'DOCTOR', doctorId: 'doc-id-2' },
  { id: 'demo-doc-3', email: 'dr.ananya@clinic.com', password: 'password123', name: 'Dr. Ananya Singh', role: 'DOCTOR', doctorId: 'doc-id-3' },
  { id: 'demo-pat-1', email: 'patient.rahul@example.com', password: 'password123', name: 'Rahul Kumar', role: 'PATIENT' },
  { id: 'demo-pat-2', email: 'patient.neha@example.com', password: 'password123', name: 'Neha Gupta', role: 'PATIENT' }
];

export async function POST(req: NextRequest) {
  try {
    const { email, password } = await req.json();

    if (!email || !password) {
      return NextResponse.json({ error: 'Email and password are required' }, { status: 400 });
    }

    const cleanEmail = email.toLowerCase().trim();

    // 1. DEMO SIMULATION INTERCEPT (Bypasses DB entirely)
    const demoUser = DEMO_USERS.find(u => u.email === cleanEmail && u.password === password);
    if (demoUser) {
      const token = signToken({
        userId: demoUser.id,
        email: demoUser.email,
        role: demoUser.role as any,
        name: demoUser.name,
        doctorId: demoUser.doctorId,
      });

      const response = NextResponse.json({
        success: true,
        user: {
          id: demoUser.id,
          name: demoUser.name,
          email: demoUser.email,
          role: demoUser.role,
          doctorId: demoUser.doctorId,
        },
        token,
      });

      response.cookies.set('token', token, {
        httpOnly: false,
        secure: process.env.NODE_ENV === 'production',
        sameSite: 'lax',
        maxAge: 60 * 60 * 24 * 7,
        path: '/',
      });

      return response;
    }

    // 2. Real Database Fallback (if real user registers)
    const user = await prisma.user.findUnique({
      where: { email: cleanEmail },
      include: { doctor_profile: true },
    });

    if (!user) {
      return NextResponse.json({ error: 'Invalid email or password' }, { status: 401 });
    }

    const isMatch = await comparePassword(password, user.password_hash);
    if (!isMatch) {
      return NextResponse.json({ error: 'Invalid email or password' }, { status: 401 });
    }

    const token = signToken({
      userId: user.id,
      email: user.email,
      role: user.role as any,
      name: user.name,
      doctorId: user.doctor_profile?.id,
    });

    const response = NextResponse.json({
      success: true,
      user: {
        id: user.id,
        name: user.name,
        email: user.email,
        role: user.role,
        doctorId: user.doctor_profile?.id,
      },
      token,
    });

    response.cookies.set('token', token, {
      httpOnly: false,
      secure: process.env.NODE_ENV === 'production',
      sameSite: 'lax',
      maxAge: 60 * 60 * 24 * 7,
      path: '/',
    });

    return response;
  } catch (error: any) {
    console.error('Login error:', error);
    return NextResponse.json({ error: error.message || 'Login failed' }, { status: 500 });
  }
}
