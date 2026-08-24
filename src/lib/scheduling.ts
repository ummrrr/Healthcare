import { addMinutes, format, parse, isBefore, isAfter, startOfDay, endOfDay } from 'date-fns';
import prisma from './db';

export interface DoctorWorkingHours {
  days: number[]; // 0=Sunday, 1=Monday, ..., 6=Saturday
  start: string;  // "09:00"
  end: string;    // "17:00"
}

export interface GeneratedSlot {
  slot_start: string; // ISO String
  slot_end: string;   // ISO String
  formatted_time: string; // "09:00 AM - 09:30 AM"
  is_available: boolean;
  status?: 'AVAILABLE' | 'HELD' | 'BOOKED';
}

/**
 * Clean up expired holds across the system
 */
export async function cleanupExpiredHolds() {
  const now = new Date();
  await prisma.appointment.updateMany({
    where: {
      status: 'HELD',
      held_until: {
        lt: now,
      },
    },
    data: {
      status: 'CANCELLED',
    },
  });
}

/**
 * Generate all dynamic time slots for a doctor on a specific date (YYYY-MM-DD)
 */
export async function getDoctorAvailableSlots(
  doctorId: string,
  dateStr: string // "YYYY-MM-DD"
): Promise<{
  doctor: any;
  date: string;
  is_on_leave: boolean;
  leave_reason?: string;
  slots: GeneratedSlot[];
}> {
  // First ensure expired holds are purged
  await cleanupExpiredHolds();

  const doctor = await prisma.doctor.findUnique({
    where: { id: doctorId },
    include: { user: { select: { name: true, email: true } } },
  });

  if (!doctor || !doctor.is_active) {
    throw new Error('Doctor not found or inactive');
  }

  // Check if doctor is on leave on this date
  const leaveDay = await prisma.leaveDay.findFirst({
    where: {
      doctor_id: doctorId,
      date: dateStr,
    },
  });

  if (leaveDay) {
    return {
      doctor,
      date: dateStr,
      is_on_leave: true,
      leave_reason: leaveDay.reason || 'Doctor is on scheduled leave',
      slots: [],
    };
  }

  // Parse working hours
  let workingHours: DoctorWorkingHours = {
    days: [1, 2, 3, 4, 5],
    start: '09:00',
    end: '17:00',
  };

  try {
    if (doctor.working_hours) {
      workingHours = JSON.parse(doctor.working_hours);
    }
  } catch (e) {
    console.error('Failed to parse doctor working hours', e);
  }

  const targetDate = parse(dateStr, 'yyyy-MM-dd', new Date());
  const dayOfWeek = targetDate.getDay();

  // Check if doctor works on this day of week
  if (!workingHours.days.includes(dayOfWeek)) {
    return {
      doctor,
      date: dateStr,
      is_on_leave: false,
      slots: [],
    };
  }

  const slotDuration = doctor.slot_duration_mins || 30;

  // Retrieve all existing appointments on this day (CONFIRMED or unexpired HELD)
  const dayStart = startOfDay(targetDate);
  const dayEnd = endOfDay(targetDate);

  const existingAppointments = await prisma.appointment.findMany({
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
  });

  const bookedSlotStarts = new Set(
    existingAppointments
      .filter((app) => {
        if (app.status === 'HELD') {
          return app.held_until ? isAfter(new Date(app.held_until), new Date()) : false;
        }
        return true;
      })
      .map((app) => new Date(app.slot_start).toISOString())
  );

  // Generate slots from start time to end time
  const [startHour, startMin] = workingHours.start.split(':').map(Number);
  const [endHour, endMin] = workingHours.end.split(':').map(Number);

  let currentSlotTime = new Date(targetDate);
  currentSlotTime.setHours(startHour, startMin, 0, 0);

  const workEndTime = new Date(targetDate);
  workEndTime.setHours(endHour, endMin, 0, 0);

  const slots: GeneratedSlot[] = [];
  const now = new Date();

  while (isBefore(currentSlotTime, workEndTime)) {
    const slotEndTime = addMinutes(currentSlotTime, slotDuration);
    if (isAfter(slotEndTime, workEndTime)) {
      break;
    }

    const slotStartIso = currentSlotTime.toISOString();
    const slotEndIso = slotEndTime.toISOString();
    const isPast = isBefore(currentSlotTime, now);
    const isBooked = bookedSlotStarts.has(slotStartIso);

    const isAvailable = !isPast && !isBooked;

    slots.push({
      slot_start: slotStartIso,
      slot_end: slotEndIso,
      formatted_time: `${format(currentSlotTime, 'hh:mm a')} - ${format(slotEndTime, 'hh:mm a')}`,
      is_available: isAvailable,
      status: isBooked ? 'BOOKED' : isAvailable ? 'AVAILABLE' : 'BOOKED',
    });

    currentSlotTime = slotEndTime;
  }

  return {
    doctor,
    date: dateStr,
    is_on_leave: false,
    slots,
  };
}

