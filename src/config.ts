import dotenv from 'dotenv';

dotenv.config();

function required(name: string, fallback?: string): string {
  const value = process.env[name] ?? fallback;
  if (value === undefined) {
    throw new Error(`Falta la variable de entorno ${name}`);
  }
  return value;
}

function optionalNumber(name: string, fallback: number): number {
  const value = process.env[name];
  if (value === undefined || value === '') return fallback;
  const parsed = Number(value);
  return Number.isNaN(parsed) ? fallback : parsed;
}

export const config = {
  port: optionalNumber('PORT', 3000),
  sessionSecret: required('SESSION_SECRET', 'dev-secret-change-me'),
  timezone: process.env.TIMEZONE || 'America/Mexico_City',

  whatsapp: {
    apiVersion: process.env.WHATSAPP_API_VERSION || 'v21.0',
    phoneNumberId: process.env.WHATSAPP_PHONE_NUMBER_ID || '',
    accessToken: process.env.WHATSAPP_ACCESS_TOKEN || '',
    verifyToken: process.env.WHATSAPP_VERIFY_TOKEN || '',
    useTemplates: (process.env.WHATSAPP_USE_TEMPLATES || 'false').toLowerCase() === 'true',
    templateLanguage: process.env.WHATSAPP_TEMPLATE_LANGUAGE || 'es_MX',
    templates: {
      medication: process.env.WHATSAPP_TEMPLATE_MEDICATION || 'recordatorio_medicacion',
      bloodPressure: process.env.WHATSAPP_TEMPLATE_BLOOD_PRESSURE || 'recordatorio_presion',
      glucose: process.env.WHATSAPP_TEMPLATE_GLUCOSE || 'recordatorio_glucosa',
      appointment: process.env.WHATSAPP_TEMPLATE_APPOINTMENT || 'recordatorio_cita',
    },
  },

  alerts: {
    bpSystolicHigh: optionalNumber('BP_SYSTOLIC_HIGH', 140),
    bpDiastolicHigh: optionalNumber('BP_DIASTOLIC_HIGH', 90),
    bpSystolicLow: optionalNumber('BP_SYSTOLIC_LOW', 90),
    bpDiastolicLow: optionalNumber('BP_DIASTOLIC_LOW', 60),
    glucoseHigh: optionalNumber('GLUCOSE_HIGH', 180),
    glucoseLow: optionalNumber('GLUCOSE_LOW', 70),
  },

  admin: {
    name: process.env.ADMIN_NAME || 'Administrador',
    email: process.env.ADMIN_EMAIL || 'admin@example.com',
    password: process.env.ADMIN_PASSWORD || 'admin123',
  },
};
