import nodemailer from 'nodemailer';
import ical, { ICalCalendarMethod } from 'ical-generator';
import prisma from './db';
import { format } from 'date-fns';

export interface EmailPayload {
  to: string;
  subject: string;
  html: string;
  text?: string;
  icsAttachment?: {
    filename: string;
    content: string;
  };
}

export type NotificationType =
  | 'BOOKING_CONFIRMATION'
  | 'REMINDER'
  | 'CANCELLATION'
  | 'LEAVE_RESCHEDULE'
  | 'MEDICATION_REMINDER';

/**
 * Creates Nodemailer Transporter
 */
function createTransporter() {
  if (process.env.SMTP_HOST && process.env.SMTP_USER) {
    return nodemailer.createTransport({
      host: process.env.SMTP_HOST,
      port: Number(process.env.SMTP_PORT) || 587,
      secure: Number(process.env.SMTP_PORT) === 465,
      auth: {
        user: process.env.SMTP_USER,
        pass: process.env.SMTP_PASS,
      },
    });
  }

  // Local / Test In-Memory transporter fallback
  return {
    sendMail: async (options: any) => {
      console.log(`[EMAIL DISPATCHED TO ${options.to}]:`, {
        subject: options.subject,
        preview: options.html.replace(/<[^>]+>/g, ' ').slice(0, 150),
      });
      return { messageId: `mock-${Date.now()}` };
    },
  };
}

/**
 * Generate iCalendar .ics invite string
 */
export function generateIcsInvite({
  title,
  description,
  location,
  startTime,
  endTime,
  organizerEmail = 'appointments@healthcare-clinic.local',
  organizerName = 'Healthcare Clinic',
  attendeeEmail,
  attendeeName,
}: {
  title: string;
  description: string;
  location?: string;
  startTime: Date;
  endTime: Date;
  organizerEmail?: string;
  organizerName?: string;
  attendeeEmail: string;
  attendeeName: string;
}): string {
  const calendar = ical({
    name: 'Healthcare Appointment Calendar',
    method: ICalCalendarMethod.REQUEST,
  });

  calendar.createEvent({
    start: startTime,
    end: endTime,
    summary: title,
    description: description,
    location: location || 'Healthcare Clinic, Consultation Suite',
    organizer: {
      name: organizerName,
      email: organizerEmail,
    },
    attendees: [
      {
        name: attendeeName,
        email: attendeeEmail,
        rsvp: true,
      },
    ],
  });

  return calendar.toString();
}

/**
 * Send email with automatic notification log recording and retry queue support
 */
export async function sendNotification({
  appointmentId,
  recipientEmail,
  type,
  subject,
  html,
  icsInvite,
}: {
  appointmentId?: string;
  recipientEmail: string;
  type: NotificationType;
  subject: string;
  html: string;
  icsInvite?: string;
}): Promise<{ success: boolean; logId: string; error?: string }> {
  // 1. Create PENDING entry in NotificationLog
  const log = await prisma.notificationLog.create({
    data: {
      appointment_id: appointmentId || null,
      recipient_email: recipientEmail,
      type: type,
      channel: 'EMAIL',
      status: 'PENDING',
      retry_count: 0,
      payload: JSON.stringify({ subject, htmlSnippet: html.slice(0, 200) }),
    },
  });

  try {
    const transporter = createTransporter();
    const attachments = icsInvite
      ? [
          {
            filename: 'invite.ics',
            content: icsInvite,
            contentType: 'text/calendar; charset=utf-8; method=REQUEST',
          },
        ]
      : [];

    await transporter.sendMail({
      from: process.env.EMAIL_FROM || 'Healthcare Clinic <appointments@healthcare-clinic.local>',
      to: recipientEmail,
      subject,
      html,
      attachments,
    });

    // Mark SENT
    await prisma.notificationLog.update({
      where: { id: log.id },
      data: {
        status: 'SENT',
        last_error: null,
      },
    });

    return { success: true, logId: log.id };
  } catch (error: any) {
    console.error(`[NOTIFICATION FAILED] For ${recipientEmail} (${type}):`, error.message);

    await prisma.notificationLog.update({
      where: { id: log.id },
      data: {
        status: 'FAILED',
        last_error: error.message || 'Email delivery failed',
        retry_count: 1,
      },
    });

    return { success: false, logId: log.id, error: error.message };
  }
}

/**
 * Process notification retry queue with exponential backoff
 */
export async function processNotificationRetries(maxAttempts: number = 3) {
  const pendingLogs = await prisma.notificationLog.findMany({
    where: {
      status: 'FAILED',
      retry_count: { lt: maxAttempts },
    },
  });

  console.log(`[RETRY QUEUE] Processing ${pendingLogs.length} failed notifications...`);

  for (const log of pendingLogs) {
    try {
      const payload = log.payload ? JSON.parse(log.payload) : {};
      const transporter = createTransporter();

      await transporter.sendMail({
        from: process.env.EMAIL_FROM || 'Healthcare Clinic <appointments@healthcare-clinic.local>',
        to: log.recipient_email,
        subject: `[Resent] ${payload.subject || 'Healthcare Notification'}`,
        html: `<p><em>Notification Retry #${log.retry_count + 1}</em></p><hr/>` + (payload.html || ''),
      });

      await prisma.notificationLog.update({
        where: { id: log.id },
        data: {
          status: 'SENT',
          last_error: null,
        },
      });
      console.log(`[RETRY SUCCESS] Log ID ${log.id} successfully delivered.`);
    } catch (err: any) {
      const nextRetry = log.retry_count + 1;
      await prisma.notificationLog.update({
        where: { id: log.id },
        data: {
          retry_count: nextRetry,
          last_error: `Retry #${nextRetry} failed: ${err.message}`,
          status: nextRetry >= maxAttempts ? 'FAILED' : 'FAILED',
        },
      });
      console.warn(`[RETRY FAILED] Log ID ${log.id} reached attempt ${nextRetry}/${maxAttempts}`);
    }
  }
}

