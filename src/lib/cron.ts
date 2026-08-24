import cron from 'node-cron';
import prisma from './db';
import { addDays, addHours, format } from 'date-fns';
import { sendNotification, getMedicationReminderEmailHtml, processNotificationRetries } from './notifications';
import { cleanupExpiredHolds } from './scheduling';

let isCronInitialized = false;

/**
 * Dispatches due medication reminders to patients (FR-11, FR-27)
 */
export async function dispatchDueMedicationReminders() {
  const now = new Date();

  const dueReminders = await prisma.medicationReminder.findMany({
    where: {
      status: 'ACTIVE',
      next_reminder_at: {
        lte: now,
      },
    },
    include: {
      patient: true,
      appointment: true,
    },
  });

  console.log(`[MEDICATION CRON] Found ${dueReminders.length} due medication reminders.`);

  for (const reminder of dueReminders) {
    try {
      const html = getMedicationReminderEmailHtml({
        patientName: reminder.patient.name,
        medication: reminder.medication,
        dosage: reminder.dosage || undefined,
        frequency: reminder.frequency,
      });

      await sendNotification({
        appointmentId: reminder.appointment_id,
        recipientEmail: reminder.patient.email,
        type: 'MEDICATION_REMINDER',
        subject: `Medication Reminder: ${reminder.medication}`,
        html,
      });

      let nextTime: Date = addDays(now, 1);
      if (reminder.frequency === 'TWICE_DAILY') {
        nextTime = addHours(now, 12);
      } else if (reminder.frequency === 'EVERY_8_HOURS') {
        nextTime = addHours(now, 8);
      } else if (reminder.frequency === 'ONCE_DAILY') {
        nextTime = addDays(now, 1);
      }

      let newStatus = 'ACTIVE';
      if (reminder.end_date && nextTime > new Date(reminder.end_date)) {
        newStatus = 'COMPLETED';
      }

      await prisma.medicationReminder.update({
        where: { id: reminder.id },
        data: {
          last_sent_at: now,
          next_reminder_at: nextTime,
          status: newStatus,
        },
      });

      console.log(`[MEDICATION CRON] Sent reminder for ${reminder.medication} to ${reminder.patient.email}`);
    } catch (err) {
      console.error(`[MEDICATION CRON ERROR] Failed processing reminder ${reminder.id}:`, err);
    }
  }
}

/**
 * Dispatches upcoming 24-hour appointment reminders to patients and doctors (FR-24)
 */
export async function dispatchUpcomingAppointmentReminders() {
  const now = new Date();
  const next24Hours = addHours(now, 24);

  const upcomingAppointments = await prisma.appointment.findMany({
    where: {
      status: 'CONFIRMED',
      slot_start: {
        gte: now,
        lte: next24Hours,
      },
    },
    include: {
      patient: true,
      doctor: { include: { user: true } },
      notification_logs: {
        where: { type: 'REMINDER' },
      },
    },
  });

  console.log(`[APPOINTMENT REMINDER CRON] Found ${upcomingAppointments.length} upcoming appointments in next 24h.`);

  for (const app of upcomingAppointments) {
    // Only send if reminder has not already been sent
    if (app.notification_logs.length === 0) {
      try {
        const dateStr = format(new Date(app.slot_start), 'EEEE, MMMM do, yyyy');
        const timeStr = `${format(new Date(app.slot_start), 'hh:mm a')} - ${format(new Date(app.slot_end), 'hh:mm a')}`;

        const reminderHtml = `
          <div style="font-family: sans-serif; max-width: 600px; margin: 0 auto; border: 1px solid #e2e8f0; border-radius: 12px; overflow: hidden; background: #ffffff;">
            <div style="background: #1d4ed8; padding: 24px; text-align: center; color: white;">
              <h1 style="margin: 0; font-size: 22px;">Upcoming Appointment Reminder ⏰</h1>
            </div>
            <div style="padding: 24px; color: #334155;">
              <p>Hello <strong>${app.patient.name}</strong>,</p>
              <p>This is a friendly reminder for your scheduled medical consultation tomorrow:</p>
              <div style="background: #f8fafc; border: 1px solid #e2e8f0; border-radius: 8px; padding: 16px; margin: 16px 0;">
                <p style="margin: 4px 0;"><strong>Doctor:</strong> Dr. ${app.doctor.user.name} (${app.doctor.specialisation})</p>
                <p style="margin: 4px 0;"><strong>Date:</strong> ${dateStr}</p>
                <p style="margin: 4px 0;"><strong>Time:</strong> ${timeStr}</p>
                <p style="margin: 4px 0;"><strong>Location:</strong> Healthcare Clinic Consultation Suite</p>
              </div>
              <p style="font-size: 13px; color: #64748b;">Please arrive 10 minutes prior to your scheduled time.</p>
            </div>
          </div>
        `;

        await sendNotification({
          appointmentId: app.id,
          recipientEmail: app.patient.email,
          type: 'REMINDER',
          subject: `Reminder: Consultation with Dr. ${app.doctor.user.name} Tomorrow`,
          html: reminderHtml,
        });

        console.log(`[APPOINTMENT REMINDER] Sent 24h reminder to ${app.patient.email} for appointment #${app.id.slice(0, 8)}`);
      } catch (e) {
        console.error(`[APPOINTMENT REMINDER ERROR] Failed sending reminder for ${app.id}:`, e);
      }
    }
  }
}

/**
 * Initialize background cron jobs
 */
export function initBackgroundJobs() {
  if (isCronInitialized) return;
  isCronInitialized = true;

  console.log('[CRON JOBS] Initializing ClinicaOS background workers...');

  // 1. Every 5 minutes: Check and send due medication reminders
  cron.schedule('*/5 * * * *', async () => {
    try {
      await dispatchDueMedicationReminders();
    } catch (e) {
      console.error('[CRON ERROR] Medication dispatcher failed:', e);
    }
  });

  // 2. Every 10 minutes: Dispatch upcoming 24-hour appointment reminders (FR-24)
  cron.schedule('*/10 * * * *', async () => {
    try {
      await dispatchUpcomingAppointmentReminders();
    } catch (e) {
      console.error('[CRON ERROR] Appointment reminder dispatcher failed:', e);
    }
  });

  // 3. Every 2 minutes: Retry failed notifications & clean up expired slot holds (FR-25, FR-28)
  cron.schedule('*/2 * * * *', async () => {
    try {
      await cleanupExpiredHolds();
      await processNotificationRetries(3);
    } catch (e) {
      console.error('[CRON ERROR] Retries & hold cleanup failed:', e);
    }
  });

  console.log('[CRON JOBS] Background workers registered successfully.');
}
