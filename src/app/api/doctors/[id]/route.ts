import { NextRequest, NextResponse } from 'next/server';
import prisma from '@/lib/db';
import { requireAuth } from '@/lib/auth';

export async function GET(req: NextRequest, { params }: { params: { id: string } }) {
  try {
    const doctor = await prisma.doctor.findUnique({
      where: { id: params.id },
      include: {
        user: { select: { id: true, name: true, email: true, phone: true } },
        leave_days: true,
      },
    });

    if (!doctor) {
      return NextResponse.json({ error: 'Doctor not found' }, { status: 404 });
    }

    return NextResponse.json({ success: true, doctor });
  } catch (error: any) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
}

export async function PATCH(req: NextRequest, { params }: { params: { id: string } }) {
  try {
    const auth = requireAuth(req, ['ADMIN', 'DOCTOR']);
    if (auth.error) {
      return NextResponse.json({ error: auth.error }, { status: auth.status });
    }

    const { specialisation, slot_duration_mins, working_hours, bio, room_number, is_active, name } = await req.json();

    const updateData: any = {};
    if (specialisation !== undefined) updateData.specialisation = specialisation;
    if (slot_duration_mins !== undefined) updateData.slot_duration_mins = Number(slot_duration_mins);
    if (working_hours !== undefined) {
      updateData.working_hours = typeof working_hours === 'string' ? working_hours : JSON.stringify(working_hours);
    }
    if (bio !== undefined) updateData.bio = bio;
    if (room_number !== undefined) updateData.room_number = room_number;
    if (is_active !== undefined) updateData.is_active = Boolean(is_active);

    const doctor = await prisma.doctor.update({
      where: { id: params.id },
      data: updateData,
      include: { user: true },
    });

    if (name) {
      await prisma.user.update({
        where: { id: doctor.user_id },
        data: { name },
      });
    }

    return NextResponse.json({ success: true, doctor });
  } catch (error: any) {
    return NextResponse.json({ error: error.message || 'Failed to update doctor' }, { status: 500 });
  }
}
