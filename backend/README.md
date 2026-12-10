# Proyecto Final Backend

Backend REST API con **Node.js**, **Express**, **MySQL** y **Sequelize ORM**.

> **Regla estricta de acceso a datos:** En este código **no se permite SQL puro (raw SQL)**; toda interacción con la base de datos se realiza exclusivamente mediante el **ORM (Sequelize)**. La base de datos se administra directamente en **MySQL Workbench**.

## Requisitos
- Node.js ≥ 18
- MySQL ≥ 8 (administrado en **MySQL Workbench**)

## Setup inicial

```bash
# 1. Clonar e instalar dependencias
npm install

# 2. Copiar y configurar variables de entorno
cp .env.example .env
# Edita .env con tus credenciales de MySQL

# 3. Crear el esquema de la base de datos en MySQL Workbench (ej. proyecto_final)

# 4. Ejecutar migraciones con Sequelize ORM
npx sequelize-cli db:migrate

# 5. (Opcional) Ejecutar seeders
npx sequelize-cli db:seed:all
```

## Scripts disponibles

| Script | Comando | Descripción |
|--------|---------|-------------|
| `start` | `node app.js` | Producción |
| `dev` | `nodemon app.js` | Desarrollo con hot-reload |
| `migrate` | `npx sequelize-cli db:migrate` | Ejecutar migraciones |
| `migrate:undo` | `npx sequelize-cli db:migrate:undo` | Revertir última migración |
| `seed` | `npx sequelize-cli db:seed:all` | Ejecutar seeders |

## Endpoints disponibles

### Usuarios

| Método | Ruta | Descripción |
|--------|------|-------------|
| `GET` | `/api/usuarios` | Listar todos los usuarios |
| `GET` | `/api/usuarios/:id` | Obtener un usuario por ID |
| `POST` | `/api/usuarios` | Crear nuevo usuario |
| `PUT` | `/api/usuarios/:id` | Actualizar usuario |
| `DELETE` | `/api/usuarios/:id` | Eliminar usuario |

### Autenticación y recuperación de contraseña

| Método | Ruta | Descripción |
|--------|------|-------------|
| `POST` | `/api/auth/login` | Inicio de sesión (cookie HttpOnly + JWT) |
| `POST` | `/api/auth/register` | Registro interno con código de invitación y consentimiento Ley N.º 8968 |
| `POST` | `/api/auth/recuperar-password` | Solicita enlace de recuperación (respuesta genérica) |
| `POST` | `/api/auth/restablecer-password` | Consume el token de un solo uso y actualiza la contraseña |
| `GET` | `/api/auth/me` | Perfil del usuario autenticado |

Los tokens de recuperación se guardan **hasheados con SHA-256**, vencen a los 30 minutos por defecto y quedan
invalidados al usarse. En desarrollo, si `RESEND_API_KEY` está vacío, el enlace se imprime en la consola del
backend; nunca se devuelve en la respuesta HTTP.

### Administración, RBAC y gobernanza

Los roles canónicos son `Administrador`, `Colaborador`, `Auditor` y `Cliente`. Los alias antiguos `ADMIN`, `FINANZAS` y `AUDITOR` ya no se usan. El middleware `enforceTenantIsolation` bloquea cualquier `id_empresa` distinto a la empresa del usuario, salvo `Administrador`.

| Método | Ruta | Permisos |
|--------|------|----------|
| `GET` | `/api/usuarios` | Administrador, Auditor |
| `POST` | `/api/usuarios` | Administrador |
| `PUT` | `/api/usuarios/:id` | Administrador o propio usuario |
| `DELETE` | `/api/usuarios/:id` | Administrador (desactivación lógica) |
| `GET/POST/PUT/DELETE` | `/api/roles` | Administrador |
| `GET/POST/DELETE` | `/api/usuarios-roles` | Administrador |
| `GET` | `/api/empresas` | Administrador, Auditor |
| `POST/PUT/DELETE` | `/api/empresas` | Administrador |
| `GET` | `/api/consentimientos` | Administrador, Auditor |
| `POST` | `/api/consentimientos` | Usuario autenticado (propio consentimiento) |
| `PATCH` | `/api/consentimientos/:id/revocar` | Propietario, Auditor o Administrador |
| `GET` | `/api/solicitudes-eliminacion` | Administrador, Auditor |
| `POST` | `/api/solicitudes-eliminacion` | Usuario autenticado |
| `PATCH` | `/api/solicitudes-eliminacion/:id/resolver` | Administrador |
| `GET` | `/api/bitacora-accesos` | Administrador, Auditor |
| `GET` | `/api/indicadores-economicos` | Autenticados (empresa propia o globales) |
| `POST/PUT` | `/api/indicadores-economicos` | Administrador, Colaborador |
| `DELETE` | `/api/indicadores-economicos/:id` | Administrador |
| `GET` | `/api/politicas-margen` | Autenticados (empresa propia) |
| `POST/PUT` | `/api/politicas-margen` | Administrador, Colaborador |
| `DELETE` | `/api/politicas-margen/:id` | Administrador |

