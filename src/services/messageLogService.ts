import { prisma } from '../db';
import { MessageDirection } from '../constants';

export function logIncoming(patientId: number | null | undefined, phone: string, body: string, waMessageId?: string) {
  return prisma.messageLog.create({
    data: { patientId: patientId ?? undefined, phone, direction: MessageDirection.IN, body, waMessageId },
  });
}

export function logOutgoing(
  patientId: number | null | undefined,
  phone: string,
  body: string,
  waMessageId?: string | null,
) {
  return prisma.messageLog.create({
    data: {
      patientId: patientId ?? undefined,
      phone,
      direction: MessageDirection.OUT,
      body,
      waMessageId: waMessageId ?? undefined,
    },
  });
}
