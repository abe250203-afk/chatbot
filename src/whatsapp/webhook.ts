import { Router } from 'express';
import { prisma } from '../db';
import { config } from '../config';
import { handleIncomingMessage } from './conversation';
import { sendTextMessage } from './client';
import { logIncoming, logOutgoing } from '../services/messageLogService';

export const webhookRouter = Router();

// Normaliza un numero de telefono dejando solo digitos (formato usado por
// WhatsApp Cloud API, sin "+" ni espacios).
export function normalizePhone(phone: string): string {
  return phone.replace(/\D/g, '');
}

// Verificacion del webhook (handshake inicial requerido por Meta)
webhookRouter.get('/', (req, res) => {
  const mode = req.query['hub.mode'];
  const token = req.query['hub.verify_token'];
  const challenge = req.query['hub.challenge'];

  if (mode === 'subscribe' && token === config.whatsapp.verifyToken) {
    res.status(200).send(challenge);
  } else {
    res.sendStatus(403);
  }
});

// Recepcion de mensajes entrantes
webhookRouter.post('/', async (req, res) => {
  // Responder rapido a Meta para evitar reintentos
  res.sendStatus(200);

  try {
    const entries = req.body?.entry || [];
    for (const entry of entries) {
      for (const change of entry.changes || []) {
        const value = change.value || {};
        const messages = value.messages || [];

        for (const message of messages) {
          const from = normalizePhone(message.from);
          const text = message.text?.body ?? message.button?.text ?? message.interactive?.button_reply?.title ?? '';

          const patient = await prisma.patient.findUnique({ where: { phone: from } });

          await logIncoming(patient?.id, from, text || `[mensaje tipo ${message.type}]`, message.id);

          let reply: string;
          if (!patient || !patient.active) {
            reply =
              'Hola, este numero no esta registrado en nuestro sistema de seguimiento medico. ' +
              'Si crees que esto es un error, comunicate con tu clinica.';
          } else if (message.type !== 'text') {
            reply = 'Por ahora solo puedo entender mensajes de texto. Escribe *MENU* para ver las opciones disponibles.';
          } else {
            reply = await handleIncomingMessage(patient, text);
          }

          const waMessageId = await sendTextMessage(from, reply);
          await logOutgoing(patient?.id, from, reply, waMessageId);
        }
      }
    }
  } catch (error) {
    console.error('[webhook] Error procesando mensaje entrante:', error);
  }
});
