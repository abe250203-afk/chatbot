# Chatbot de WhatsApp para pacientes cronicos (hipertension y diabetes)

Sistema completo (bot de WhatsApp + base de datos + panel web) para dar
seguimiento a pacientes con **hipertension** y/o **diabetes**:

- Envia **recordatorios automaticos** por WhatsApp (medicamentos, presion
  arterial, glucosa, citas medicas).
- Permite que el paciente **responda por WhatsApp** para registrar sus
  mediciones (presion arterial / glucosa), consultar su proxima cita o ver
  su historial reciente.
- Detecta automaticamente **valores fuera de rango** (alertas) segun
  umbrales configurables.
- Incluye un **panel web** para que el personal de salud administre
  pacientes, medicamentos, recordatorios, citas y revise alertas.

## Stack tecnico

- **Node.js + TypeScript + Express**
- **Prisma ORM** con **SQLite** por defecto (un solo archivo, sin instalar
  nada). Se puede cambiar a PostgreSQL o MySQL mas adelante cambiando una
  linea en `prisma/schema.prisma` y la variable `DATABASE_URL`.
- **WhatsApp Cloud API** (Meta for Developers) para enviar/recibir mensajes.
- **EJS + Bootstrap 5** para el panel web (sin necesidad de un build de
  frontend separado).
- **node-cron** para revisar y enviar los recordatorios cada minuto.

## Estructura del proyecto

```
prisma/
  schema.prisma      Modelos de datos (pacientes, medicamentos, etc.)
  seed.ts             Datos de ejemplo + usuario administrador
src/
  config.ts           Lectura de variables de entorno
  constants.ts        Valores constantes (tipos de recordatorio, etc.)
  db.ts               Cliente de Prisma
  server.ts           Punto de entrada (Express)
  middleware/         Autenticacion del panel
  whatsapp/
    client.ts         Envio de mensajes via WhatsApp Cloud API
    webhook.ts         Recepcion de mensajes (webhook de Meta)
    conversation.ts     Logica conversacional del bot
  scheduler/          Cron que envia los recordatorios programados
  services/           Logica de negocio (alertas, mediciones, etc.)
  routes/             Rutas del panel web (CRUD)
  views/              Plantillas EJS del panel web
public/               Archivos estaticos (CSS)
```

## 1. Instalacion

Requisitos: Node.js 18 o superior.

```bash
npm install
cp .env.example .env
```

Edita `.env` y ajusta al menos:

- `SESSION_SECRET`: cualquier cadena secreta para las sesiones del panel.
- `TIMEZONE`: zona horaria usada para programar los recordatorios (ej.
  `America/Mexico_City`, `America/Bogota`, `America/Argentina/Buenos_Aires`).
- Las credenciales de `WHATSAPP_*` (ver seccion 3).
- `ADMIN_EMAIL` / `ADMIN_PASSWORD`: credenciales del usuario administrador
  inicial del panel.

## 2. Base de datos

Por defecto se usa **SQLite** (archivo `prisma/dev.db`), no requiere instalar
ningun servidor.

Crear la base de datos y las tablas:

```bash
npx prisma migrate dev --name init
```

Cargar datos de ejemplo (usuario administrador + 3 pacientes de ejemplo con
medicamentos, recordatorios y citas):

```bash
npx prisma db seed
```

Esto imprime el correo y contrasena del usuario administrador (por defecto
`admin@example.com` / `admin123`, configurables en `.env`).

### Cambiar a PostgreSQL o MySQL mas adelante

Cuando definas el volumen de datos y decidas usar otra base de datos:

1. En `prisma/schema.prisma`, cambia:
   ```prisma
   datasource db {
     provider = "postgresql" // o "mysql"
     url      = env("DATABASE_URL")
   }
   ```
