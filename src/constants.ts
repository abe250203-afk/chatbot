// Valores permitidos para los campos de tipo texto del esquema de Prisma.
// Centralizados aqui para evitar "strings magicos" repartidos por el codigo.

export const ReminderType = {
  MEDICATION: 'MEDICATION',
  BLOOD_PRESSURE: 'BLOOD_PRESSURE',
  GLUCOSE: 'GLUCOSE',
  APPOINTMENT: 'APPOINTMENT',
} as const;
export type ReminderType = (typeof ReminderType)[keyof typeof ReminderType];

export const ReminderTypeLabels: Record<ReminderType, string> = {
  MEDICATION: 'Medicamento',
  BLOOD_PRESSURE: 'Presion arterial',
  GLUCOSE: 'Glucosa',
  APPOINTMENT: 'Cita medica',
};

export const MeasurementType = {
  BLOOD_PRESSURE: 'BLOOD_PRESSURE',
  GLUCOSE: 'GLUCOSE',
} as const;
export type MeasurementType = (typeof MeasurementType)[keyof typeof MeasurementType];

export const AlertLevel = {
  NORMAL: 'NORMAL',
  LOW: 'LOW',
  HIGH: 'HIGH',
} as const;
export type AlertLevel = (typeof AlertLevel)[keyof typeof AlertLevel];

export const AlertLevelLabels: Record<AlertLevel, string> = {
  NORMAL: 'Normal',
  LOW: 'Bajo',
  HIGH: 'Alto',
};

export const MessageDirection = {
  IN: 'IN',
  OUT: 'OUT',
} as const;
export type MessageDirection = (typeof MessageDirection)[keyof typeof MessageDirection];

export const ConversationStateValue = {
  IDLE: 'IDLE',
  AWAITING_BP: 'AWAITING_BP',
  AWAITING_GLUCOSE: 'AWAITING_GLUCOSE',
} as const;
export type ConversationStateValue =
  (typeof ConversationStateValue)[keyof typeof ConversationStateValue];

// Dias de la semana en formato ISO (1=Lunes ... 7=Domingo)
export const WEEKDAYS: { value: number; label: string }[] = [
  { value: 1, label: 'Lun' },
  { value: 2, label: 'Mar' },
  { value: 3, label: 'Mie' },
  { value: 4, label: 'Jue' },
  { value: 5, label: 'Vie' },
  { value: 6, label: 'Sab' },
  { value: 7, label: 'Dom' },
];
