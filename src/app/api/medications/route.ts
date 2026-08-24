import { NextRequest, NextResponse } from 'next/server';
import prisma from '@/lib/db';
import { requireAuth } from '@/lib/auth';

export async function GET(req: NextRequest) {
  try {
    const auth = requireAuth(req);
    if (auth.error || !auth.user) {
      return NextResponse.json({ error: auth.error || 'Unauthorized' }, { status: auth.status });
    }

    const { searchParams } = new URL(req.url);
    const patientId = searchParams.get('patientId');

    const where: any = {};

    if (auth.user.role === 'PATIENT') {
      where.patient_id = auth.user.userId;
    } else if (patientId) {
      where.patient_id = patientId;
    }

    const reminders = await prisma.medicationReminder.findMany({
      where,
      include: {
        appointment: {
          include: {
            doctor: {
              include: { user: { select: { name: true } } },
            },
          },
        },
      },
      orderBy: { next_reminder_at: 'asc' },
    });

    return NextResponse.json({ success: true, reminders });
  } catch (error: any) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
}

export async function PATCH(req: NextRequest) {
  try {
    const auth = requireAuth(req);
    if (auth.error || !auth.user) {
      return NextResponse.json({ error: auth.error || 'Unauthorized' }, { status: auth.status });
    }

    const { id, status } = await req.json();

    if (!id || !status) {
      return NextResponse.json({ error: 'id and status are required' }, { status: 400 });
    }

    const reminder = await prisma.medicationReminder.update({
      where: { id },
      data: { status },
    });

    return NextResponse.json({ success: true, reminder });
  } catch (error: any) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
}
