import { DateTime } from 'luxon';
import { prisma } from '../db';
import { config } from '../config';
import { ConversationStateValue, AlertLevel, AlertLevelLabels, MeasurementType } from '../constants';
import { recordBloodPressure, recordGlucose, getRecentMeasurements } from '../services/measurementService';
import { bloodPressureFeedback, glucoseFeedback } from '../services/alertService';
import type { Patient } from '@prisma/client';

const MENU_TEXT =
  'Hola 👋 Soy tu asistente para el cuidado de tu salud.\n\n' +
  'Elige una opcion escribiendo el numero o la palabra:\n' +
  '1️⃣ *PRESION* - Registrar mi presion arterial\n' +
  '2️⃣ *GLUCOSA* - Registrar mi nivel de glucosa\n' +
  '3️⃣ *CITAS* - Ver mi proxima cita medica\n' +
  '4️⃣ *HISTORIAL* - Ver mis ultimos registros\n\n' +
  'En cualquier momento puedes escribir *MENU* para ver estas opciones de nuevo.';

async function getOrCreateConversationState(patientId: number) {
  const existing = await prisma.conversationState.findUnique({ where: { patientId } });
  if (existing) return existing;
  return prisma.conversationState.create({ data: { patientId, state: ConversationStateValue.IDLE } });
}

async function setConversationState(patientId: number, state: ConversationStateValue) {
  await prisma.conversationState.upsert({
    where: { patientId },
    update: { state },
    create: { patientId, state },
  });
}

function parseBloodPressure(text: string): { systolic: number; diastolic: number } | null {
  const match = text.match(/^(\d{2,3})\s*[\/\-]\s*(\d{2,3})$/);
  if (!match) return null;
  const systolic = parseInt(match[1], 10);
  const diastolic = parseInt(match[2], 10);
  if (systolic < 50 || systolic > 260) return null;
  if (diastolic < 30 || diastolic > 160) return null;
  if (systolic <= diastolic) return null;
  return { systolic, diastolic };
}

function parseGlucose(text: string): number | null {
  const match = text.match(/^(\d{2,3})$/);
  if (!match) return null;
  const value = parseInt(match[1], 10);
  if (value < 20 || value > 600) return null;
  return value;
}

async function buildAppointmentReply(patientId: number): Promise<string> {
  const appointment = await prisma.appointment.findFirst({
    where: { patientId, scheduledAt: { gte: new Date() } },
    orderBy: { scheduledAt: 'asc' },
  });

  if (!appointment) {
    return 'No tienes citas medicas programadas por el momento. 📅';
  }

  const date = DateTime.fromJSDate(appointment.scheduledAt)
    .setZone(config.timezone)
    .setLocale('es')
    .toFormat("cccc d 'de' LLLL 'a las' HH:mm");

  let reply = `📅 Tu proxima cita es el *${date}*`;
  if (appointment.location) reply += `\n📍 Lugar: ${appointment.location}`;
  if (appointment.reason) reply += `\n📝 Motivo: ${appointment.reason}`;
  return reply;
}

async function buildHistoryReply(patientId: number): Promise<string> {
  const measurements = await getRecentMeasurements(patientId, 5);
  if (measurements.length === 0) {
    return 'Aun no tienes mediciones registradas. Escribe *PRESION* o *GLUCOSA* para registrar una.';
  }

  const lines = measurements.map((m) => {
    const date = DateTime.fromJSDate(m.takenAt).setZone(config.timezone).toFormat('dd/LL HH:mm');
    const alertTag = m.alertLevel !== AlertLevel.NORMAL ? ` (${AlertLevelLabels[m.alertLevel as AlertLevel]})` : '';
    if (m.type === MeasurementType.BLOOD_PRESSURE) {
      return `• ${date} - Presion: ${m.systolic}/${m.diastolic} mmHg${alertTag}`;
    }
    return `• ${date} - Glucosa: ${m.glucose} mg/dL${alertTag}`;
  });

  return `🗒️ Tus ultimos registros:\n${lines.join('\n')}`;
}

/**
 * Procesa un mensaje de texto entrante de un paciente ya registrado y
 * devuelve el texto de la respuesta que el bot debe enviar.
 */
