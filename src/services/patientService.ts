import { prisma } from '../db';
import { normalizePhone } from '../whatsapp/webhook';

export interface PatientInput {
  fullName: string;
  phone: string;
  birthDate?: string | null;
  sex?: string | null;
  hasHypertension?: boolean;
  hasDiabetes?: boolean;
  notes?: string | null;
  active?: boolean;
}

function toPatientData(input: PatientInput) {
  return {
    fullName: input.fullName.trim(),
    phone: normalizePhone(input.phone),
    birthDate: input.birthDate ? new Date(input.birthDate) : null,
    sex: input.sex || null,
    hasHypertension: Boolean(input.hasHypertension),
    hasDiabetes: Boolean(input.hasDiabetes),
    notes: input.notes?.trim() || null,
    active: input.active ?? true,
  };
}

export function listPatients() {
  return prisma.patient.findMany({ orderBy: { fullName: 'asc' } });
}

export function getPatientById(id: number) {
  return prisma.patient.findUnique({ where: { id } });
}

export function getPatientWithDetails(id: number) {
  return prisma.patient.findUnique({
    where: { id },
    include: {
      medications: { orderBy: { createdAt: 'asc' } },
      schedules: { include: { medication: true }, orderBy: { time: 'asc' } },
      appointments: { orderBy: { scheduledAt: 'asc' } },
      measurements: { orderBy: { takenAt: 'desc' }, take: 10 },
      messages: { orderBy: { createdAt: 'desc' }, take: 20 },
    },
  });
}

export function createPatient(input: PatientInput) {
  return prisma.patient.create({ data: toPatientData(input) });
}

export function updatePatient(id: number, input: PatientInput) {
  return prisma.patient.update({ where: { id }, data: toPatientData(input) });
}

export function deletePatient(id: number) {
  return prisma.patient.delete({ where: { id } });
}
