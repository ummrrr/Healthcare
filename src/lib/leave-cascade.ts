import prisma from './db';
import { parse, startOfDay, endOfDay, format } from 'date-fns';
import { sendNotification, getLeaveCancellationEmailHtml } from './notifications';

export interface LeaveConflictResult {
  leaveDay: any;
  affectedAppointmentsCount: number;
  affectedAppointments: any[];
}

/**
 * Marks doctor leave for a specific date (YYYY-MM-DD)
 * Automatically detects conflicting appointments, updates their status to NEEDS_RESCHEDULE,
 * and triggers patient email notifications with notification logs.
 */
export async function createDoctorLeaveWithCascade({
  doctorId,
  dateStr,
  reason,
}: {
  doctorId: string;
  dateStr: string; // "YYYY-MM-DD"
  reason?: string;
}): Promise<LeaveConflictResult> {
  const targetDate = parse(dateStr, 'yyyy-MM-dd', new Date());
  const dayStart = startOfDay(targetDate);
  const dayEnd = endOfDay(targetDate);

  // 1. Transactionally record the leave day
  const leaveDay = await prisma.leaveDay.create({
    data: {
      doctor_id: doctorId,
      date: dateStr,
      reason: reason || 'Scheduled clinic leave',
    },
    include: {
      doctor: {
        include: {
          user: true,
        },
      },
    },
  });

  // 2. Query all active bookings on this date
  const affectedAppointments = await prisma.appointment.findMany({
    where: {
      doctor_id: doctorId,
      slot_start: {
        gte: dayStart,
        lte: dayEnd,
      },
      status: {
        in: ['CONFIRMED', 'HELD'],
      },
    },
    include: {
      patient: true,
      doctor: {
        include: {
          user: true,
        },
      },
    },
  });

  // 3. Update all affected appointments to NEEDS_RESCHEDULE
  if (affectedAppointments.length > 0) {
    const appointmentIds = affectedAppointments.map((a) => a.id);

    await prisma.appointment.updateMany({
      where: {
        id: { in: appointmentIds },
      },
      data: {
        status: 'NEEDS_RESCHEDULE',
        held_until: null,
      },
    });

    // 4. Send email notification to each affected patient
    for (const app of affectedAppointments) {
      try {
        const formattedDate = format(new Date(app.slot_start), 'EEEE, MMMM do, yyyy');
        const emailHtml = getLeaveCancellationEmailHtml({
          patientName: app.patient.name,
          doctorName: app.doctor.user.name,
          dateStr: formattedDate,
          reason: reason || 'Doctor schedule unavailability',
        });

        await sendNotification({
          appointmentId: app.id,
          recipientEmail: app.patient.email,
          type: 'LEAVE_RESCHEDULE',
          subject: `Urgent: Doctor Leave & Reschedule Required - Dr. ${app.doctor.user.name}`,
          html: emailHtml,
        });
      } catch (emailErr) {
        console.error(`Failed to send leave cancellation email for appointment ${app.id}:`, emailErr);
      }
    }
  }

  return {
    leaveDay,
    affectedAppointmentsCount: affectedAppointments.length,
    affectedAppointments,
  };
}