export async function handleIncomingMessage(patient: Patient, rawText: string): Promise<string> {
  const text = rawText.trim();
  const upper = text.toUpperCase();
  const conversation = await getOrCreateConversationState(patient.id);

  // --- Estado: esperando lectura de presion arterial ---
  if (conversation.state === ConversationStateValue.AWAITING_BP) {
    if (upper === 'CANCELAR' || upper === 'MENU') {
      await setConversationState(patient.id, ConversationStateValue.IDLE);
      return upper === 'CANCELAR' ? 'De acuerdo, cancelado. ' + MENU_TEXT : MENU_TEXT;
    }
    const bp = parseBloodPressure(text);
    if (!bp) {
      return (
        'No entendi ese valor. Por favor responde con el formato *SISTOLICA/DIASTOLICA*, por ejemplo *120/80*.\n' +
        '(Escribe *CANCELAR* para volver al menu)'
      );
    }
    const measurement = await recordBloodPressure(patient.id, bp.systolic, bp.diastolic);
    await setConversationState(patient.id, ConversationStateValue.IDLE);
    return bloodPressureFeedback(bp.systolic, bp.diastolic, measurement.alertLevel as AlertLevel);
  }

  // --- Estado: esperando lectura de glucosa ---
  if (conversation.state === ConversationStateValue.AWAITING_GLUCOSE) {
    if (upper === 'CANCELAR' || upper === 'MENU') {
      await setConversationState(patient.id, ConversationStateValue.IDLE);
      return upper === 'CANCELAR' ? 'De acuerdo, cancelado. ' + MENU_TEXT : MENU_TEXT;
    }
    const glucose = parseGlucose(text);
    if (glucose === null) {
      return (
        'No entendi ese valor. Por favor responde solo con el numero de tu glucosa en mg/dL, por ejemplo *110*.\n' +
        '(Escribe *CANCELAR* para volver al menu)'
      );
    }
    const measurement = await recordGlucose(patient.id, glucose);
    await setConversationState(patient.id, ConversationStateValue.IDLE);
    return glucoseFeedback(glucose, measurement.alertLevel as AlertLevel);
  }

  // --- Estado: IDLE, interpretar comandos ---
  if (['MENU', 'AYUDA', 'HOLA', 'HI', 'INICIO', ''].includes(upper)) {
    return MENU_TEXT;
  }

  if (upper === '1' || upper.includes('PRESION') || upper.includes('PRESIÓN')) {
    await setConversationState(patient.id, ConversationStateValue.AWAITING_BP);
    return 'Por favor responde con tu presion arterial en formato *SISTOLICA/DIASTOLICA*, por ejemplo *120/80*.';
  }

  if (upper === '2' || upper.includes('GLUCOSA')) {
    await setConversationState(patient.id, ConversationStateValue.AWAITING_GLUCOSE);
    return 'Por favor responde solo con el valor de tu glucosa en mg/dL, por ejemplo *110*.';
  }

  if (upper === '3' || upper.includes('CITA')) {
    return buildAppointmentReply(patient.id);
  }

  if (upper === '4' || upper.includes('HISTORIAL') || upper.includes('REGISTRO')) {
    return buildHistoryReply(patient.id);
  }

  if (['LISTO', 'HECHO', 'OK', 'YA', 'YA TOME', 'YA TOMÉ'].includes(upper)) {
    return '👍 ¡Excelente! Gracias por confirmar. Sigue cuidando tu salud.';
  }

  return `No entendi tu mensaje. ${MENU_TEXT}`;
}

/**
 * Pone a un paciente en espera de una lectura de presion arterial o
 * glucosa. Lo usa el scheduler cuando envia un recordatorio de medicion,
 * para que la siguiente respuesta del paciente se interprete como esa
 * lectura sin necesidad de pasar primero por el menu.
 */
export async function primeForMeasurement(
  patientId: number,
  type: typeof MeasurementType.BLOOD_PRESSURE | typeof MeasurementType.GLUCOSE,
) {
  const state =
    type === MeasurementType.BLOOD_PRESSURE
      ? ConversationStateValue.AWAITING_BP
      : ConversationStateValue.AWAITING_GLUCOSE;
  await setConversationState(patientId, state);
}
