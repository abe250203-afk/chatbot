import path from 'path';
import express from 'express';
import expressLayouts from 'express-ejs-layouts';
import session from 'express-session';
import methodOverride from 'method-override';
import { DateTime } from 'luxon';
import { config } from './config';
import { startScheduler } from './scheduler';
import { webhookRouter } from './whatsapp/webhook';
import { authRouter } from './routes/auth';
import { dashboardRouter } from './routes/dashboard';
import { patientsRouter } from './routes/patients';
import { medicationsNestedRouter, medicationsRouter } from './routes/medications';
import { schedulesNestedRouter, schedulesRouter } from './routes/schedules';
import { appointmentsNestedRouter, appointmentsRouter } from './routes/appointments';
import { alertsRouter } from './routes/alerts';
import { requireAuth, attachUser } from './middleware/auth';

const app = express();

// --- Vistas (EJS + layout comun) ---
app.set('view engine', 'ejs');
app.set('views', path.join(process.cwd(), 'src', 'views'));
app.use(expressLayouts);
app.set('layout', 'layout');

// --- Middlewares generales ---
app.use(express.json());
app.use(express.urlencoded({ extended: true }));
app.use(
  methodOverride((req) => {
    if (req.body && typeof req.body === 'object' && '_method' in req.body) {
      const method = req.body._method;
      delete req.body._method;
      return method;
    }
  }),
);
app.use(express.static(path.join(process.cwd(), 'public')));
app.use(
  session({
    secret: config.sessionSecret,
    resave: false,
    saveUninitialized: false,
  }),
);

// --- Webhook de WhatsApp (sin autenticacion, lo llama Meta) ---
app.use('/webhook', webhookRouter);

// --- Autenticacion ---
app.use(authRouter);

// --- Rutas protegidas (panel web) ---
app.use(attachUser);
app.use((req, res, next) => {
  res.locals.currentPath = req.path;
  res.locals.formatDateTime = (date: Date | string, fmt = "dd/LL/yyyy HH:mm") =>
    DateTime.fromJSDate(new Date(date)).setZone(config.timezone).setLocale('es').toFormat(fmt);
  next();
});

app.use('/', requireAuth, dashboardRouter);
app.use('/alerts', requireAuth, alertsRouter);
app.use('/patients/:patientId/medications', requireAuth, medicationsNestedRouter);
app.use('/patients/:patientId/schedules', requireAuth, schedulesNestedRouter);
app.use('/patients/:patientId/appointments', requireAuth, appointmentsNestedRouter);
app.use('/medications', requireAuth, medicationsRouter);
app.use('/schedules', requireAuth, schedulesRouter);
app.use('/appointments', requireAuth, appointmentsRouter);
app.use('/patients', requireAuth, patientsRouter);

app.listen(config.port, () => {
  console.log(`Servidor escuchando en http://localhost:${config.port}`);
  startScheduler();
});
