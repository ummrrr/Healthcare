import { NextRequest, NextResponse } from 'next/server';
import prisma from '@/lib/db';
import { hashPassword, signToken } from '@/lib/auth';

export async function POST(req: NextRequest) {
  try {
    const { name, email, password, role = 'PATIENT', phone, specialisation, slot_duration_mins, working_hours } = await req.json();

    if (!name || !email || !password) {
      return NextResponse.json({ error: 'Name, email, and password are required' }, { status: 400 });
    }

    const existingUser = await prisma.user.findUnique({
      where: { email: email.toLowerCase().trim() },
    });

    if (existingUser) {
      return NextResponse.json({ error: 'User with this email already exists' }, { status: 409 });
    }

    const password_hash = await hashPassword(password);

    const user = await prisma.user.create({
      data: {
        name,
        email: email.toLowerCase().trim(),
        password_hash,
        role: role.toUpperCase(),
        phone: phone || null,
      },
    });

    let doctorProfile = null;
    if (user.role === 'DOCTOR') {
      doctorProfile = await prisma.doctor.create({
        data: {
          user_id: user.id,
          specialisation: specialisation || 'General Medicine',
          slot_duration_mins: Number(slot_duration_mins) || 30,
          working_hours: working_hours
            ? JSON.stringify(working_hours)
            : JSON.stringify({ days: [1, 2, 3, 4, 5], start: '09:00', end: '17:00' }),
        },
      });
    }

    const token = signToken({
      userId: user.id,
      email: user.email,
      role: user.role as any,
      name: user.name,
      doctorId: doctorProfile?.id,
    });

    const response = NextResponse.json({
      success: true,
      user: {
        id: user.id,
        name: user.name,
        email: user.email,
        role: user.role,
        doctorId: doctorProfile?.id,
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
    console.error('Registration error:', error);
    return NextResponse.json({ error: error.message || 'Registration failed' }, { status: 500 });
  }
}