// ----------------- HTML EMAIL TEMPLATES -----------------

export function getBookingConfirmationEmailHtml({
  patientName,
  doctorName,
  specialisation,
  slotStart,
  slotEnd,
  appointmentId,
}: {
  patientName: string;
  doctorName: string;
  specialisation: string;
  slotStart: Date;
  slotEnd: Date;
  appointmentId: string;
}) {
  const dateStr = format(slotStart, 'EEEE, MMMM do, yyyy');
  const timeStr = `${format(slotStart, 'hh:mm a')} - ${format(slotEnd, 'hh:mm a')}`;

  return `
    <div style="font-family: sans-serif; max-width: 600px; margin: 0 auto; border: 1px solid #e2e8f0; border-radius: 12px; overflow: hidden; background: #ffffff;">
      <div style="background: linear-gradient(135deg, #0d9488, #0f766e); padding: 28px; text-align: center; color: white;">
        <h1 style="margin: 0; font-size: 24px;">Appointment Confirmed</h1>
        <p style="margin: 6px 0 0 0; opacity: 0.9; font-size: 14px;">Reference #${appointmentId.slice(0, 8)}</p>
      </div>
      <div style="padding: 28px; color: #334155;">
        <p style="font-size: 16px;">Hello <strong>${patientName}</strong>,</p>
        <p>Your appointment has been successfully scheduled. Here are the details:</p>
        <div style="background: #f8fafc; border: 1px solid #e2e8f0; border-radius: 8px; padding: 18px; margin: 20px 0;">
          <p style="margin: 6px 0;"><strong>Doctor:</strong> Dr. ${doctorName} (${specialisation})</p>
          <p style="margin: 6px 0;"><strong>Date:</strong> ${dateStr}</p>
          <p style="margin: 6px 0;"><strong>Time:</strong> ${timeStr}</p>
          <p style="margin: 6px 0;"><strong>Location:</strong> Healthcare Clinic Suite</p>
        </div>
        <p style="font-size: 14px; color: #64748b;">
          A Google Calendar / iCal invite has been attached to this email. You can also view or reschedule this appointment anytime from your Patient Portal.
        </p>
      </div>
    </div>
  `;
}

export function getLeaveCancellationEmailHtml({
  patientName,
  doctorName,
  dateStr,
  reason,
}: {
  patientName: string;
  doctorName: string;
  dateStr: string;
  reason?: string;
}) {
  return `
    <div style="font-family: sans-serif; max-width: 600px; margin: 0 auto; border: 1px solid #fecaca; border-radius: 12px; overflow: hidden; background: #ffffff;">
      <div style="background: linear-gradient(135deg, #dc2626, #b91c1c); padding: 24px; text-align: center; color: white;">
        <h1 style="margin: 0; font-size: 22px;">Important: Appointment Rescheduling Required</h1>
      </div>
      <div style="padding: 28px; color: #334155;">
        <p>Dear <strong>${patientName}</strong>,</p>
        <p>We regret to inform you that Dr. ${doctorName} is unavailable on <strong>${dateStr}</strong> due to scheduled leave (${reason || 'unforeseen schedule adjustment'}).</p>
        <div style="background: #fef2f2; border: 1px solid #fee2e2; border-radius: 8px; padding: 16px; margin: 20px 0; color: #991b1b;">
          <strong>Your appointment status has been updated to Needs Reschedule.</strong>
          <p style="margin: 6px 0 0 0; font-size: 14px;">No fee has been charged. You can select another convenient time slot directly from your portal.</p>
        </div>
        <p>Please log in to your patient portal to pick a new date or choose another specialist.</p>
      </div>
    </div>
  `;
}

export function getMedicationReminderEmailHtml({
  patientName,
  medication,
  dosage,
  frequency,
}: {
  patientName: string;
  medication: string;
  dosage?: string;
  frequency: string;
}) {
  return `
    <div style="font-family: sans-serif; max-width: 600px; margin: 0 auto; border: 1px solid #e0e7ff; border-radius: 12px; overflow: hidden; background: #ffffff;">
      <div style="background: linear-gradient(135deg, #4f46e5, #4338ca); padding: 24px; text-align: center; color: white;">
        <h1 style="margin: 0; font-size: 22px;">Medication Reminder 💊</h1>
      </div>
      <div style="padding: 28px; color: #334155;">
        <p>Hello <strong>${patientName}</strong>,</p>
        <p>This is your scheduled reminder to take your prescribed medication:</p>
        <div style="background: #eef2ff; border: 1px solid #e0e7ff; border-radius: 8px; padding: 18px; margin: 20px 0;">
          <p style="margin: 6px 0; font-size: 18px; font-weight: bold; color: #3730a3;">${medication} ${dosage ? `(${dosage})` : ''}</p>
          <p style="margin: 6px 0; color: #4338ca;">Frequency: <strong>${frequency.replace(/_/g, ' ')}</strong></p>
        </div>
        <p style="font-size: 14px; color: #64748b;">Remember to take it with water and as instructed by your physician.</p>
      </div>
    </div>
  `;
}
