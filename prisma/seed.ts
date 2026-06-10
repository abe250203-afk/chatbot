import { PrismaClient } from '@prisma/client';
import bcrypt from 'bcryptjs';
import { DateTime } from 'luxon';
import dotenv from 'dotenv';

dotenv.config();

const prisma = new PrismaClient();

const TIMEZONE = process.env.TIMEZONE || 'America/Mexico_City';

async function ensureAdminUser() {
  const name = process.env.ADMIN_NAME || 'Administrador';
  const email = (process.env.ADMIN_EMAIL || 'admin@example.com').toLowerCase().trim();
  const password = process.env.ADMIN_PASSWORD || 'admin123';
  const passwordHash = await bcrypt.hash(password, 10);

  await prisma.user.upsert({
    where: { email },
    update: {},
    create: { name, email, passwordHash, role: 'admin' },
  });

  console.log(`Usuario administrador listo -> email: ${email} / password: ${password}`);
}

async function ensurePatient(data: {
  fullName: string;
  phone: string;
  sex: string;
  hasHypertension: boolean;
  hasDiabetes: boolean;
  birthDate: string;
}) {
  return prisma.patient.upsert({
    where: { phone: data.phone },
    update: {},
    create: {
      fullName: data.fullName,
      phone: data.phone,
      sex: data.sex,
      hasHypertension: data.hasHypertension,
      hasDiabetes: data.hasDiabetes,
      birthDate: new Date(data.birthDate),
    },
  });
}

async function seedDemoPatients() {
  // --- Paciente 1: hipertension ---
  const maria = await ensurePatient({
    fullName: 'Maria Gonzalez',
    phone: '5215512345678',
    sex: 'F',
    hasHypertension: true,
    hasDiabetes: false,
    birthDate: '1958-03-12',
  });

  if ((await prisma.medication.count({ where: { patientId: maria.id } })) === 0) {
    const losartan = await prisma.medication.create({
      data: {
        patientId: maria.id,
        name: 'Losartan',
        dose: '50mg',
        instructions: 'Tomar 1 tableta por la manana con el desayuno',
      },
    });

    await prisma.reminderSchedule.createMany({
      data: [
        {
          patientId: maria.id,
          type: 'MEDICATION',
          medicationId: losartan.id,
          time: '08:00',
          daysOfWeek: '1,2,3,4,5,6,7',
        },
        {
          patientId: maria.id,
          type: 'BLOOD_PRESSURE',
          time: '09:00',
          daysOfWeek: '1,2,3,4,5,6,7',
        },
      ],
    });

    await prisma.appointment.create({
      data: {
        patientId: maria.id,
        scheduledAt: DateTime.now().setZone(TIMEZONE).plus({ days: 5 }).set({ hour: 10, minute: 0, second: 0, millisecond: 0 }).toJSDate(),
        location: 'Clinica Central, consultorio 3',
        reason: 'Control de hipertension',
      },
    });
  }

  // --- Paciente 2: diabetes ---
  const juan = await ensurePatient({
    fullName: 'Juan Perez',
    phone: '5215587654321',
    sex: 'M',
    hasHypertension: false,
    hasDiabetes: true,
    birthDate: '1965-07-20',
  });

  if ((await prisma.medication.count({ where: { patientId: juan.id } })) === 0) {
    const metformina = await prisma.medication.create({
      data: {
        patientId: juan.id,
        name: 'Metformina',
        dose: '850mg',
        instructions: 'Tomar con el desayuno y la cena',
      },
    });

    await prisma.reminderSchedule.createMany({
      data: [
        {
          patientId: juan.id,
          type: 'MEDICATION',
          medicationId: metformina.id,
          time: '08:00',
          daysOfWeek: '1,2,3,4,5,6,7',
          note: 'Dosis de la manana',
        },
        {
          patientId: juan.id,
          type: 'MEDICATION',
          medicationId: metformina.id,
          time: '20:00',
          daysOfWeek: '1,2,3,4,5,6,7',
          note: 'Dosis de la noche',
        },
        {
          patientId: juan.id,
          type: 'GLUCOSE',
          time: '07:30',
          daysOfWeek: '1,2,3,4,5,6,7',
        },
      ],
    });

    await prisma.appointment.create({
      data: {
        patientId: juan.id,
        scheduledAt: DateTime.now().setZone(TIMEZONE).plus({ days: 3 }).set({ hour: 11, minute: 30, second: 0, millisecond: 0 }).toJSDate(),
        location: 'Centro de Salud Norte',
        reason: 'Revision de niveles de glucosa',
      },
    });
  }

  // --- Paciente 3: hipertension y diabetes ---
  const rosa = await ensurePatient({
    fullName: 'Rosa Martinez',
    phone: '5215598765432',
    sex: 'F',
    hasHypertension: true,
    hasDiabetes: true,
    birthDate: '1972-11-02',
  });

  if ((await prisma.medication.count({ where: { patientId: rosa.id } })) === 0) {
    const enalapril = await prisma.medication.create({
      data: { patientId: rosa.id, name: 'Enalapril', dose: '10mg', instructions: 'Tomar por la manana' },
    });
    const metformina2 = await prisma.medication.create({
      data: { patientId: rosa.id, name: 'Metformina', dose: '500mg', instructions: 'Tomar con cada comida principal' },
    });

    await prisma.reminderSchedule.createMany({
      data: [
        { patientId: rosa.id, type: 'MEDICATION', medicationId: enalapril.id, time: '07:30', daysOfWeek: '1,2,3,4,5,6,7' },
        { patientId: rosa.id, type: 'MEDICATION', medicationId: metformina2.id, time: '08:00', daysOfWeek: '1,2,3,4,5,6,7' },
        { patientId: rosa.id, type: 'BLOOD_PRESSURE', time: '09:00', daysOfWeek: '1,3,5' },
        { patientId: rosa.id, type: 'GLUCOSE', time: '09:15', daysOfWeek: '1,3,5' },
      ],
    });
  }

  console.log('Pacientes de ejemplo listos: Maria Gonzalez, Juan Perez, Rosa Martinez');
}

async function main() {
  await ensureAdminUser();
  await seedDemoPatients();
}

main()
  .catch((error) => {
    console.error(error);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
