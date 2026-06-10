import { Router } from 'express';
import {
  listPatients,
  getPatientById,
  getPatientWithDetails,
  createPatient,
  updatePatient,
  deletePatient,
} from '../services/patientService';
import { ReminderType, ReminderTypeLabels, AlertLevel, AlertLevelLabels, MeasurementType, WEEKDAYS } from '../constants';

export const patientsRouter = Router();

patientsRouter.get('/', async (req, res) => {
  const patients = await listPatients();
  res.render('patients/list', { title: 'Pacientes', patients });
});

patientsRouter.get('/new', (req, res) => {
  res.render('patients/form', { title: 'Nuevo paciente', patient: null, error: req.query.error });
});

patientsRouter.post('/', async (req, res) => {
  try {
    await createPatient({
      fullName: req.body.fullName,
      phone: req.body.phone,
      birthDate: req.body.birthDate || null,
      sex: req.body.sex || null,
      hasHypertension: req.body.hasHypertension === 'on',
      hasDiabetes: req.body.hasDiabetes === 'on',
      notes: req.body.notes,
    });
    res.redirect('/patients');
  } catch (error: any) {
    const message = error.code === 'P2002' ? 'Ya existe un paciente con ese numero de telefono' : 'No se pudo crear el paciente';
    res.redirect(`/patients/new?error=${encodeURIComponent(message)}`);
  }
});

patientsRouter.get('/:id', async (req, res) => {
  const id = Number(req.params.id);
  const patient = await getPatientWithDetails(id);
  if (!patient) return res.redirect('/patients');

  res.render('patients/detail', {
    title: patient.fullName,
    patient,
    ReminderType,
    ReminderTypeLabels,
    AlertLevel,
    AlertLevelLabels,
    MeasurementType,
    WEEKDAYS,
  });
});

patientsRouter.get('/:id/edit', async (req, res) => {
  const id = Number(req.params.id);
  const patient = await getPatientById(id);
  if (!patient) return res.redirect('/patients');
  res.render('patients/form', { title: 'Editar paciente', patient, error: req.query.error });
});

patientsRouter.put('/:id', async (req, res) => {
  const id = Number(req.params.id);
  try {
    await updatePatient(id, {
      fullName: req.body.fullName,
      phone: req.body.phone,
      birthDate: req.body.birthDate || null,
      sex: req.body.sex || null,
      hasHypertension: req.body.hasHypertension === 'on',
      hasDiabetes: req.body.hasDiabetes === 'on',
      notes: req.body.notes,
      active: req.body.active === 'on',
    });
    res.redirect(`/patients/${id}`);
  } catch (error: any) {
    const message = error.code === 'P2002' ? 'Ya existe un paciente con ese numero de telefono' : 'No se pudo actualizar el paciente';
    res.redirect(`/patients/${id}/edit?error=${encodeURIComponent(message)}`);
  }
});

patientsRouter.delete('/:id', async (req, res) => {
  const id = Number(req.params.id);
  await deletePatient(id);
  res.redirect('/patients');
});
