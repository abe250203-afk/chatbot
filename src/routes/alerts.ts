import { Router } from 'express';
import { getRecentAlerts } from '../services/measurementService';
import { AlertLevelLabels, MeasurementType } from '../constants';

export const alertsRouter = Router();

alertsRouter.get('/', async (req, res) => {
  const alerts = await getRecentAlerts(50);
  res.render('alerts', { title: 'Alertas', alerts, AlertLevelLabels, MeasurementType });
});
