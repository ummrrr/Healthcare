import { NextRequest, NextResponse } from 'next/server';
import prisma from '@/lib/db';
import { requireAuth } from '@/lib/auth';
import { sendNotification } from '@/lib/notifications';
import { updateGoogleCalendarEvent, deleteGoogleCalendarEvent } from '@/lib/google-calendar';

export async function GET(req: NextRequest, { params }: { params: { id: string } }) {
  try {
    const auth = requireAuth(req);
    if (auth.error || !auth.user) {
      return NextResponse.json({ error: auth.error || 'Unauthorized' }, { status: auth.status });
    }

    const appointment = await prisma.appointment.findUnique({
      where: { id: params.id },
      include: {
        patient: true,
        doctor: { include: { user: true } },
        symptom_form: true,
        visit_note: true,
        medication_reminders: true,
      },
    });

    if (!appointment) {
      return NextResponse.json({ error: 'Appointment not found' }, { status: 404 });
    }

    // RBAC check
    if (auth.user.role === 'PATIENT' && appointment.patient_id !== auth.user.userId) {
      return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
    }

    return NextResponse.json({ success: true, appointment });
  } catch (error: any) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
}

export async function PATCH(req: NextRequest, { params }: { params: { id: string } }) {
  try {
    const auth = requireAuth(req);
    if (auth.error || !auth.user) {
      return NextResponse.json({ error: auth.error || 'Unauthorized' }, { status: auth.status });
    }

    const { action, slotStart, slotEnd } = await req.json();

    const appointment = await prisma.appointment.findUnique({
      where: { id: params.id },
      include: {
        patient: true,
        doctor: { include: { user: true } },
      },
    });

    if (!appointment) {
      return NextResponse.json({ error: 'Appointment not found' }, { status: 404 });
    }

    // RBAC check
    if (auth.user.role === 'PATIENT' && appointment.patient_id !== auth.user.userId) {
      return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
    }

    const gcalToken = req.cookies.get('gcal_token')?.value;

    if (action === 'CANCEL') {
      const updated = await prisma.appointment.update({
        where: { id: params.id },
        data: { status: 'CANCELLED' },
      });

      // Delete Google Calendar Event (FR-16, FR-26)
      if (appointment.calendar_event_id_patient) {
        await deleteGoogleCalendarEvent(appointment.calendar_event_id_patient, gcalToken);
      }

      // Send cancellation emails (FR-24)
      await sendNotification({
        appointmentId: appointment.id,
        recipientEmail: appointment.patient.email,
        type: 'CANCELLATION',
        subject: `Appointment Cancelled: Dr. ${appointment.doctor.user.name}`,
        html: `<p>Your appointment with Dr. ${appointment.doctor.user.name} on ${new Date(appointment.slot_start).toLocaleString()} has been cancelled.</p>`,
      });

      await sendNotification({
        appointmentId: appointment.id,
        recipientEmail: appointment.doctor.user.email,
        type: 'CANCELLATION',
        subject: `Appointment Cancelled by Patient: ${appointment.patient.name}`,
        html: `<p>The appointment with ${appointment.patient.name} on ${new Date(appointment.slot_start).toLocaleString()} has been cancelled.</p>`,
      });

      return NextResponse.json({ success: true, appointment: updated });
    }

    if (action === 'RESCHEDULE') {
      if (!slotStart || !slotEnd) {
        return NextResponse.json({ error: 'slotStart and slotEnd required for reschedule' }, { status: 400 });
      }

      // Check slot conflict
      const conflict = await prisma.appointment.findFirst({
        where: {
          doctor_id: appointment.doctor_id,
          slot_start: new Date(slotStart),
          status: 'CONFIRMED',
          id: { not: appointment.id },
        },
      });

      if (conflict) {
        return NextResponse.json({ error: 'Selected time slot is already booked' }, { status: 409 });
      }

      const updated = await prisma.appointment.update({
        where: { id: params.id },
        data: {
          slot_start: new Date(slotStart),
          slot_end: new Date(slotEnd),
          status: 'CONFIRMED',
        },
      });

      // Update Google Calendar Event (FR-16, FR-26)
      if (appointment.calendar_event_id_patient) {
        await updateGoogleCalendarEvent(
          appointment.calendar_event_id_patient,
          new Date(slotStart),
          new Date(slotEnd),
          gcalToken
        );
      }

      // Send update notifications
      await sendNotification({
        appointmentId: appointment.id,
        recipientEmail: appointment.patient.email,
        type: 'BOOKING_CONFIRMATION',
        subject: `Appointment Rescheduled: Dr. ${appointment.doctor.user.name}`,
        html: `<p>Your appointment with Dr. ${appointment.doctor.user.name} has been rescheduled to <strong>${new Date(slotStart).toLocaleString()}</strong>.</p>`,
      });

      return NextResponse.json({ success: true, appointment: updated });
    }

    return NextResponse.json({ error: 'Invalid action' }, { status: 400 });
  } catch (error: any) {
    return NextResponse.json({ error: error.message || 'Action failed' }, { status: 500 });
  }
}
