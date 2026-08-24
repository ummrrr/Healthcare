import { NextRequest, NextResponse } from 'next/server';
import prisma from '@/lib/db';
import { requireAuth, hashPassword } from '@/lib/auth';

export async function GET(req: NextRequest) {
  try {
    const { searchParams } = new URL(req.url);
    const search = searchParams.get('search') || '';
    const specialisation = searchParams.get('specialisation') || '';
    const all = searchParams.get('all') === 'true'; // Admin viewing active & inactive

    const where: any = {};

    if (!all) {
      where.is_active = true;
    }

    if (specialisation && specialisation !== 'All') {
      where.specialisation = { contains: specialisation };
    }

    if (search) {
      where.OR = [
        { specialisation: { contains: search } },
        { user: { name: { contains: search } } },
        { bio: { contains: search } },
      ];
    }

    const doctors = await prisma.doctor.findMany({
      where,
      include: {
        user: {
          select: {
            id: true,
            name: true,
            email: true,
            phone: true,
          },
        },
        leave_days: true,
      },
      orderBy: {
        created_at: 'desc',
      },
    });

    return NextResponse.json({ success: true, doctors });
  } catch (error: any) {
    console.error('Error fetching doctors:', error);
    return NextResponse.json({ error: error.message || 'Failed to fetch doctors' }, { status: 500 });
  }
}

export async function POST(req: NextRequest) {
  try {
    // Admin only
    const auth = requireAuth(req, ['ADMIN']);
    if (auth.error) {
      return NextResponse.json({ error: auth.error }, { status: auth.status });
    }

    const {
      name,
      email,
      password,
      specialisation,
      slot_duration_mins = 30,
      working_hours,
      bio,
      room_number,
      phone,
    } = await req.json();

    if (!name || !email || !specialisation) {
      return NextResponse.json({ error: 'Name, email, and specialisation are required' }, { status: 400 });
    }

    const existing = await prisma.user.findUnique({ where: { email: email.toLowerCase().trim() } });
    if (existing) {
      return NextResponse.json({ error: 'A user with this email already exists' }, { status: 409 });
    }

    const password_hash = await hashPassword(password || 'doctor123');

    const result = await prisma.$transaction(async (tx) => {
      const user = await tx.user.create({
        data: {
          name,
          email: email.toLowerCase().trim(),
          password_hash,
          role: 'DOCTOR',
          phone: phone || null,
        },
      });

      const doctor = await tx.doctor.create({
        data: {
          user_id: user.id,
          specialisation,
          slot_duration_mins: Number(slot_duration_mins) || 30,
          working_hours: typeof working_hours === 'string' ? working_hours : JSON.stringify(working_hours || { days: [1, 2, 3, 4, 5], start: '09:00', end: '17:00' }),
          bio: bio || null,
          room_number: room_number || null,
          is_active: true,
        },
        include: { user: true },
      });

      return doctor;
    });

    return NextResponse.json({ success: true, doctor: result }, { status: 201 });
  } catch (error: any) {
    console.error('Error creating doctor:', error);
    return NextResponse.json({ error: error.message || 'Failed to create doctor' }, { status: 500 });
  }
}
