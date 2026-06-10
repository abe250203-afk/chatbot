import { Router } from 'express';
import { prisma } from '../db';

// Montado en /patients/:patientId/medications (solo creacion)
export const medicationsNestedRouter = Router({ mergeParams: true });

// Montado en /medications (editar/actualizar/eliminar)
export const medicationsRouter = Router();

medicationsNestedRouter.post<{ patientId: string }>('/', async (req, res) => {
  const patientId = Number(req.params.patientId);
  await prisma.medication.create({
    data: {
      patientId,
      name: req.body.name,
      dose: req.body.dose || null,
      instructions: req.body.instructions || null,
      active: true,
    },
  });
  res.redirect(`/patients/${patientId}#medicamentos`);
});

medicationsRouter.get('/:id/edit', async (req, res) => {
  const id = Number(req.params.id);
  const medication = await prisma.medication.findUnique({ where: { id } });
  if (!medication) return res.redirect('/patients');
  res.render('medications/form', { title: 'Editar medicamento', medication });
});

medicationsRouter.put('/:id', async (req, res) => {
  const id = Number(req.params.id);
  const medication = await prisma.medication.update({
    where: { id },
    data: {
      name: req.body.name,
      dose: req.body.dose || null,
      instructions: req.body.instructions || null,
      active: req.body.active === 'on',
    },
  });
  res.redirect(`/patients/${medication.patientId}#medicamentos`);
});

medicationsRouter.delete('/:id', async (req, res) => {
  const id = Number(req.params.id);
  const medication = await prisma.medication.delete({ where: { id } });
  res.redirect(`/patients/${medication.patientId}#medicamentos`);
});