### Agentes IA y workflows n8n

| Método | Ruta | Permisos | Descripción |
|--------|------|----------|-------------|
| `GET` | `/api/agentes-ia` | Autenticados | Catálogo de los 8 agentes (`AG-01` a `AG-08`) |
| `POST` | `/api/agentes-ia/:numero/ejecutar` | Según agente | Ejecución genérica con `{ "contexto": {} }` |
| `POST` | `/api/agentes-ia/ag01/extraer` | Administrador, Colaborador | Extrae factura OCR/XML/PDF y registra la ejecución |
| `POST` | `/api/agentes-ia/ag07/diagnostico` | Administrador, Colaborador, Auditor | Diagnóstico ejecutivo de márgenes, ventas, CPP y alertas |
| `GET` | `/api/agentes-ia/bitacora` | Administrador, Auditor | Consulta ejecuciones en `logs_agentes_ia` |
| `POST` | `/api/webhooks/n8n/facturas` | Firma HMAC | Ingesta WF-01: extrae, crea borrador, registra y notifica |
| `POST` | `/api/webhooks/n8n/resumen-ejecutivo` | Firma HMAC | WF-02: BCCR + AG-07 + correo al Administrador |
| `POST` | `/api/webhooks/n8n/gobernanza/onboarding` | Firma HMAC | WF-03: registra consentimiento y envía constancia |
| `POST` | `/api/webhooks/n8n/gobernanza/baja` | Firma HMAC | WF-03: anonimización verificada y constancia |
| `GET` | `/api/ejecuciones-n8n/workflows` | Autenticados | Lista los workflows exportados en `n8n/workflows/` |
| `GET` | `/api/ejecuciones-n8n/workflows/:codigo` | Autenticados | Devuelve un workflow (`WF-01`, `WF-02`, `WF-03`) |

AG-01 vive en `services/agents/ag01FacturaService.js`; enmascara IBAN con `utils/piiSanitizer.js` antes de enviar
texto al modelo, soporta OCR y XML, y guarda el resultado en `borradores_factura` con estado `PENDIENTE` hasta que
un colaborador confirme la compra/gasto. AG-07 vive en `services/agents/ag07MargenesService.js` y agrega ventas del
mes, variación de CPP, ítems bajo margen, runway crítico y alertas abiertas. Toda ejecución queda en
`logs_agentes_ia` y `bitacora_auditoria` con tokens, estado y latencia; los workflows se registran en
`ejecuciones_n8n`.

Los agentes usan DeepSeek cuando `IA_PROVIDER=deepseek` (clave en `DEEPSEEK_API_KEY` o `OPENAI_API_KEY`,
modelo `deepseek-flash`, base `https://api.deepseek.com`) u OpenAI cuando `IA_PROVIDER=openai`. Sin clave,
ejecutan heurísticas locales deterministas (`heuristica-local`).

**WF-01 — Ingesta automática de facturas** (`n8n/workflows/WF-01-ingesta-facturas.json`):

- Disparador: correo IMAP o `POST /wf01-facturas`.
- Pasos: leer adjunto → extraer texto (PDF) o usar XML/texto plano → firmar el cuerpo con HMAC-SHA256 →
  `POST /api/webhooks/n8n/facturas` → AG-01 → borrador → notificación al colaborador → bitácoras.
- Problema: elimina la digitación manual de facturas recibidas por correo.
- Seguridad: cabecera `X-N8N-Signature` = HMAC-SHA256 de `X-Timestamp + "." + cuerpo` con `N8N_WEBHOOK_SECRET`;
  `X-Timestamp` (epoch en segundos) debe estar a no más de 5 minutos del servidor, si no la petición se rechaza.
  La ruta está exenta de CSRF solo porque exige esa firma. El secreto no se versiona.

**WF-02 — Resumen ejecutivo diario de márgenes** (`n8n/workflows/WF-02-resumen-ejecutivo.json`):

