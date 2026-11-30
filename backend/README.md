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

| Método | Ruta | Descripción |
|--------|------|-------------|
| `GET` | `/api/agentes-ia` | Catálogo de los 4 agentes disponibles |
| `POST` | `/api/agentes-ia/:numero/ejecutar` | Ejecuta un agente con `{ "contexto": {} }` y registra bitácora |
| `GET` | `/api/agentes-ia/bitacora` | Consulta ejecuciones (Administrador o Auditor) |
| `GET` | `/api/ejecuciones-n8n/workflows` | Lista los 3 workflows exportados en `n8n/workflows/` |
| `GET` | `/api/ejecuciones-n8n/workflows/:codigo` | Devuelve un workflow (`WF-01`, `WF-02`, `WF-03`) |

Los agentes usan un proveedor LLM compatible con OpenAI si `OPENAI_API_KEY` está configurado; si no, ejecutan
heurísticas locales deterministas y registran `proveedor_modelo=heuristica-local`. Toda ejecución queda en
`bitacora_agentes_ia` con tokens, estado y latencia. Los workflows n8n usan `$env.API_BASE_URL` y
`$env.BACKEND_BEARER_TOKEN` como variables de entorno; el token nunca se guarda en el repositorio.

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
IA_PROVIDER=openai
OPENAI_API_KEY=
OPENAI_MODEL=gpt-4o-mini
OPENAI_BASE_URL=https://api.openai.com/v1
IA_MAX_TOKENS=600
IA_TIMEOUT_MS=15000
```
