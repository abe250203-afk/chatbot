import axios from 'axios';
import { config } from '../config';

const BASE_URL = `https://graph.facebook.com/${config.whatsapp.apiVersion}/${config.whatsapp.phoneNumberId}/messages`;

function authHeaders() {
  return {
    Authorization: `Bearer ${config.whatsapp.accessToken}`,
    'Content-Type': 'application/json',
  };
}

/**
 * Envia un mensaje de texto libre. Solo funciona dentro de la ventana de
 * 24 horas posterior al ultimo mensaje recibido del paciente (regla de
 * WhatsApp Cloud API), o en el sandbox de pruebas.
 */
export async function sendTextMessage(to: string, body: string): Promise<string | null> {
  if (!config.whatsapp.accessToken || !config.whatsapp.phoneNumberId) {
    console.warn('[whatsapp] Faltan credenciales de WhatsApp Cloud API, mensaje no enviado:', body);
    return null;
  }

  try {
    const response = await axios.post(
      BASE_URL,
      {
        messaging_product: 'whatsapp',
        to,
        type: 'text',
        text: { body },
      },
      { headers: authHeaders() },
    );
    return response.data?.messages?.[0]?.id ?? null;
  } catch (error: any) {
    console.error('[whatsapp] Error al enviar mensaje de texto:', error.response?.data || error.message);
    return null;
  }
}

/**
 * Envia un mensaje basado en una plantilla (template) previamente aprobada
 * por Meta. Necesario para iniciar conversaciones (recordatorios) fuera de
 * la ventana de 24 horas.
 *
 * @param to Numero de telefono en formato internacional (sin "+")
 * @param templateName Nombre exacto de la plantilla aprobada en Meta
 * @param bodyParameters Lista de valores para las variables {{1}}, {{2}}, ... del cuerpo de la plantilla
 */
export async function sendTemplateMessage(
  to: string,
  templateName: string,
  bodyParameters: string[] = [],
): Promise<string | null> {
  if (!config.whatsapp.accessToken || !config.whatsapp.phoneNumberId) {
    console.warn(
      `[whatsapp] Faltan credenciales de WhatsApp Cloud API, plantilla "${templateName}" no enviada`,
    );
    return null;
  }

  try {
    const response = await axios.post(
      BASE_URL,
      {
        messaging_product: 'whatsapp',
        to,
        type: 'template',
        template: {
          name: templateName,
          language: { code: config.whatsapp.templateLanguage },
          components:
            bodyParameters.length > 0
              ? [
                  {
                    type: 'body',
                    parameters: bodyParameters.map((text) => ({ type: 'text', text })),
                  },
                ]
              : [],
        },
      },
      { headers: authHeaders() },
    );
    return response.data?.messages?.[0]?.id ?? null;
  } catch (error: any) {
    console.error(
      `[whatsapp] Error al enviar plantilla "${templateName}":`,
      error.response?.data || error.message,
    );
    return null;
  }
}

/**
 * Envia un recordatorio usando plantilla o texto libre segun la
 * configuracion WHATSAPP_USE_TEMPLATES. Util para el scheduler, que envia
 * mensajes de forma proactiva (fuera de la ventana de 24h).
 */
export async function sendReminder(
  to: string,
  templateName: string,
  bodyParameters: string[],
  fallbackText: string,
): Promise<string | null> {
  if (config.whatsapp.useTemplates) {
    return sendTemplateMessage(to, templateName, bodyParameters);
  }
  return sendTextMessage(to, fallbackText);
}
