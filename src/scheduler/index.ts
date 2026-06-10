import cron from 'node-cron';
import { DateTime } from 'luxon';
import { prisma } from '../db';
import { config } from '../config';
import { ReminderType, MeasurementType } from '../constants';
import { sendReminder } from '../whatsapp/client';
import { logOutgoing } from '../services/messageLogService';
import { primeForMeasurement } from '../whatsapp/conversation';

function medicationMessage(patientName: string, medName: string, dose?: string | null, note?: string | null) {
  const medText = dose ? `${medName} (${dose})` : medName;
  let text = `🔔 Hola ${patientName}, es hora de tomar tu medicamento: *${medText}*.`;
  if (note) text += `\n${note}`;
  text += '\nResponde *LISTO* cuando lo hayas tomado.';
  return text;
}

function bloodPressureMessage(patientName: string) {
  return (
    `🩺 Hola ${patientName}, es hora de medir tu presion arterial.\n` +
    'Responde con el formato *SISTOLICA/DIASTOLICA*, por ejemplo *120/80*.'
  );
}

function glucoseMessage(patientName: string) {
  return (
    `🩸 Hola ${patientName}, es hora de medir tu nivel de glucosa.\n` +
    'Responde solo con el valor en mg/dL, por ejemplo *110*.'
  );
}

function appointmentMessage(patientName: string, date: string, time: string, location?: string | null) {
  let text = `📅 Hola ${patientName}, recuerda que tienes una cita medica el *${date}* a las *${time}*.`;
  if (location) text += `\n📍 Lugar: ${location}`;
  return text;
}

/**
 * Revisa los recordatorios programados (medicamentos, presion arterial,
 * glucosa) y envia los que correspondan al minuto actual.
 */
async function checkReminderSchedules() {
  const now = DateTime.now().setZone(config.timezone);
  const currentTime = now.toFormat('HH:mm');
  const currentWeekday = now.weekday; // 1 (lunes) .. 7 (domingo)
  const today = now.toFormat('yyyy-LL-dd');

  const schedules = await prisma.reminderSchedule.findMany({
    where: { active: true, time: currentTime },
    include: { patient: true, medication: true },
  });

  for (const schedule of schedules) {
    if (schedule.lastSentDate === today) continue;
    if (!schedule.patient.active) continue;

    const days = schedule.daysOfWeek
      .split(',')
      .map((d) => parseInt(d.trim(), 10))
      .filter((d) => !Number.isNaN(d));
    if (!days.includes(currentWeekday)) continue;

    const patient = schedule.patient;
    let fallbackText: string;
    let templateName: string;
    let templateParams: string[];

    switch (schedule.type) {
      case ReminderType.MEDICATION:
        if (!schedule.medication) continue;
        fallbackText = medicationMessage(
          patient.fullName,
          schedule.medication.name,
          schedule.medication.dose,
          schedule.note,
        );
        templateName = config.whatsapp.templates.medication;
        templateParams = [patient.fullName, schedule.medication.name + (schedule.medication.dose ? ` (${schedule.medication.dose})` : '')];
        break;

      case ReminderType.BLOOD_PRESSURE:
        fallbackText = bloodPressureMessage(patient.fullName);
        templateName = config.whatsapp.templates.bloodPressure;
        templateParams = [patient.fullName];
        await primeForMeasurement(patient.id, MeasurementType.BLOOD_PRESSURE);
        break;

      case ReminderType.GLUCOSE:
        fallbackText = glucoseMessage(patient.fullName);
        templateName = config.whatsapp.templates.glucose;
        templateParams = [patient.fullName];
        await primeForMeasurement(patient.id, MeasurementType.GLUCOSE);
        break;

      default:
        continue;
    }

    const waMessageId = await sendReminder(patient.phone, templateName, templateParams, fallbackText);
    await logOutgoing(patient.id, patient.phone, fallbackText, waMessageId);

    await prisma.reminderSchedule.update({ where: { id: schedule.id }, data: { lastSentDate: today } });
  }
}

/**
 * Revisa las citas medicas proximas (dentro de las siguientes 24 horas) y
 * envia un recordatorio una sola vez por cita.
 */
async function checkAppointmentReminders() {
  const now = new Date();
  const in24h = new Date(now.getTime() + 24 * 60 * 60 * 1000);

  const appointments = await prisma.appointment.findMany({
    where: { reminderSent: false, scheduledAt: { gte: now, lte: in24h } },
    include: { patient: true },
  });

  for (const appointment of appointments) {
    if (!appointment.patient.active) continue;

    const scheduled = DateTime.fromJSDate(appointment.scheduledAt).setZone(config.timezone).setLocale('es');
    const date = scheduled.toFormat("cccc d 'de' LLLL");
    const time = scheduled.toFormat('HH:mm');

    const fallbackText = appointmentMessage(appointment.patient.fullName, date, time, appointment.location);
    const templateParams = [appointment.patient.fullName, date, time, appointment.location || 'tu clinica habitual'];

    const waMessageId = await sendReminder(
      appointment.patient.phone,
      config.whatsapp.templates.appointment,
      templateParams,
      fallbackText,
    );
    await logOutgoing(appointment.patient.id, appointment.patient.phone, fallbackText, waMessageId);

    await prisma.appointment.update({ where: { id: appointment.id }, data: { reminderSent: true } });
  }
}

/**
 * Inicia el cron que revisa cada minuto los recordatorios pendientes.
 */
export function startScheduler() {
  cron.schedule('* * * * *', async () => {
    try {
      await checkReminderSchedules();
      await checkAppointmentReminders();
    } catch (error) {
      console.error('[scheduler] Error procesando recordatorios:', error);
    }
  });
  console.log(`[scheduler] Iniciado (zona horaria: ${config.timezone})`);
}
