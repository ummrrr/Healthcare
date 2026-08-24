import { NextRequest, NextResponse } from 'next/server';
import { holdAppointmentSlot } from '@/lib/scheduling';
import { requireAuth } from '@/lib/auth';

export async function POST(req: NextRequest) {
  try {
    const auth = requireAuth(req, ['PATIENT', 'ADMIN']);
    if (auth.error || !auth.user) {
      return NextResponse.json({ error: auth.error || 'Unauthorized' }, { status: auth.status });
    }

    const { doctorId, slotStart, slotEnd, holdDurationMinutes = 10 } = await req.json();

    if (!doctorId || !slotStart || !slotEnd) {
      return NextResponse.json({ error: 'doctorId, slotStart, and slotEnd are required' }, { status: 400 });
    }

    const holdAppointment = await holdAppointmentSlot({
      patientId: auth.user.userId,
      doctorId,
      slotStart: new Date(slotStart),
      slotEnd: new Date(slotEnd),
      holdDurationMinutes,
    });

    return NextResponse.json({
      success: true,
      appointmentId: holdAppointment.id,
      heldUntil: holdAppointment.held_until,
    });
  } catch (error: any) {
    console.error('Slot hold error:', error);
    return NextResponse.json({ error: error.message || 'Failed to place slot hold' }, { status: 409 });
  }
}
