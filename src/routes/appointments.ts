import { Router } from 'express';
import { DateTime } from 'luxon';
import { prisma } from '../db';
import { config } from '../config';

// Montado en /patients/:patientId/appointments (solo creacion)
export const appointmentsNestedRouter = Router({ mergeParams: true });

// Montado en /appointments (editar/actualizar/eliminar)
export const appointmentsRouter = Router();

function combineDateTime(date: string, time: string): Date {
  return DateTime.fromFormat(`${date} ${time}`, 'yyyy-LL-dd HH:mm', { zone: config.timezone }).toJSDate();
}

appointmentsNestedRouter.post<{ patientId: string }>('/', async (req, res) => {
  const patientId = Number(req.params.patientId);
  await prisma.appointment.create({
    data: {
      patientId,
      scheduledAt: combineDateTime(req.body.date, req.body.time),
      location: req.body.location || null,
      reason: req.body.reason || null,
    },
  });
  res.redirect(`/patients/${patientId}#citas`);
});

appointmentsRouter.get('/:id/edit', async (req, res) => {
  const id = Number(req.params.id);
  const appointment = await prisma.appointment.findUnique({ where: { id }, include: { patient: true } });
  if (!appointment) return res.redirect('/patients');

  const local = DateTime.fromJSDate(appointment.scheduledAt).setZone(config.timezone);
  res.render('appointments/form', {
    title: 'Editar cita',
    appointment,
    patient: appointment.patient,
    dateValue: local.toFormat('yyyy-LL-dd'),
    timeValue: local.toFormat('HH:mm'),
  });
});

appointmentsRouter.put('/:id', async (req, res) => {
  const id = Number(req.params.id);
  const appointment = await prisma.appointment.update({
    where: { id },
    data: {
      scheduledAt: combineDateTime(req.body.date, req.body.time),
      location: req.body.location || null,
      reason: req.body.reason || null,
      reminderSent: false,
    },
  });
  res.redirect(`/patients/${appointment.patientId}#citas`);
});

appointmentsRouter.delete('/:id', async (req, res) => {
  const id = Number(req.params.id);
  const appointment = await prisma.appointment.delete({ where: { id } });
  res.redirect(`/patients/${appointment.patientId}#citas`);
});