/**
 * Place a temporary 10-minute hold on a slot during symptom entry
 */
export async function holdAppointmentSlot({
  patientId,
  doctorId,
  slotStart,
  slotEnd,
  holdDurationMinutes = 10,
}: {
  patientId: string;
  doctorId: string;
  slotStart: Date;
  slotEnd: Date;
  holdDurationMinutes?: number;
}) {
  await cleanupExpiredHolds();

  const now = new Date();
  const heldUntil = addMinutes(now, holdDurationMinutes);

  return await prisma.$transaction(async (tx) => {
    // Check if conflicting active booking or valid hold exists
    const conflict = await tx.appointment.findFirst({
      where: {
        doctor_id: doctorId,
        slot_start: slotStart,
        OR: [
          { status: 'CONFIRMED' },
          {
            status: 'HELD',
            held_until: { gt: now },
            // Allow same patient to refresh/continue their own hold
            patient_id: { not: patientId },
          },
        ],
      },
    });

    if (conflict) {
      throw new Error('This time slot is no longer available. Please select another slot.');
    }

    // Check if patient already has a hold on this exact slot
    const existingHold = await tx.appointment.findFirst({
      where: {
        patient_id: patientId,
        doctor_id: doctorId,
        slot_start: slotStart,
        status: 'HELD',
      },
    });

    if (existingHold) {
      return await tx.appointment.update({
        where: { id: existingHold.id },
        data: { held_until: heldUntil },
      });
    }

    // Create new HELD appointment record
    return await tx.appointment.create({
      data: {
        patient_id: patientId,
        doctor_id: doctorId,
        slot_start: slotStart,
        slot_end: slotEnd,
        status: 'HELD',
        held_until: heldUntil,
      },
    });
  });
}

/**
 * Confirm a booking transactionally, preventing double bookings
 */
export async function confirmAppointmentBooking({
  appointmentId,
  patientId,
  doctorId,
  slotStart,
  slotEnd,
  symptomsText,
}: {
  appointmentId?: string;
  patientId: string;
  doctorId: string;
  slotStart: Date;
  slotEnd: Date;
  symptomsText: string;
}) {
  await cleanupExpiredHolds();
  const now = new Date();

  return await prisma.$transaction(async (tx) => {
    // 1. Verify conflict on slot start
    const conflict = await tx.appointment.findFirst({
      where: {
        doctor_id: doctorId,
        slot_start: slotStart,
        status: 'CONFIRMED',
        ...(appointmentId ? { id: { not: appointmentId } } : {}),
      },
    });

    if (conflict) {
      throw new Error('Slot already booked by another patient. Double-booking prevented.');
    }

    // 2. Either update existing HELD appointment or create new CONFIRMED appointment
    let appointment;
    if (appointmentId) {
      const existing = await tx.appointment.findUnique({
        where: { id: appointmentId },
      });

      if (!existing || existing.patient_id !== patientId) {
        throw new Error('Invalid appointment or hold reference');
      }

      appointment = await tx.appointment.update({
        where: { id: appointmentId },
        data: {
          status: 'CONFIRMED',
          held_until: null,
          slot_start: slotStart,
          slot_end: slotEnd,
        },
      });
    } else {
      appointment = await tx.appointment.create({
        data: {
          patient_id: patientId,
          doctor_id: doctorId,
          slot_start: slotStart,
          slot_end: slotEnd,
          status: 'CONFIRMED',
          held_until: null,
        },
      });
    }

    // 3. Create or update SymptomForm
    await tx.symptomForm.upsert({
      where: { appointment_id: appointment.id },
      create: {
        appointment_id: appointment.id,
        symptoms_text: symptomsText,
      },
      update: {
        symptoms_text: symptomsText,
      },
    });

    return appointment;
  });
}
