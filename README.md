# MargenVivo CR

Plataforma web multiempresa para la gestión financiera y operativa de PyMEs costarricenses. Centraliza inventario por costo promedio ponderado (CPP), compras, ventas, gastos, márgenes por CABYS, tipo de cambio del BCCR, alertas de anomalías, gobierno de datos y agentes de inteligencia artificial.

> Proyecto Final — Desarrollo Full Stack (FWD Costa Rica).

## Tabla de contenido

- [Descripción](#descripción)
- [Funcionalidades](#funcionalidades)
- [Stack tecnológico](#stack-tecnológico)
- [Arquitectura](#arquitectura)
- [Estructura del repositorio](#estructura-del-repositorio)
- [Requisitos](#requisitos)
- [Puesta en marcha](#puesta-en-marcha)
- [Variables de entorno](#variables-de-entorno)
- [Scripts](#scripts)
- [Pruebas y calidad](#pruebas-y-calidad)
- [Roles y permisos](#roles-y-permisos)
- [API](#api)
- [Agentes IA y n8n](#agentes-ia-y-n8n)
- [Seguridad y privacidad](#seguridad-y-privacidad)
- [Despliegue](#despliegue)
- [Documentación](#documentación)
- [Demo](#demo)
- [Estado del proyecto](#estado-del-proyecto)

## Descripción

MargenVivo CR está diseñado para que una PyME pueda responder preguntas como:

- ¿Cuál es el margen real de cada producto después de costos, gastos y tipo de cambio?
- ¿Qué artículos están por debajo del margen mínimo definido por la empresa?
- ¿Qué inventario tiene cobertura crítica y debe reponerse?
- ¿Qué categorías de gasto se están saliendo del presupuesto?
- ¿Qué movimientos o patrones requieren revisión?

El sistema es multiempresa: cada usuario pertenece a una empresa y el backend aplica aislamiento de datos por tenant, salvo permisos explícitos de administración.

## Funcionalidades

### Operación y finanzas

- Inventario por costo promedio ponderado (CPP).
- Registro de compras, ventas y gastos operativos.
- Catálogo de ítems y composición de productos.
- Gestión de terceros, sucursales y turnos de caja.
- Políticas de margen mínimo por código CABYS.
- Indicadores económicos y tipo de cambio del BCCR.
- Alertas de anomalías y desviaciones.
- Dashboard con indicadores del negocio.

### Seguridad y gobierno de datos

- Autenticación con JWT en cookie `HttpOnly`.
- Protección CSRF con token por sesión.
- Roles y permisos: `Administrador`, `Colaborador`, `Auditor` y `Cliente`.
- Aislamiento multiempresa por `id_empresa`.
- Validación y sanitización de entradas.
- Rate limiting, Helmet, HPP y CORS restringido.
- Bitácora de auditoría de accesos y acciones críticas.
- Consentimientos informados y flujo de baja con anonimización.
- Retención legal de registros contables/fiscales según normativa costarricense.

### Integraciones e inteligencia artificial

- Consulta del tipo de cambio del BCCR.
- Consulta de información tributaria de Hacienda.
- Envío de correos transaccionales con Resend (con fallback en desarrollo).
- Agentes IA con proveedor compatible con OpenAI y modo heurístico local.
- Registro de ejecuciones de agentes en bitácora.
- Workflows de n8n exportados para automatización.

## Stack tecnológico

| Capa | Tecnologías |
|------|-------------|
| Frontend | React 19, Vite 8, React Router 7, Tailwind CSS 4, Axios, Lucide React, React Hot Toast |
| Backend | Node.js, Express 5, Sequelize 6, express-validator, Helmet, JWT, bcrypt |
| Base de datos | MySQL 8 |
| Automatización | n8n |
| Integraciones | BCCR, Hacienda, Resend, OpenAI-compatible API |
| Calidad | Jest, ESLint, GitHub Actions |

## Arquitectura

```text
┌─────────────────────┐        HTTPS / JSON        ┌──────────────────────┐
│  Frontend React 19  │ ─────────────────────────> │  API REST Express 5  │
│  Vite + Tailwind 4  │ <───────────────────────── │  JWT + CSRF + RBAC   │
└─────────────────────┘                            └──────────┬───────────┘
                                                              │ Sequelize
                                                              ▼
                                                   ┌──────────────────────┐
                                                   │      MySQL 8         │
                                                   │  Datos multiempresa  │
                                                   └──────────────────────┘

Integraciones de la API: BCCR · Hacienda · Resend · OpenAI (opcional) · n8n
```

- El frontend consume la API REST en `/api`.
- En desarrollo, Vite redirige `/api` hacia `http://localhost:3000`.
- La autenticación usa cookie `HttpOnly`; las peticiones mutantes requieren el encabezado `X-CSRF-Token`.
- Toda la persistencia se realiza mediante Sequelize ORM.

## Estructura del repositorio

```text
.
├── backend/
│   ├── app.js                 # Punto de entrada y montaje de rutas
│   ├── config/                # Configuración de base de datos
│   ├── controllers/           # Lógica de los endpoints
│   ├── middlewares/           # Auth, RBAC, CSRF, validación y seguridad
│   ├── migrations/            # Esquema versionado con Sequelize
│   ├── models/                # Modelos y asociaciones
│   ├── n8n/workflows/         # Workflows exportados (WF-01, WF-02, WF-03)
│   ├── routes/                # Definición de rutas REST
│   ├── seeders/               # Datos de prueba
│   ├── services/              # BCCR, Hacienda, correo, finanzas y agentes IA
│   ├── tests/                 # Pruebas unitarias con Jest
│   └── README.md              # Documentación detallada del backend
├── Frontend/
│   ├── src/
│   │   ├── api/               # Cliente Axios y servicios HTTP
│   │   ├── components/        # Layout, auth y componentes compartidos
│   │   ├── context/           # Autenticación y tema
│   │   ├── pages/             # Vistas de la aplicación
│   │   ├── styles/            # Tema visual
│   │   └── utils/             # Formateadores y sanitización
│   └── README.md              # Documentación detallada del frontend
└── .github/workflows/ci.yml   # Integración continua
```

## Requisitos

- Node.js 20 o superior (CI usa Node 20; se recomienda una versión LTS reciente).
- npm 10 o superior.
- MySQL 8 o superior.
- Git.
- Opcional: n8n, cuenta BCCR, API key de Resend y API key de OpenAI-compatible.

## Puesta en marcha

### 1. Clonar el repositorio

```bash
git clone https://github.com/riveraperezaaroncaleb-hub/MargenVivoCr.git
cd MargenVivoCr
```

### 2. Configurar y ejecutar el backend

```bash
cd backend
npm install
```

Copia el archivo de variables de entorno:

```powershell
# Windows PowerShell
Copy-Item .env.example .env
```

```bash
# Linux / macOS
cp .env.example .env
```

Edita `backend/.env` con:

- Credenciales de MySQL.
- Un `JWT_SECRET` aleatorio de al menos 32 caracteres.
- `SEED_PASSWORD_PLANO` si vas a ejecutar los seeders (mínimo 12 caracteres).
- Credenciales de integraciones solo si las vas a probar.

Crea la base de datos en MySQL Workbench con el nombre configurado en `DB_NAME` (por ejemplo, `margenvivo_db`).

Ejecuta migraciones y datos de prueba:

```bash
npm run migrate
npm run seed
```

Inicia el servidor:

```bash
npm run dev
```

Verifica que responde:

```text
GET http://localhost:3000/
```

### 3. Configurar y ejecutar el frontend

En otra terminal:

```bash
cd Frontend
npm install
npm run dev
```

Abre `http://localhost:5173`.

En desarrollo no necesitas definir `VITE_API_URL`: Axios usa `/api` y Vite lo redirige a `http://localhost:3000`.

Si necesitas apuntar a otra API, crea `Frontend/.env.local`:

```env
VITE_API_URL=http://localhost:3000/api
```

## Variables de entorno

### Backend

El archivo de referencia es [`backend/.env.example`](backend/.env.example). Las variables principales son:

| Variable | Obligatoria | Descripción |
|----------|-------------|-------------|
| `NODE_ENV` | No | `development`, `test` o `production`. |
| `PORT` | No | Puerto de la API. Por defecto `3000`. |
| `DB_HOST`, `DB_PORT`, `DB_NAME`, `DB_USER`, `DB_PASSWORD`, `DB_DIALECT` | Sí | Conexión a MySQL. |
| `JWT_SECRET` | Sí | Secreto para firmar tokens. Mínimo 32 caracteres. |
| `JWT_EXPIRES_IN` | No | Vigencia del token. Por defecto `8h`. |
| `SEED_PASSWORD_PLANO` | Solo seeders | Contraseña temporal de usuarios demo. Mínimo 12 caracteres. |
| `REGISTRO_CODIGO`, `REGISTRO_ID_EMPRESA` | No | Habilitan registro público con código de invitación. |
| `CORS_ORIGINS` | Sí en producción | Orígenes permitidos, separados por coma. |
| `COOKIE_SECURE` | Producción | Debe ser `true` con HTTPS. |
| `TRUST_PROXY` | Según hosting | Configuración de proxy inverso. |
| `FRONTEND_URL` | Sí | URL usada en enlaces de recuperación de contraseña. |
| `PASSWORD_RESET_EXPIRES_MIN` | No | Vigencia del enlace de recuperación. Por defecto `30`. |
| `RESEND_API_KEY`, `MAIL_FROM` | No | Envío de correos. Sin clave, el enlace se imprime en consola en desarrollo. |
| `BCCR_EMAIL`, `BCCR_TOKEN`, `BCCR_URL` | Para BCCR | Credenciales y endpoint del servicio del BCCR. |
| `IA_PROVIDER` | No | `deepseek` u `openai`. Sin clave se usa modo heurístico local. |
| `DEEPSEEK_API_KEY`, `DEEPSEEK_BASE_URL`, `DEEPSEEK_MODEL` | Para DeepSeek | Clave y modelo (`deepseek-flash`); la clave también puede ir en `OPENAI_API_KEY`. |
| `OPENAI_API_KEY`, `OPENAI_MODEL`, `OPENAI_BASE_URL` | Para OpenAI | Configuración alternativa del proveedor compatible. |
| `IA_MAX_TOKENS`, `IA_TIMEOUT_MS` | No | Límites de ejecución de los agentes. |
| `API_BASE_URL` | Para n8n | URL base de la API usada por los workflows. |
| `N8N_WEBHOOK_SECRET` | Para los 3 workflows | Secreto compartido para verificar `X-N8N-Signature` (HMAC-SHA256). |
| `N8N_ID_EMPRESA` | Para los 3 workflows | Empresa destino de los webhooks firmados. |
| `N8N_COLABORADOR_EMAIL`, `N8N_ADMIN_EMAIL` | Para WF-01/WF-02 | Correo del colaborador notificado y del administrador que recibe el resumen ejecutivo. |

Nunca se deben versionar archivos `.env` reales ni secretos.

### Frontend

| Variable | Obligatoria | Descripción |
|----------|-------------|-------------|
| `VITE_API_URL` | No | URL base de la API. Por defecto `/api`. En producción puede ser la URL pública de la API. |

## Scripts

### Backend

Ejecutar desde `backend/`:

| Script | Comando | Descripción |
|--------|---------|-------------|
| `start` | `npm start` | Inicia la API sin hot-reload. |
| `dev` | `npm run dev` | Inicia con Nodemon. |
| `migrate` | `npm run migrate` | Aplica migraciones pendientes. |
| `migrate:undo` | `npm run migrate:undo` | Revierte la última migración. |
| `seed` | `npm run seed` | Ejecuta los seeders. |
| `test` | `npm test` | Ejecuta pruebas con Jest (`npm run test:coverage` para cobertura). |

### Frontend

Ejecutar desde `Frontend/`:

| Script | Comando | Descripción |
|--------|---------|-------------|
| `dev` | `npm run dev` | Servidor de desarrollo con HMR. |
| `build` | `npm run build` | Genera la versión de producción en `dist/`. |
| `preview` | `npm run preview` | Sirve localmente la build de producción. |
| `lint` | `npm run lint` | Ejecuta ESLint. |

## Pruebas y calidad

Medición verificada el **2026-12-07** sobre la rama `feature/cobertura`:

| Proyecto | Runner | Suites / Archivos | Pasadas | Fallidas | Omitidas | Líneas | Ramas | Funciones | Sentencias |
|----------|--------|-------------------|---------|----------|----------|--------|-------|-----------|------------|
| `backend/` | Jest (`npm run test:coverage`) | 33 suites | 246 | 0 | 0 | 53.66% | 38.55% | 57.5% | 52.71% |
| `Frontend/` | Vitest + v8 (`npm run test:coverage`) | 4 archivos | 12 | 0 | 0 | 10.33% | 50.9% | 39.04% | 10.33% |

### Comandos

Backend (`cd backend`):
```bash
npm test
npm run test:coverage
```

Frontend (`cd Frontend`):
```bash
npm test
npm run test:coverage
npm run lint
npm run build
```

La integración continua está definida en [`.github/workflows/ci.yml`](.github/workflows/ci.yml) y ejecuta lint, build y pruebas en Node 20.

## Roles y permisos

| Rol | Alcance general |
|-----|-----------------|
| `Administrador` | Administración de usuarios, roles, empresas y configuración. Acceso completo a su empresa. |
| `Colaborador` | Operación diaria: inventario, compras, ventas, gastos e indicadores. |
| `Auditor` | Consulta de información, bitácoras y solicitudes de gobernanza. |
| `Cliente` | Acceso limitado a su propia información. |

El control fino se aplica en el backend con `requireRoles` y `enforceTenantIsolation`. La autenticación del frontend no sustituye la autorización del servidor.

## API

Base URL: `/api`.

| Grupo | Prefijo | Ejemplos |
|-------|---------|----------|
| Autenticación | `/api/auth` | `login`, `logout`, `register`, `me`, recuperación de contraseña, CSRF |
| Gobernanza | `/api/gobernanza` | Solicitud de baja y anonimización |
| Catálogo | `/api/catalogo` | Ítems y composición |
| Terceros | `/api/terceros` | Clientes y proveedores |
| Compras | `/api/compras` | Registro y consulta de compras |
| Ventas | `/api/ventas` | Registro y consulta de ventas |
| Gastos y alertas | `/api/gastos`, `/api/alertas` | Gastos operativos y anomalías |
| Inventario | `/api/catalogo`, `/api/composicion-items` | CPP y existencias |
| Administración | `/api/usuarios`, `/api/roles`, `/api/empresas` | RBAC y multiempresa |
| Gobernanza legal | `/api/consentimientos`, `/api/solicitudes-eliminacion`, `/api/bitacora-accesos` | Ley N.º 8968 y auditoría |
| Indicadores | `/api/indicadores-economicos`, `/api/politicas-margen` | BCCR (histórico) y márgenes CABYS |
| Agentes IA | `/api/agentes-ia` | Catálogo, ejecución, AG-01 y bitácora |
| n8n | `/api/ejecuciones-n8n` | Workflows exportados |
| Webhooks n8n | `/api/webhooks/n8n` | Ingesta de facturas firmada con HMAC |

El detalle de rutas, permisos y cuerpos de solicitud está en [`backend/README.md`](backend/README.md).

Las peticiones autenticadas usan la cookie `access_token`. Las peticiones `POST`, `PUT`, `PATCH` y `DELETE` requieren el encabezado `X-CSRF-Token`, obtenido desde `/api/auth/csrf-token`.

## Agentes IA y n8n

El catálogo incluye los 8 agentes del anteproyecto: AG-01 extractor de facturas, AG-02 RAG conversacional,
AG-03 campañas, AG-04 analista contable, AG-05 talento, AG-06 triaje de soporte, AG-07 márgenes y AG-08
gobernanza. AG-01 ya reside en `backend/services/agents/ag01FacturaService.js` y AG-07 en
`backend/services/agents/ag07MargenesService.js`, ambos con controlador, ruta y RBAC propios; los demás
agentes siguen en `backend/services/agenteIaService.js` y serán migrados al mismo patrón.

Los agentes usan un proveedor compatible con OpenAI si `OPENAI_API_KEY` está configurado. Si no, ejecutan heurísticas locales deterministas y registran `proveedor_modelo=heuristica-local`. Todas las ejecuciones quedan en `logs_agentes_ia` y `bitacora_auditoria`.

Workflows exportados en `backend/n8n/workflows/`:

- `WF-01-ingesta-facturas.json`: IMAP/webhook → AG-01 → borrador de compra/gasto → notificación al colaborador.
- `WF-02-resumen-ejecutivo.json`: cron 07:30 → BCCR compra/venta + AG-07 → correo ejecutivo al Administrador.
- `WF-03-gobernanza-datos.json`: webhook de registro/baja → consentimiento hash SHA-256 o anonimización verificada → constancia.

Los 3 workflows usan `$env.API_BASE_URL` y `$env.N8N_WEBHOOK_SECRET` con la cabecera `X-N8N-Signature`;
el secreto no se versiona y `BACKEND_BEARER_TOKEN` ya no es necesario.

## Seguridad y privacidad

- Contraseñas hasheadas con bcrypt.
- JWT almacenado en cookie `HttpOnly`.
- Protección CSRF en operaciones mutantes.
- Aislamiento de datos por empresa.
- Validación de entradas con `express-validator`.
- Rate limiting y cabeceras de seguridad.
- Auditoría de accesos y eventos críticos.
- Consentimiento informado y baja con anonimización conforme a la Ley N.º 8968.
- Retención de información contable/fiscal según normativa de la DGT.
- Secretos gestionados por variables de entorno.

## Despliegue

URL pública: <pendiente>

El repositorio incluye el Blueprint [`render.yaml`](render.yaml) listo para desplegar en **Render** con HTTPS automático:

### 1. Base de datos MySQL 8 administrada (Railway o proveedor externo)
- En **Railway**: agrega el servicio **Database → MySQL** dentro del mismo proyecto. En el servicio backend referencia sus variables como `DB_HOST=${{MySQL.MYSQLHOST}}`, `DB_PORT=${{MySQL.MYSQLPORT}}`, `DB_NAME=${{MySQL.MYSQLDATABASE}}`, `DB_USER=${{MySQL.MYSQLUSER}}` y `DB_PASSWORD=${{MySQL.MYSQLPASSWORD}}`.
- En **Render**: Render no ofrece MySQL administrado de forma nativa en Blueprints (solo PostgreSQL); usa una instancia MySQL 8 externa (ej. Railway MySQL, Aiven o AWS RDS).

### 2. Backend (`margenvivo-api` — Railway / Render)
- **Root Directory:** `backend` (`backend/railway.json` o `render.yaml`)
- **Build Command:** `npm install`
- **Start Command:** `npm start`
- **Health Check Path:** `/api/health`
- **Variables requeridas:** `NODE_ENV=production`, `TRUST_PROXY=1`, `COOKIE_SECURE=true`, `DB_HOST`, `DB_PORT`, `DB_NAME`, `DB_USER`, `DB_PASSWORD`, `DB_DIALECT=mysql`, `JWT_SECRET`, `JWT_EXPIRES_IN`, `DATA_ENCRYPTION_KEY`, `DATA_HASH_KEY`, `CORS_ORIGINS` / `CORS_ORIGIN` (con el dominio HTTPS del Frontend), `FRONTEND_URL`, `N8N_WEBHOOK_SECRET`, `IA_PROVIDER`, `IA_TIMEOUT_MS` y las claves opcionales de IA/correo.
- **Migraciones (sin cambiar esquema manualmente):** una vez creada la base y cargadas las variables, ejecuta en la shell/CLI del servicio backend:
  ```bash
  npm run migrate
  ```

### 3. Frontend (`margenvivo-web` — Railway / Render)
- **Root Directory:** `Frontend` (`Frontend/railway.json` o `render.yaml`)
- **Build Command:** `npm install && npm run build`
- **Start Command (Railway):** `npx vite preview --host 0.0.0.0 --port ${PORT:-4173}` (en Render Static Site: Publish Directory `dist` + rewrite SPA `/*` → `/index.html`)
- **Variable requerida antes del build:** `VITE_API_URL=https://<tu-backend>.up.railway.app/api` (o `.onrender.com/api`)

La política CSP de `Frontend/index.html` y `CORS_ORIGINS`/`CORS_ORIGIN` del backend deben incluir los dominios reales en HTTPS cuando Frontend y API vivan en subdominios distintos.

## Documentación

La documentación académica del proyecto —anteproyecto, requerimientos funcionales y no funcionales, historias de usuario, mockups, cronograma y libro de marca— se entrega junto con el proyecto.

Documentación técnica incluida en el repositorio:

- [`backend/README.md`](backend/README.md): API, modelos, permisos, agentes IA, n8n y variables.
- [`Frontend/README.md`](Frontend/README.md): arquitectura del cliente, rutas, autenticación y despliegue.

## Demo

- Frontend: pendiente de despliegue público.
- API: pendiente de despliegue público.

Las credenciales de prueba se entregan únicamente al profesor del curso; no se incluyen en el repositorio.

## Estado del proyecto

Implementado:

- API REST con autenticación, RBAC y aislamiento multiempresa.
- Módulos operativos y financieros.
- Gobernanza de datos y auditoría.
- Integraciones BCCR, Hacienda, correo y agentes IA.
- Workflows n8n exportados.
- Pruebas unitarias e integración continua.

Próximos pasos:

- Despliegue público con HTTPS.
- Importación y validación de los workflows en una instancia n8n real.
- Ampliación del catálogo de agentes IA.
- Mayor cobertura de pruebas de controladores, servicios e integraciones.