2. En `.env`, cambia `DATABASE_URL` por la cadena de conexion de tu nueva
   base de datos, por ejemplo:
   - PostgreSQL: `postgresql://usuario:password@localhost:5432/midb`
   - MySQL: `mysql://usuario:password@localhost:3306/midb`
3. Ejecuta de nuevo `npx prisma migrate dev --name init` y `npx prisma db seed`.

El resto del codigo (rutas, servicios, vistas) **no necesita cambios**: todo
pasa por Prisma.

## 3. Configurar WhatsApp Cloud API (Meta)

1. Entra a [Meta for Developers](https://developers.facebook.com/) y crea una
   App de tipo **"Business"**.
2. Agrega el producto **WhatsApp** a la app.
3. En la seccion **API Setup** de WhatsApp obtendras:
   - Un **numero de prueba** (test number) y un **Phone number ID**.
   - Un **token de acceso temporal** (valido 24h) o, mejor, genera un
     **token permanente** desde un **System User** en Business Manager.
4. Copia esos valores a tu `.env`:
   ```
   WHATSAPP_PHONE_NUMBER_ID=xxxxxxxxxxxxxxx
   WHATSAPP_ACCESS_TOKEN=EAAxxxxxxxxxxxxxxxxxxxxxxxxxx
   ```
5. Define un **token de verificacion** propio (cualquier cadena que tu
   inventes) y ponlo en `WHATSAPP_VERIFY_TOKEN`.

### Configurar el Webhook

Meta necesita poder llamar a `https://TU_DOMINIO/webhook`. Para desarrollo
local, expon tu servidor con [ngrok](https://ngrok.com/) (o similar):

```bash
npm run dev
ngrok http 3000
```

En la consola de Meta, dentro de **WhatsApp > Configuration > Webhook**:

- **Callback URL**: `https://<tu-url-de-ngrok>/webhook`
- **Verify token**: el mismo valor que pusiste en `WHATSAPP_VERIFY_TOKEN`
- En **Webhook fields**, suscribete al campo **`messages`**.

### Numeros de prueba (sandbox)

Mientras tu app este en modo desarrollo, solo puedes enviar mensajes a
numeros de telefono que hayas agregado como **destinatarios de prueba** en la
seccion API Setup (cada uno debe confirmar uniendose desde su WhatsApp).
Asegurate de que el `phone` que registres para cada paciente en el panel
coincida (sin "+", solo digitos, ej. `5215512345678`).

### Plantillas (templates) para recordatorios

WhatsApp Cloud API **no permite enviar mensajes de texto libre** si han
pasado mas de 24 horas desde el ultimo mensaje del usuario. Como los
recordatorios son enviados *por el sistema* (no como respuesta a un
mensaje reciente), Meta exige usar **plantillas previamente aprobadas**.

- Mientras `WHATSAPP_USE_TEMPLATES=false` (valor por defecto): los
  recordatorios se envian como texto libre. Esto solo funciona si el
  paciente le escribio al bot en las ultimas 24 horas (util para pruebas).
- Para produccion, crea las siguientes plantillas en **Meta Business
  Manager > WhatsApp Manager > Message Templates**, en español, categoria
  *Utility*, y espera su aprobacion. Luego pon `WHATSAPP_USE_TEMPLATES=true`.

| Variable de entorno | Nombre sugerido | Texto sugerido |
| --- | --- | --- |
| `WHATSAPP_TEMPLATE_MEDICATION` | `recordatorio_medicacion` | `Hola {{1}}, es hora de tomar tu medicamento: {{2}}. Responde LISTO cuando lo hayas tomado.` |
| `WHATSAPP_TEMPLATE_BLOOD_PRESSURE` | `recordatorio_presion` | `Hola {{1}}, es hora de medir tu presion arterial. Responde con el formato SISTOLICA/DIASTOLICA, por ejemplo 120/80.` |
| `WHATSAPP_TEMPLATE_GLUCOSE` | `recordatorio_glucosa` | `Hola {{1}}, es hora de medir tu nivel de glucosa. Responde solo con el valor en mg/dL, por ejemplo 110.` |
| `WHATSAPP_TEMPLATE_APPOINTMENT` | `recordatorio_cita` | `Hola {{1}}, recuerda que tienes una cita medica el {{2}} a las {{3}} en {{4}}.` |

Los nombres deben coincidir exactamente con los configurados en `.env`.

## 4. Ejecutar el proyecto

Modo desarrollo (recarga automatica):

```bash
npm run dev
```

Modo produccion:

```bash
npm run build
npm start
```

El panel web queda disponible en `http://localhost:3000` (inicia sesion con
el usuario administrador creado por el seed).

## 5. Como funciona el bot para el paciente

Cuando un paciente escribe al numero de WhatsApp del bot:

- **MENU / AYUDA / HOLA** → muestra el menu principal.
- **PRESION** (o `1`) → el bot pide la lectura en formato `120/80` y la
  guarda. Si esta fuera de rango, responde con una alerta y consejo.
- **GLUCOSA** (o `2`) → el bot pide el valor en mg/dL y lo guarda.
- **CITAS** (o `3`) → muestra la proxima cita medica programada.
- **HISTORIAL** (o `4`) → muestra las ultimas mediciones registradas.
- **LISTO / HECHO** → confirmacion de que tomo su medicamento.

Cuando el bot envia un recordatorio de **presion arterial** o **glucosa**, deja
al paciente "listo" para que su siguiente mensaje se interprete
automaticamente como esa medicion (sin necesidad de escribir el comando).

## 6. Recordatorios y alertas

- El **scheduler** (`src/scheduler/index.ts`) revisa cada minuto los
  `ReminderSchedule` activos y envia el mensaje correspondiente segun
  `time` (formato `HH:mm`) y `daysOfWeek` (1=lunes ... 7=domingo).
- Las **citas medicas** con `reminderSent = false` y programadas dentro de
  las siguientes 24 horas reciben un recordatorio automatico una sola vez.
- Los **umbrales de alerta** se configuran en `.env`:

  | Variable | Por defecto | Significado |
  | --- | --- | --- |
  | `BP_SYSTOLIC_HIGH` | 140 | Presion sistolica considerada alta |
  | `BP_DIASTOLIC_HIGH` | 90 | Presion diastolica considerada alta |
  | `BP_SYSTOLIC_LOW` | 90 | Presion sistolica considerada baja |
  | `BP_DIASTOLIC_LOW` | 60 | Presion diastolica considerada baja |
  | `GLUCOSE_HIGH` | 180 | Glucosa (mg/dL) considerada alta |
  | `GLUCOSE_LOW` | 70 | Glucosa (mg/dL) considerada baja |

  Ajusta estos valores segun el criterio del personal medico del proyecto.
  Las mediciones fuera de rango se marcan como alerta y aparecen en la
  seccion **Alertas** del panel.

## 7. Panel web

- **Panel** (`/`): resumen de pacientes activos, recordatorios activos,
  alertas de los ultimos 7 dias, proximas citas y ultimas alertas.
- **Pacientes** (`/patients`): alta, edicion, baja de pacientes; desde la
  ficha de cada paciente se administran sus medicamentos, recordatorios,
  citas, y se consulta su historial de mediciones y conversacion con el bot.
- **Alertas** (`/alerts`): listado de todas las mediciones fuera de rango.

## Notas y limitaciones conocidas

- La sesion del panel usa el almacenamiento en memoria por defecto de
  `express-session`; para produccion conviene usar un store persistente
  (ej. `connect-pg-simple` si usas PostgreSQL).
- El campo `phone` debe capturarse en formato internacional sin "+" (el
  mismo formato que usa WhatsApp Cloud API), por ejemplo `5215512345678`.
- Los rangos de alerta son generales; ajustalos con apoyo de personal medico
  antes de usarse en un entorno real.
