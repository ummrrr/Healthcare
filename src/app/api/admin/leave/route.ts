import { NextRequest, NextResponse } from 'next/server';
import prisma from '@/lib/db';
import { requireAuth } from '@/lib/auth';
import { createDoctorLeaveWithCascade } from '@/lib/leave-cascade';

export async function GET(req: NextRequest) {
  try {
    const { searchParams } = new URL(req.url);
    const doctorId = searchParams.get('doctorId');

    const where: any = {};
    if (doctorId) where.doctor_id = doctorId;

    const leaveDays = await prisma.leaveDay.findMany({
      where,
      include: {
        doctor: {
          include: { user: { select: { name: true, email: true } } },
        },
      },
      orderBy: { date: 'asc' },
    });

    return NextResponse.json({ success: true, leaveDays });
  } catch (error: any) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
}

export async function POST(req: NextRequest) {
  try {
    const auth = requireAuth(req, ['ADMIN', 'DOCTOR']);
    if (auth.error) {
      return NextResponse.json({ error: auth.error }, { status: auth.status });
    }

    const { doctorId, date, reason } = await req.json();

    if (!doctorId || !date) {
      return NextResponse.json({ error: 'doctorId and date are required' }, { status: 400 });
    }

    // Check if leave already exists
    const existing = await prisma.leaveDay.findFirst({
      where: { doctor_id: doctorId, date },
    });

    if (existing) {
      return NextResponse.json({ error: 'Leave already recorded for this doctor on this date' }, { status: 409 });
    }

    // Trigger leave creation with conflict cascade and patient notification (FR-3, FR-4)
    const result = await createDoctorLeaveWithCascade({
      doctorId,
      dateStr: date,
      reason,
    });

    return NextResponse.json({
      success: true,
      leaveDay: result.leaveDay,
      affectedAppointmentsCount: result.affectedAppointmentsCount,
      affectedAppointments: result.affectedAppointments,
    }, { status: 201 });
  } catch (error: any) {
    console.error('Error creating leave:', error);
    return NextResponse.json({ error: error.message || 'Failed to record leave' }, { status: 500 });
  }
}

export async function DELETE(req: NextRequest) {
  try {
    const auth = requireAuth(req, ['ADMIN', 'DOCTOR']);
    if (auth.error) {
      return NextResponse.json({ error: auth.error }, { status: auth.status });
    }

    const { searchParams } = new URL(req.url);
    const id = searchParams.get('id');

    if (!id) {
      return NextResponse.json({ error: 'id query param is required' }, { status: 400 });
    }

    await prisma.leaveDay.delete({
      where: { id },
    });

    return NextResponse.json({ success: true, message: 'Leave removed successfully' });
  } catch (error: any) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
}
