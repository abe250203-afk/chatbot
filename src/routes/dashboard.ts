import { Router } from 'express';
import { prisma } from '../db';
import { AlertLevel } from '../constants';

export const dashboardRouter = Router();

dashboardRouter.get('/', async (req, res) => {
  const now = new Date();
  const in7days = new Date(now.getTime() + 7 * 24 * 60 * 60 * 1000);
  const sevenDaysAgo = new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000);

  const [totalPatients, hypertensionCount, diabetesCount, activeReminders, alertsLast7Days, upcomingAppointments, recentAlerts] =
    await Promise.all([
      prisma.patient.count({ where: { active: true } }),
      prisma.patient.count({ where: { active: true, hasHypertension: true } }),
      prisma.patient.count({ where: { active: true, hasDiabetes: true } }),
      prisma.reminderSchedule.count({ where: { active: true } }),
      prisma.measurement.count({ where: { alertLevel: { not: AlertLevel.NORMAL }, takenAt: { gte: sevenDaysAgo } } }),
      prisma.appointment.findMany({
        where: { scheduledAt: { gte: now, lte: in7days } },
        include: { patient: true },
        orderBy: { scheduledAt: 'asc' },
        take: 10,
      }),
      prisma.measurement.findMany({
        where: { alertLevel: { not: AlertLevel.NORMAL } },
        include: { patient: true },
        orderBy: { takenAt: 'desc' },
        take: 5,
      }),
    ]);

  res.render('dashboard', {
    title: 'Panel',
    stats: {
      totalPatients,
      hypertensionCount,
      diabetesCount,
      activeReminders,
      alertsLast7Days,
    },
    upcomingAppointments,
    recentAlerts,
  });
});
