const { PrismaClient } = require('@prisma/client');
const bcrypt = require('bcryptjs');

const prisma = new PrismaClient();

async function main() {
  console.log('Seeding Healthcare Appointment Manager database...');

  // 1. Clean existing records
  await prisma.notificationLog.deleteMany();
  await prisma.medicationReminder.deleteMany();
  await prisma.visitNote.deleteMany();
  await prisma.symptomForm.deleteMany();
  await prisma.appointment.deleteMany();
  await prisma.leaveDay.deleteMany();
  await prisma.doctor.deleteMany();
  await prisma.user.deleteMany();

  const hashedPw = await bcrypt.hash('password123', 10);
  const adminPw = await bcrypt.hash('admin123', 10);

  // 2. Create Admin
  const admin = await prisma.user.create({
    data: {
      name: 'Dr. Arthur Vance (Chief Admin)',
      email: 'admin@clinic.com',
      password_hash: adminPw,
      role: 'ADMIN',
      phone: '+1 (555) 000-1111',
    },
  });

  // 3. Create Doctors
  const docUser1 = await prisma.user.create({
    data: {
      name: 'Dr. Sarah Jenkins',
      email: 'dr.jenkins@clinic.com',
      password_hash: hashedPw,
      role: 'DOCTOR',
      phone: '+1 (555) 101-2222',
    },
  });

  const doctor1 = await prisma.doctor.create({
    data: {
      user_id: docUser1.id,
      specialisation: 'Cardiology',
      slot_duration_mins: 30,
      working_hours: JSON.stringify({
        days: [1, 2, 3, 4, 5], // Mon-Fri
        start: '09:00',
        end: '17:00',
      }),
      bio: 'Board-certified cardiologist specializing in preventive cardiology, heart rhythm disorders, and hypertension management with 12+ years experience.',
      room_number: 'Suite 104-A',
      is_active: true,
    },
  });

  const docUser2 = await prisma.user.create({
    data: {
      name: 'Dr. Alex Rivera',
      email: 'dr.rivera@clinic.com',
      password_hash: hashedPw,
      role: 'DOCTOR',
      phone: '+1 (555) 202-3333',
    },
  });

  const doctor2 = await prisma.doctor.create({
    data: {
      user_id: docUser2.id,
      specialisation: 'Dermatology',
      slot_duration_mins: 20,
      working_hours: JSON.stringify({
        days: [1, 2, 3, 4], // Mon-Thu
        start: '10:00',
        end: '16:00',
      }),
      bio: 'Expert clinical & cosmetic dermatologist focused on acne treatments, eczema, skin cancer screening, and regenerative therapies.',
      room_number: 'Suite 208-B',
      is_active: true,
    },
  });

  const docUser3 = await prisma.user.create({
    data: {
      name: 'Dr. Maya Patel',
      email: 'dr.patel@clinic.com',
      password_hash: hashedPw,
      role: 'DOCTOR',
      phone: '+1 (555) 303-4444',
    },
  });

  const doctor3 = await prisma.doctor.create({
    data: {
      user_id: docUser3.id,
      specialisation: 'General Medicine & Pediatrics',
      slot_duration_mins: 15,
      working_hours: JSON.stringify({
        days: [2, 3, 4, 5, 6], // Tue-Sat
        start: '08:30',
        end: '15:30',
      }),
      bio: 'Family physician with holistic primary care focus, chronic illness management, routine wellness checks, and pediatric consultations.',
      room_number: 'Suite 310-C',
      is_active: true,
    },
  });

  // 4. Create Patients
  const patient1 = await prisma.user.create({
    data: {
      name: 'John Doe',
      email: 'patient.john@example.com',
      password_hash: hashedPw,
      role: 'PATIENT',
      phone: '+1 (555) 444-5555',
    },
  });

  const patient2 = await prisma.user.create({
    data: {
      name: 'Emma Watson',
      email: 'patient.emma@example.com',
      password_hash: hashedPw,
      role: 'PATIENT',
      phone: '+1 (555) 666-7777',
    },
  });

  // 5. Pre-create an upcoming appointment with AI pre-visit briefing
  const tomorrow = new Date();
  tomorrow.setDate(tomorrow.getDate() + 1);
  tomorrow.setHours(10, 0, 0, 0);

  const tomorrowEnd = new Date(tomorrow);
  tomorrowEnd.setMinutes(tomorrow.getMinutes() + 30);

  const app1 = await prisma.appointment.create({
    data: {
      patient_id: patient1.id,
      doctor_id: doctor1.id,
      slot_start: tomorrow,
      slot_end: tomorrowEnd,
      status: 'CONFIRMED',
    },
  });

  await prisma.symptomForm.create({
    data: {
      appointment_id: app1.id,
      symptoms_text: 'Recurrent chest heaviness after light cardio, mild shortness of breath for past 4 days, elevated resting heart rate around 95 bpm.',
      urgency_level: 'HIGH',
      llm_summary: JSON.stringify({
        urgency_level: 'HIGH',
        chief_complaint: 'Exertional chest discomfort and dyspnea with tachycardia over past 4 days.',
        suggested_questions: [
          'Does the chest heaviness radiate to your left arm, neck, or jaw?',
          'Have you noticed any swelling in your ankles or episodes of lightheadedness?',
          'Is there any family history of early cardiovascular disease or hypertension?',
        ],
        source: 'LLM_CLAUDE',
      }),
    },
  });

  // 6. Pre-create a completed past appointment with clinical visit notes and post-visit summary
  const yesterday = new Date();
  yesterday.setDate(yesterday.getDate() - 3);
  yesterday.setHours(14, 0, 0, 0);

  const yesterdayEnd = new Date(yesterday);
  yesterdayEnd.setMinutes(yesterday.getMinutes() + 30);

  const appPast = await prisma.appointment.create({
    data: {
      patient_id: patient1.id,
      doctor_id: doctor1.id,
      slot_start: yesterday,
      slot_end: yesterdayEnd,
      status: 'COMPLETED',
    },
  });

  await prisma.symptomForm.create({
    data: {
      appointment_id: appPast.id,
      symptoms_text: 'Annual blood pressure monitoring and cholesterol follow-up.',
      urgency_level: 'LOW',
      llm_summary: JSON.stringify({
        urgency_level: 'LOW',
        chief_complaint: 'Routine cardiovascular and lipid panel follow-up.',
        suggested_questions: [
          'Have you experienced any headaches or visual changes?',
          'How consistent have you been with your daily aerobic exercise?',
          'Are there any dietary adjustments made in the last 6 months?',
        ],
        source: 'LLM_CLAUDE',
      }),
    },
  });

  await prisma.visitNote.create({
    data: {
      appointment_id: appPast.id,
      doctor_notes: 'Patient presented for routine cardiovascular evaluation. BP 134/86 mmHg, pulse 72 regular. S1/S2 normal, no murmurs. Prescribed Atorvastatin 20mg daily for lipid optimization and Lisinopril 5mg daily for stage 1 hypertension.',
      prescription: JSON.stringify([
        { name: 'Atorvastatin', dosage: '20mg', frequency: 'ONCE_DAILY', duration_days: 30 },
        { name: 'Lisinopril', dosage: '5mg', frequency: 'ONCE_DAILY', duration_days: 30 },
      ]),
      llm_patient_summary: JSON.stringify({
        summary: 'Your overall heart rhythm is stable. We noticed slightly elevated blood pressure and cholesterol, so we are starting two low-dose daily medications to protect your heart and blood vessels.',
        explanation: 'Atorvastatin lowers cholesterol levels to prevent plaque in arteries. Lisinopril relaxes blood vessels to keep your blood pressure within a healthy range.',
        medication_schedule: 'Take 1 tablet of Lisinopril (5mg) in the morning with water. Take 1 tablet of Atorvastatin (20mg) at night before sleep.',
        follow_up_steps: 'Check blood pressure 2x weekly in the morning. Schedule a follow-up consultation in 6 weeks with repeat lipid panel.',
        source: 'LLM_CLAUDE',
      }),
    },
  });

  // 7. Create Medication Reminders for patient1
  const nextMedTime = new Date();
  nextMedTime.setHours(nextMedTime.getHours() + 2);

  await prisma.medicationReminder.create({
    data: {
      appointment_id: appPast.id,
      patient_id: patient1.id,
      medication: 'Atorvastatin',
      dosage: '20mg',
      frequency: 'ONCE_DAILY',
      next_reminder_at: nextMedTime,
      status: 'ACTIVE',
    },
  });

  await prisma.medicationReminder.create({
    data: {
      appointment_id: appPast.id,
      patient_id: patient1.id,
      medication: 'Lisinopril',
      dosage: '5mg',
      frequency: 'ONCE_DAILY',
      next_reminder_at: nextMedTime,
      status: 'ACTIVE',
    },
  });

  console.log('Seeding completed successfully!');
  console.log('--- Test Accounts ---');
  console.log('Admin:    admin@clinic.com / admin123');
  console.log('Doctor:   dr.jenkins@clinic.com / password123');
  console.log('Doctor:   dr.rivera@clinic.com / password123');
  console.log('Doctor:   dr.patel@clinic.com / password123');
  console.log('Patient:  patient.john@example.com / password123');
  console.log('Patient:  patient.emma@example.com / password123');
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
