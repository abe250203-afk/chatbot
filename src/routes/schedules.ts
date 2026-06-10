import { Router } from 'express';
import { prisma } from '../db';
import { ReminderType, ReminderTypeLabels, WEEKDAYS } from '../constants';

// Montado en /patients/:patientId/schedules (solo creacion)
export const schedulesNestedRouter = Router({ mergeParams: true });

// Montado en /schedules (editar/actualizar/eliminar)
export const schedulesRouter = Router();

function parseDays(body: any): string {
  const days = Array.isArray(body.daysOfWeek) ? body.daysOfWeek : [body.daysOfWeek].filter(Boolean);
  return days.length > 0 ? days.join(',') : '1,2,3,4,5,6,7';
}

schedulesNestedRouter.post<{ patientId: string }>('/', async (req, res) => {
  const patientId = Number(req.params.patientId);
  await prisma.reminderSchedule.create({
    data: {
      patientId,
      type: req.body.type,
      medicationId: req.body.medicationId ? Number(req.body.medicationId) : null,
      time: req.body.time,
      daysOfWeek: parseDays(req.body),
      note: req.body.note || null,
      active: true,
    },
  });
  res.redirect(`/patients/${patientId}#recordatorios`);
});

schedulesRouter.get('/:id/edit', async (req, res) => {
  const id = Number(req.params.id);
  const schedule = await prisma.reminderSchedule.findUnique({ where: { id }, include: { patient: { include: { medications: true } } } });
  if (!schedule) return res.redirect('/patients');
  res.render('schedules/form', {
    title: 'Editar recordatorio',
    schedule,
    patient: schedule.patient,
    selectedDays: schedule.daysOfWeek.split(',').map((d) => d.trim()),
    ReminderType,
    ReminderTypeLabels,
    WEEKDAYS,
  });
});

schedulesRouter.put('/:id', async (req, res) => {
  const id = Number(req.params.id);
  const schedule = await prisma.reminderSchedule.update({
    where: { id },
    data: {
      type: req.body.type,
      medicationId: req.body.medicationId ? Number(req.body.medicationId) : null,
      time: req.body.time,
      daysOfWeek: parseDays(req.body),
      note: req.body.note || null,
      active: req.body.active === 'on',
      lastSentDate: null, // permite que el recordatorio se vuelva a enviar hoy si se edita
    },
  });
  res.redirect(`/patients/${schedule.patientId}#recordatorios`);
});

schedulesRouter.delete('/:id', async (req, res) => {
  const id = Number(req.params.id);
  const schedule = await prisma.reminderSchedule.delete({ where: { id } });
  res.redirect(`/patients/${schedule.patientId}#recordatorios`);
});
