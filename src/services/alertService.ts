import { config } from '../config';
import { AlertLevel } from '../constants';

/**
 * Evalua una lectura de presion arterial contra los umbrales configurados
 * (BP_SYSTOLIC_HIGH, BP_DIASTOLIC_HIGH, BP_SYSTOLIC_LOW, BP_DIASTOLIC_LOW).
 */
export function evaluateBloodPressure(systolic: number, diastolic: number): AlertLevel {
  const { bpSystolicHigh, bpDiastolicHigh, bpSystolicLow, bpDiastolicLow } = config.alerts;

  if (systolic >= bpSystolicHigh || diastolic >= bpDiastolicHigh) {
    return AlertLevel.HIGH;
  }
  if (systolic <= bpSystolicLow || diastolic <= bpDiastolicLow) {
    return AlertLevel.LOW;
  }
  return AlertLevel.NORMAL;
}

/**
 * Evalua una lectura de glucosa (mg/dL) contra los umbrales configurados
 * (GLUCOSE_HIGH, GLUCOSE_LOW).
 */
export function evaluateGlucose(glucose: number): AlertLevel {
  const { glucoseHigh, glucoseLow } = config.alerts;

  if (glucose >= glucoseHigh) return AlertLevel.HIGH;
  if (glucose <= glucoseLow) return AlertLevel.LOW;
  return AlertLevel.NORMAL;
}

/**
 * Mensaje de retroalimentacion enviado al paciente luego de registrar una
 * presion arterial, segun el nivel de alerta detectado.
 */
export function bloodPressureFeedback(
  systolic: number,
  diastolic: number,
  level: AlertLevel,
): string {
  const reading = `${systolic}/${diastolic} mmHg`;
  switch (level) {
    case AlertLevel.HIGH:
      return (
        `⚠️ Registramos tu presion arterial: ${reading}. Este valor esta por encima de lo recomendado.\n` +
        `Por favor contacta a tu medico o acude a un servicio de salud si presentas dolor de cabeza, mareo o malestar.`
      );
    case AlertLevel.LOW:
      return (
        `⚠️ Registramos tu presion arterial: ${reading}. Este valor esta por debajo de lo recomendado.\n` +
        `Si sientes mareo, debilidad o desmayo, contacta a tu medico.`
      );
    default:
      return `✅ Registramos tu presion arterial: ${reading}. ¡Esta dentro de tu rango normal! Sigue asi.`;
  }
}

/**
 * Mensaje de retroalimentacion enviado al paciente luego de registrar una
 * glucosa, segun el nivel de alerta detectado.
 */
export function glucoseFeedback(glucose: number, level: AlertLevel): string {
  const reading = `${glucose} mg/dL`;
  switch (level) {
    case AlertLevel.HIGH:
      return (
        `⚠️ Registramos tu nivel de glucosa: ${reading}. Este valor esta por encima de lo recomendado.\n` +
        `Recuerda seguir tu tratamiento y contacta a tu medico si se mantiene elevado.`
      );
    case AlertLevel.LOW:
      return (
        `⚠️ Registramos tu nivel de glucosa: ${reading}. Este valor esta por debajo de lo recomendado.\n` +
        `Si sientes temblores, sudoracion o mareo, consume algo dulce y contacta a tu medico.`
      );
    default:
      return `✅ Registramos tu nivel de glucosa: ${reading}. ¡Esta dentro de tu rango normal! Sigue asi.`;
  }
}
