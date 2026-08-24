import { NextRequest, NextResponse } from 'next/server';
import prisma from '@/lib/db';
import { requireAuth } from '@/lib/auth';
import { confirmAppointmentBooking } from '@/lib/scheduling';
import { analyzePreVisitSymptoms } from '@/lib/llm';
import { sendNotification, generateIcsInvite, getBookingConfirmationEmailHtml } from '@/lib/notifications';
import { createGoogleCalendarEvent } from '@/lib/google-calendar';

export async function GET(req: NextRequest) {
  try {
    const auth = requireAuth(req);
    if (auth.error || !auth.user) {
      return NextResponse.json({ error: auth.error || 'Unauthorized' }, { status: auth.status });
    }

    const { searchParams } = new URL(req.url);
    const status = searchParams.get('status');

    const where: any = {};
    if (status) {
      where.status = status;
    }

    // RBAC: Patient sees their own, Doctor sees theirs, Admin sees all
    if (auth.user.role === 'PATIENT') {
      where.patient_id = auth.user.userId;
    } else if (auth.user.role === 'DOCTOR') {
      if (!auth.user.doctorId) {
        const doc = await prisma.doctor.findUnique({ where: { user_id: auth.user.userId } });
        if (doc) where.doctor_id = doc.id;
      } else {
        where.doctor_id = auth.user.doctorId;
      }
    }

    const appointments = await prisma.appointment.findMany({
      where,
      include: {
        patient: { select: { id: true, name: true, email: true, phone: true } },
        doctor: {
          include: {
            user: { select: { id: true, name: true, email: true } },
          },
        },
        symptom_form: true,
        visit_note: true,
        medication_reminders: true,
      },
      orderBy: { slot_start: 'asc' },
    });

    return NextResponse.json({ success: true, appointments });
  } catch (error: any) {
    console.error('Error fetching appointments:', error);
    return NextResponse.json({ error: error.message || 'Failed to fetch appointments' }, { status: 500 });
  }
}

export async function POST(req: NextRequest) {
  try {
    const auth = requireAuth(req, ['PATIENT', 'ADMIN']);
    if (auth.error || !auth.user) {
      return NextResponse.json({ error: auth.error || 'Unauthorized' }, { status: auth.status });
    }

    const {
      appointmentId,
      doctorId,
      slotStart,
      slotEnd,
      symptomsText,
      patientIdOverride,
    } = await req.json();

    if (!doctorId || !slotStart || !slotEnd || !symptomsText) {
      return NextResponse.json(
        { error: 'doctorId, slotStart, slotEnd, and symptomsText are required' },
        { status: 400 }
      );
    }

    const patientId = (auth.user.role === 'ADMIN' && patientIdOverride) ? patientIdOverride : auth.user.userId;

    // 1. Transactionally confirm the booking to prevent double-booking (FR-17)
    const appointment = await confirmAppointmentBooking({
      appointmentId,
      patientId,
      doctorId,
      slotStart: new Date(slotStart),
      slotEnd: new Date(slotEnd),
      symptomsText,
    });

    // 2. Perform AI Pre-Visit Symptom Analysis (FR-20, FR-22, FR-23)
    try {
      const preVisitAnalysis = await analyzePreVisitSymptoms(symptomsText);
      await prisma.symptomForm.update({
        where: { appointment_id: appointment.id },
        data: {
          urgency_level: preVisitAnalysis.urgency_level,
          llm_summary: JSON.stringify(preVisitAnalysis),
        },
      });
    } catch (llmErr) {
      console.warn('AI symptom analysis encountered error, fallback recorded:', llmErr);
    }

    // 3. Query full details for notification & calendar sync (FR-9, FR-24, FR-26)
    const fullAppointment = await prisma.appointment.findUnique({
      where: { id: appointment.id },
      include: {
        patient: true,
        doctor: { include: { user: true } },
        symptom_form: true,
      },
    });

    if (fullAppointment) {
      // 3a. Sync to Google Calendar API (FR-26)
      const gcalToken = req.cookies.get('gcal_token')?.value;
      const gcalResult = await createGoogleCalendarEvent({
        summary: `Medical Consultation: Dr. ${fullAppointment.doctor.user.name}`,
        description: `Healthcare Consultation with Dr. ${fullAppointment.doctor.user.name} (${fullAppointment.doctor.specialisation}).\nSymptoms: ${symptomsText}`,
        startTime: new Date(fullAppointment.slot_start),
        endTime: new Date(fullAppointment.slot_end),
        patientEmail: fullAppointment.patient.email,
        patientName: fullAppointment.patient.name,
        doctorEmail: fullAppointment.doctor.user.email,
        doctorName: fullAppointment.doctor.user.name,
      }, gcalToken);

      // Persist Calendar Event IDs in DB (Section 5)
      await prisma.appointment.update({
        where: { id: fullAppointment.id },
        data: {
          calendar_event_id_patient: gcalResult.eventId,
          calendar_event_id_doctor: gcalResult.eventId,
        },
      });

      // 3b. Generate iCal invite (.ics)
      const icsInvite = generateIcsInvite({
        title: `Medical Consultation: Dr. ${fullAppointment.doctor.user.name}`,
        description: `Healthcare Consultation with Dr. ${fullAppointment.doctor.user.name} (${fullAppointment.doctor.specialisation}).\nSymptoms Summary: ${symptomsText.slice(0, 100)}`,
        startTime: new Date(fullAppointment.slot_start),
        endTime: new Date(fullAppointment.slot_end),
        attendeeEmail: fullAppointment.patient.email,
        attendeeName: fullAppointment.patient.name,
      });

      // 3c. Send Confirmation Email to Patient (FR-24)
      const patientEmailHtml = getBookingConfirmationEmailHtml({
        patientName: fullAppointment.patient.name,
        doctorName: fullAppointment.doctor.user.name,
        specialisation: fullAppointment.doctor.specialisation,
        slotStart: new Date(fullAppointment.slot_start),
        slotEnd: new Date(fullAppointment.slot_end),
        appointmentId: fullAppointment.id,
      });

      await sendNotification({
        appointmentId: fullAppointment.id,
        recipientEmail: fullAppointment.patient.email,
        type: 'BOOKING_CONFIRMATION',
        subject: `Booking Confirmed: Dr. ${fullAppointment.doctor.user.name} - ${fullAppointment.doctor.specialisation}`,
        html: patientEmailHtml,
        icsInvite,
      });

      // Send Confirmation Notification to Doctor
      await sendNotification({
        appointmentId: fullAppointment.id,
        recipientEmail: fullAppointment.doctor.user.email,
        type: 'BOOKING_CONFIRMATION',
        subject: `New Appointment: ${fullAppointment.patient.name}`,
        html: `<p>New appointment scheduled with <strong>${fullAppointment.patient.name}</strong>.</p><p>Time: ${new Date(fullAppointment.slot_start).toLocaleString()}</p>`,
        icsInvite,
      });
    }

    return NextResponse.json({
      success: true,
      appointment: fullAppointment,
    }, { status: 201 });
  } catch (error: any) {
    console.error('Booking confirmation failed:', error);
    return NextResponse.json({ error: error.message || 'Failed to confirm booking' }, { status: 409 });
  }
}