- Disparador: cron `30 7 * * *` en `America/Costa_Rica`.
- Pasos: firmar payload → `POST /api/webhooks/n8n/resumen-ejecutivo` → BCCR compra/venta → AG-07 → correo a `N8N_ADMIN_EMAIL` → bitácoras.
- Problema: entrega cada mañana un diagnóstico accionable de márgenes con el tipo de cambio oficial.

**WF-03 — Gobernanza de datos Ley N.º 8968** (`n8n/workflows/WF-03-gobernanza-datos.json`):

- Disparador: `POST /wf03-gobernanza` con `tipo_evento=ONBOARDING` o `BAJA`.
- Pasos: IF → firmar payload → `/api/webhooks/n8n/gobernanza/onboarding` o `/baja` → consentimiento hash SHA-256 o anonimización verificada → constancia al titular → bitácoras.
- Problema: evidencia el consentimiento y cumple el derecho de supresión con Retención legal contable de 5 años.
- La baja exige HMAC + correo del titular + `confirmacion=ANONIMIZAR`; nunca expone el correo en logs.

Los 3 workflows usan `X-N8N-Signature`; `BACKEND_BEARER_TOKEN` ya no es necesario.

## Inicio de sesión facial y datos biométricos (Ley N.º 8968)

`POST /api/auth/login-facial` exige **dos factores**: contraseña y rostro. El servidor verifica primero la
contraseña (bcrypt) y solo después compara el descriptor contra el perfil facial de **esa** cuenta. Un fallo de
cualquiera de los dos factores responde 401 y queda en la bitácora como `LOGIN_FACIAL_FALLIDO`.

Tratamiento de los datos biométricos:

- **Qué se almacena:** un descriptor numérico de 128 valores derivado del rostro, no la imagen. Se guarda en
  `perfiles_faciales.descriptor` cifrado en reposo (AES-256-GCM, `campoCifradoJson`), junto con el nombre cifrado,
  `consentimiento_biometrico` y `version_consentimiento`.
- **Finalidad:** verificar la identidad del titular como segundo factor al iniciar sesión. No se usa para
  perfilado ni se comparte con terceros.
- **Base de licitud:** consentimiento expreso del titular. Si `consentimiento_biometrico` es `false`, el perfil no
  se compara.
- **Prueba de vida:** el servidor valida que las métricas reportadas (parpadeo, movimiento de cabeza, varianza del
  descriptor, número de cuadros y duración) estén dentro de rangos plausibles (`utils/liveness.js`).
  **Limitación:** esas métricas se calculan en el navegador. El servidor no recibe los cuadros de video, así que
  esta validación no sustituye una prueba de vida con desafío del lado del servidor ni protege frente a un
  atacante que falsifique el cliente.
- **Conservación y supresión:** la baja con anonimización (`services/gobernanzaService.js`) elimina los perfiles
  faciales de la cuenta.
- **Pendiente:** esta sección es documentación técnica. La revisión jurídica del tratamiento de datos biométricos
  y del aviso de privacidad debe hacerla la persona responsable antes de producción.

## Variables de entorno (.env)

```env
DB_HOST=localhost
DB_PORT=3306
DB_USER=root
DB_PASSWORD=tu_password
DB_NAME=proyecto_final
DB_DIALECT=mysql

# Solo seeders (mínimo 12 caracteres)
SEED_PASSWORD_PLANO=
PORT=3000
NODE_ENV=development

# Recuperación de contraseña
FRONTEND_URL=http://localhost:5173
PASSWORD_RESET_EXPIRES_MIN=30
RESEND_API_KEY=
MAIL_FROM=no-reply@example.com

# Agentes IA (opcional)
IA_PROVIDER=deepseek
DEEPSEEK_API_KEY=
DEEPSEEK_BASE_URL=https://api.deepseek.com
DEEPSEEK_MODEL=deepseek-flash
OPENAI_API_KEY=
OPENAI_MODEL=gpt-4o-mini
OPENAI_BASE_URL=https://api.openai.com/v1
IA_MAX_TOKENS=600
IA_TIMEOUT_MS=8000

# n8n (firma HMAC de webhooks)
API_BASE_URL=http://localhost:3000
N8N_WEBHOOK_SECRET=REEMPLAZAR_CON_SECRETO_ALEATORIO_COMPARTIDO_N8N
N8N_ID_EMPRESA=1
N8N_COLABORADOR_EMAIL=colaborador@ejemplo.cr
N8N_ADMIN_EMAIL=administrador@ejemplo.cr
```
