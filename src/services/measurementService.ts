import { prisma } from '../db';
import { AlertLevel, MeasurementType } from '../constants';
import { evaluateBloodPressure, evaluateGlucose } from './alertService';

export async function recordBloodPressure(patientId: number, systolic: number, diastolic: number) {
  const alertLevel: AlertLevel = evaluateBloodPressure(systolic, diastolic);
  return prisma.measurement.create({
    data: {
      patientId,
      type: MeasurementType.BLOOD_PRESSURE,
      systolic,
      diastolic,
      alertLevel,
    },
  });
}

export async function recordGlucose(patientId: number, glucose: number) {
  const alertLevel: AlertLevel = evaluateGlucose(glucose);
  return prisma.measurement.create({
    data: {
      patientId,
      type: MeasurementType.GLUCOSE,
      glucose,
      alertLevel,
    },
  });
}

export function getRecentMeasurements(patientId: number, limit = 10) {
  return prisma.measurement.findMany({
    where: { patientId },
    orderBy: { takenAt: 'desc' },
    take: limit,
  });
}

export function getRecentAlerts(limit = 20) {
  return prisma.measurement.findMany({
    where: { alertLevel: { not: AlertLevel.NORMAL } },
    orderBy: { takenAt: 'desc' },
    take: limit,
    include: { patient: true },
  });
}
