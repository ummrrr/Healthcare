import { NextRequest, NextResponse } from 'next/server';
import prisma from '@/lib/db';
import { requireAuth } from '@/lib/auth';
import { generatePostVisitSummary } from '@/lib/llm';
import { addDays, addHours } from 'date-fns';

export async function POST(req: NextRequest) {
  try {
    const auth = requireAuth(req, ['DOCTOR', 'ADMIN']);
    if (auth.error || !auth.user) {
      return NextResponse.json({ error: auth.error || 'Unauthorized' }, { status: auth.status });
    }

    const { appointmentId, doctorNotes, prescription, medications } = await req.json();

    if (!appointmentId || !doctorNotes) {
      return NextResponse.json({ error: 'appointmentId and doctorNotes are required' }, { status: 400 });
    }

    const appointment = await prisma.appointment.findUnique({
      where: { id: appointmentId },
      include: { patient: true, doctor: { include: { user: true } } },
    });

    if (!appointment) {
      return NextResponse.json({ error: 'Appointment not found' }, { status: 404 });
    }

    // 1. Generate AI Patient-Friendly Summary (FR-15, FR-21, FR-22, FR-23)
    const prescriptionStr = prescription || (medications ? JSON.stringify(medications) : '');
    const aiSummary = await generatePostVisitSummary(doctorNotes, prescriptionStr);

    // 2. Persist Visit Note in DB
    const visitNote = await prisma.visitNote.upsert({
      where: { appointment_id: appointmentId },
      create: {
        appointment_id: appointmentId,
        doctor_notes: doctorNotes,
        prescription: prescriptionStr,
        llm_patient_summary: JSON.stringify(aiSummary),
      },
      update: {
        doctor_notes: doctorNotes,
        prescription: prescriptionStr,
        llm_patient_summary: JSON.stringify(aiSummary),
      },
    });

    // 3. Mark appointment as COMPLETED
    await prisma.appointment.update({
      where: { id: appointmentId },
      data: { status: 'COMPLETED' },
    });

    // 4. Create Medication Reminders if medications array supplied (FR-11)
    if (Array.isArray(medications) && medications.length > 0) {
      const now = new Date();
      for (const med of medications) {
        if (!med.name) continue;

        let nextTime = addHours(now, 4); // First reminder in 4 hours
        let endDate = med.duration_days ? addDays(now, Number(med.duration_days)) : addDays(now, 7);

        await prisma.medicationReminder.create({
          data: {
            appointment_id: appointment.id,
            patient_id: appointment.patient_id,
            medication: med.name,
            dosage: med.dosage || 'As prescribed',
            frequency: med.frequency || 'TWICE_DAILY',
            next_reminder_at: nextTime,
            end_date: endDate,
            status: 'ACTIVE',
          },
        });
      }
    }

    return NextResponse.json({
      success: true,
      visitNote,
      aiSummary,
    });
  } catch (error: any) {
    console.error('Error submitting visit notes:', error);
    return NextResponse.json({ error: error.message || 'Failed to submit visit notes' }, { status: 500 });
  }
}
