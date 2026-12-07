# Plan de Producción — MargenVivo CR

> **Estado:** borrador técnico para revisión. Los valores marcados como `[CONFIRMAR]` dependen de decisiones del equipo (dominio, cuentas, región y presupuesto). Los precios son estimaciones de referencia y deben verificarse con cada proveedor antes de contratar.

---

## 1. Portada e índice

| Campo | Valor |
|---|---|
| Proyecto | MargenVivo CR — gestión financiera y operativa para PyMEs |
| Curso | Proyecto Final — Desarrollo Full Stack, FWD Costa Rica |
| Autor(es) | `[CONFIRMAR]` |
| Fecha | `[CONFIRMAR]` |
| Versión del documento | 1.0 (borrador) |
| Repositorio | `https://github.com/riveraperezaaroncaleb-hub/MargenVivoCr` `[CONFIRMAR]` |
| URL frontend producción | `[CONFIRMAR]` |
| URL API producción | `[CONFIRMAR]` |

**Índice**

1. Portada e índice
2. Introducción
3. Objetivos
4. Arquitectura con diagrama
5. Selección de proveedores
6. Tabla comparativa
7. Estimación de costos
8. Variables de entorno (solo nombres)
9. Base de datos en producción
10. Despliegue desde GitHub (`main`)
11. Dominio y HTTPS
12. Seguridad
13. Respaldos
14. Monitoreo y registros
15. Plan de reversión
16. Pruebas posteriores con capturas
17. Limitaciones y riesgos
18. Conclusiones

---

## 2. Introducción

MargenVivo CR es una aplicación web multiempresa que centraliza inventario por costo promedio ponderado (CPP), compras, ventas, gastos, márgenes por CABYS, tipo de cambio del BCCR, alertas, gobierno de datos (Ley N.º 8968) y ocho agentes de IA. Este plan describe cómo llevar el sistema desde el repositorio hasta un entorno público con HTTPS, con foco en seguridad, trazabilidad, respaldos y operación.

El sistema se compone de tres piezas desplegables: frontend estático (React + Vite), API REST (Node.js + Express + Sequelize) y base de datos MySQL. n8n y los proveedores externos (BCCR, Hacienda, Resend, IA) son integraciones opcionales que se configuran por variables de entorno y nunca exponen claves al navegador.

---

## 3. Objetivos

**Objetivo general:** publicar una versión estable, segura y verificable de MargenVivo CR con URLs HTTPS, base de datos administrada, respaldos y monitoreo.

**Objetivos específicos:**

1. Desplegar frontend y API con HTTPS y dominio propio.
2. Provisionar MySQL administrado con migraciones versionadas y sin datos demo.
3. Gestionar secretos exclusivamente en variables de entorno del proveedor.
4. Verificar autenticación, roles, agentes, APIs externas, workflows n8n y gobernanza en producción.
5. Definir respaldos, monitoreo, alertas y plan de reversión.
6. Documentar evidencias (capturas) de las pruebas posteriores al despliegue.

---

## 4. Arquitectura con diagrama

```text
                    HTTPS                         HTTPS
  ┌──────────────┐  ───────►  ┌──────────────┐  ───────►  ┌──────────────────┐
  │ Navegador    │            │ Frontend     │            │ API REST         │
  │ (desktop/móvil)           │ React + Vite │            │ Express 5        │
  └──────────────┘            │ CDN/Vercel   │            │ Render/Railway   │
                              └──────────────┘            └────────┬─────────┘
                                                                   │ Sequelize
                                                                   ▼
                                                          ┌──────────────────┐
                                                          │ MySQL 8          │
                                                          │ Aiven/Railway    │
                                                          └──────────────────┘

  API ──► BCCR (tipo de cambio/TBP)      API ──► Hacienda CR
  API ──► Yahoo Finance (mercado)        API ──► Resend (correo)
  API ──► DeepSeek/OpenAI (agentes)      API ◄──► n8n (webhooks HMAC)
```

**Flujo de una petición autenticada:** navegador → frontend → `API_BASE_URL/api` → CORS/Helmet/rate limit → CSRF → JWT en cookie `HttpOnly` → RBAC → controlador → servicio → Sequelize → MySQL.

**Decisiones clave:**

- Frontend y API en dominios distintos (`app.` y `api.`), comunicados solo por HTTPS.
- Cookie `HttpOnly`, `Secure`, `SameSite`; CSRF double-submit en mutaciones.
- Aislamiento multiempresa por `id_empresa` en cada consulta.
- Sin secretos en el bundle: solo `VITE_API_URL` es pública.

---

## 5. Selección de proveedores

Propuesta recomendada (a confirmar según cuentas y región):

| Componente | Proveedor recomendado | Alternativas | Justificación |
|---|---|---|---|
| Frontend | **Vercel** (Hobby/Pro) | Netlify, Cloudflare Pages | Deploy automático desde GitHub, CDN global, HTTPS y SPA fallback |
| API | **Render** (Web Service) | Railway, Fly.io, VPS | HTTPS, variables secretas, despliegue desde `main`, logs |
| MySQL | **Aiven for MySQL** | Railway MySQL, Clever Cloud, RDS | MySQL 8 administrado, respaldos y TLS |
| n8n | **n8n Cloud** o self-hosted en Render | Railway | Importación de workflows y ejecución programada |
| Correo | **Resend** | SendGrid, Mailgun | API simple, plantillas y dominio verificado |
| IA | **DeepSeek** (compatible OpenAI) | OpenAI | Costo bajo; fallback heurístico local si no hay clave |
| Dominio | **Cloudflare Registrar / Namecheap** | GoDaddy | DNS administrado y HTTPS |
| Monitoreo | **UptimeRobot + Sentry** | Better Stack | Disponibilidad, errores y alertas |
| Respaldos externos | **Cloudflare R2 / Backblaze B2** | S3 | Copias cifradas fuera del proveedor de BD |

**Criterios de selección:** soporte de MySQL 8, HTTPS administrado, variables secretas, despliegue desde GitHub, logs, región cercana (EE. UU./LatAm), costo predecible y posibilidad de exportar datos.

---

## 6. Tabla comparativa

| Criterio | Vercel (frontend) | Render (API) | Railway (API/BD) | VPS (ej. Hetzner) |
|---|---|---|---|---|
| HTTPS administrado | Sí | Sí | Sí | Manual (Caddy/Nginx) |
| Deploy desde GitHub | Sí | Sí | Sí | Manual/CI |
| Variables secretas | Sí | Sí | Sí | Manual |
| MySQL administrado | No | No (externo) | Sí | Manual |
| Escalado | Automático (CDN) | Horizontal | Horizontal | Manual |
| Cold start en free | No | Sí (free) | No | No |
| Complejidad operativa | Baja | Baja | Baja | Alta |
| Costo inicial | US$0 | US$0–7/mes | ~US$5/mes | ~US$5–10/mes + mantenimiento |
| Recomendado para el proyecto | **Sí** | **Sí** | Alternativa | Solo si se requiere control total |

| Criterio | Aiven MySQL | Railway MySQL | PlanetScale |
|---|---|---|---|
| Compatibilidad MySQL 8 | Sí | Sí | MySQL-compatible |
| Respaldos automáticos | Sí | Sí | Sí |
| PITR | Plan pago | Limitado | Plan pago |
| Free tier | Limitado | Crédito | No |
| Recomendado | **Sí** | Alternativa | No recomendado para este stack |

---

## 7. Estimación de costos

Estimación mensual en USD (verificar precios vigentes; no incluye impuestos):

| Rubro | Opción gratuita | Opción recomendada producción |
|---|---|---|
| Frontend (Vercel) | $0 (Hobby) | $20 (Pro, 1 usuario) |
| API (Render) | $0 (con suspensión) | $7–25 (Starter/Standard) |
| MySQL (Aiven) | $0–5 (plan básico) | $15–35 |
| n8n | $0 (self-host local) | $12–30 (Cloud/self-host) |
| Correo (Resend) | $0 (3.000/mes) | $20 |
| IA (DeepSeek) | $0 (heurística local) | $5–20 (consumo variable) |
| Dominio | — | ~$1–2/mes (anual ~$12–25) |
| Monitoreo (UptimeRobot/Sentry) | $0 | $0–26 |
| Respaldos externos (R2/B2) | $0–1 | $1–5 |
| **Total aproximado** | **$0–6/mes** | **$60–140/mes** |

**Supuestos:** un solo entorno de producción, tráfico académico/demo, base de datos < 5 GB, sin CDN de pago ni WAF empresarial. Se recomienda iniciar con free tiers y escalar solo si la demo lo requiere.

---

## 8. Variables de entorno (solo nombres)

> Nunca incluir valores reales en el repositorio, capturas, documentos ni mensajes. Configurar en el panel de cada proveedor.

**Backend (`API`)**

- Aplicación: `NODE_ENV`, `PORT`, `TRUST_PROXY`
- Base de datos: `DB_HOST`, `DB_PORT`, `DB_NAME`, `DB_USER`, `DB_PASSWORD`, `DB_DIALECT`
- Seguridad: `JWT_SECRET`, `JWT_EXPIRES_IN`, `CORS_ORIGINS`, `COOKIE_SECURE`
- Cifrado PII: `DATA_ENCRYPTION_KEY`, `DATA_HASH_KEY`
- Registro: `REGISTRO_CODIGO`, `REGISTRO_ID_EMPRESA` (vacío = registro público deshabilitado)
- Seed/bootstrap: `SEED_PASSWORD_PLANO` (solo para carga inicial; rotar y eliminar)
- Rate limit: `RATE_LIMIT_WINDOW_MIN`, `GLOBAL_RATE_LIMIT_MAX`, `AUTH_RATE_LIMIT_MAX`
- Correo: `RESEND_API_KEY`, `MAIL_FROM`, `FRONTEND_URL`, `PASSWORD_RESET_EXPIRES_MIN`
- BCCR: `BCCR_EMAIL`, `BCCR_TOKEN`, `BCCR_URL`, `BCCR_TBP_INDICADOR`, `FX_FALLBACK_URL`
- Mercado: `MARKET_CACHE_TTL_MS`, `MARKET_TIMEOUT_MS`
- IA: `IA_PROVIDER`, `DEEPSEEK_API_KEY`, `DEEPSEEK_BASE_URL`, `DEEPSEEK_MODEL`, `OPENAI_API_KEY`, `OPENAI_MODEL`, `OPENAI_BASE_URL`, `IA_MAX_TOKENS`, `IA_TIMEOUT_MS`
- n8n: `API_BASE_URL`, `N8N_WEBHOOK_SECRET`, `N8N_ID_EMPRESA`, `N8N_COLABORADOR_EMAIL`, `N8N_ADMIN_EMAIL`

**Frontend**

- `VITE_API_URL` (p. ej. `https://api.<dominio>/api`)

**n8n**

- `API_BASE_URL`, `N8N_WEBHOOK_SECRET`, `N8N_ID_EMPRESA`, `N8N_COLABORADOR_EMAIL`, `N8N_ADMIN_EMAIL`

---

## 9. Base de datos en producción

1. Crear instancia MySQL 8 administrada (Aiven/Railway) con TLS obligatorio y usuario dedicado (no `root`).
2. Configurar `DB_*` con el usuario de mínimos privilegios: `SELECT, INSERT, UPDATE, DELETE` sobre la base; `ALTER, CREATE, INDEX, REFERENCES` solo durante migraciones.
3. Ejecutar migraciones con `npm run migrate` desde un job/shell del proveedor, **después de un respaldo** y con la app detenida o en modo mantenimiento.
4. No ejecutar `npm run seed` con contraseñas demo en producción. Para el primer administrador:
   - usar `SEED_PASSWORD_PLANO` con una contraseña fuerte,
   - iniciar sesión, cambiar la contraseña,
   - eliminar `SEED_PASSWORD_PLANO` del entorno.
5. Verificar codificación `utf8mb4`, zona horaria UTC en la app y `underscored: true` del ORM.
6. Definir política de retención: contable/fiscal 5 años; PII minimizada; biometría eliminada al anonimizar.
7. Documentar el esquema con `docs/03_ANEXOS_TECNICOS.md` y generar diagrama ER formal.

---

## 10. Despliegue desde GitHub (`main`)

**Ramas:** `main` (producción), `develop` (integración), `feature/*`, `fix/*`. Todo cambio entra por Pull Request con CI verde (`.github/workflows/ci.yml`).

**API (Render):**

1. Crear Web Service conectado al repo, rama `main`, directorio `backend`.
2. Build: `npm ci`; Start: `npm start`.
3. Configurar variables de entorno del apartado 8.
4. Pre-deploy: `npm run migrate` (con respaldo previo).
5. Health check: `GET /` → 200 con mensaje de la API.
6. Activar auto-deploy solo desde `main`.

**Frontend (Vercel):**

1. Importar repo, root `Frontend`, framework Vite.
2. Build: `npm ci && npm run build`; output `dist`.
3. Variable `VITE_API_URL=https://api.<dominio>/api`.
4. Fallback SPA a `index.html`.
5. Actualizar CSP `connect-src` en `Frontend/index.html` con el dominio de la API.

**n8n:**

1. Importar `backend/n8n/workflows/WF-01..WF-03.json`.
2. Configurar `API_BASE_URL`, `N8N_WEBHOOK_SECRET`, `N8N_ID_EMPRESA` y correos.
3. Verificar que cada webhook envíe `X-N8N-Signature` válido.
4. Ejecutar una prueba manual por workflow y revisar `ejecuciones_n8n`.

**Orden de despliegue:** BD → migraciones → API → frontend → n8n → verificación.

---

## 11. Dominio y HTTPS

1. Registrar dominio (p. ej. `margenvivo.cr` o `.com`) `[CONFIRMAR]`.
2. Configurar DNS:
   - `app.<dominio>` → Vercel (CNAME),
   - `api.<dominio>` → Render (CNAME/A según proveedor),
   - `www` → redirección 301 a `app`.
3. Emitir certificados TLS administrados en ambos proveedores; forzar HTTPS.
4. Activar HSTS (`Strict-Transport-Security`) y redirección 301 de HTTP a HTTPS.
5. Configurar `CORS_ORIGINS=https://app.<dominio>` y `COOKIE_SECURE=true`.
6. Verificar cadena TLS, fecha de expiración y ausencia de contenido mixto.
7. Documentar URLs finales en README y en este plan (con captura de candado HTTPS).

---

## 12. Seguridad

**Antes de publicar:**

- Rotar `JWT_SECRET`, `DATA_ENCRYPTION_KEY` y `DATA_HASH_KEY`; no reutilizar los de desarrollo.
- Verificar que `.env`, `credentials/` y `dist/` no estén versionados.
- Deshabilitar registro público (`REGISTRO_CODIGO`/`REGISTRO_ID_EMPRESA` vacíos) o exigir invitación.
- Configurar `COOKIE_SECURE=true`, `SameSite` adecuado y `CORS_ORIGINS` exacto.
- Rate limits de producción y bloqueo de webhooks n8n fuera del rate limit global.
- Cabeceras Helmet/CSP con `connect-src` limitado a la API.
- Usuario de BD de mínimos privilegios; TLS obligatorio.
- Respaldos cifrados y acceso restringido a paneles.
- Revisar textos legales y flujo de baja/anonimización (Ley N.º 8968).

**Controles ya implementados:** bcrypt, JWT con expiración, CSRF, RBAC, aislamiento multiempresa, validación, cifrado PII, auditoría, HMAC en webhooks.

**Controles pendientes (P0 del backlog):** login facial cross-tenant, AG-08 cross-tenant, guards de rol en frontend, catálogo/inventario, solicitudes de eliminación cross-tenant.

---

## 13. Respaldos

| Aspecto | Definición propuesta |
|---|---|
| Frecuencia | Automático diario + PITR si el plan lo permite |
| Retención | 30 días (mínimo); 5 años para datos contables ya exportados |
| Ubicación | Copia del proveedor + copia externa cifrada (R2/B2) |
| Cifrado | En tránsito (TLS) y en reposo |
| RPO | ≤ 24 h (≤ 1 h con PITR) |
| RTO | ≤ 4 h |
| Prueba de restauración | Mensual, en entorno de staging, con registro |
| Responsable | `[CONFIRMAR]` |

**Procedimiento de restauración:**

1. Declarar incidente y congelar despliegues.
2. Restaurar la copia más reciente o PITR al punto anterior al incidente.
3. Validar integridad (conteos, login, migraciones).
4. Reanudar tráfico y documentar causa/acción.

---

## 14. Monitoreo y registros

- **Disponibilidad:** UptimeRobot cada 1–5 min a `GET /` y a un endpoint de salud `GET /api/health` (recomendado crear).
- **Errores:** Sentry en backend y frontend (tokens DSN en variables, no en repo).
- **Logs:** logs del proveedor (API/frontend), rotación y retención ≥ 30 días.
- **Auditoría:** `bitacora_auditoria`, `logs_agentes_ia`, `ejecuciones_n8n`; revisión semanal.
- **Métricas:** CPU, memoria, latencia p95, tasa de 5xx, conexiones MySQL, uso de disco.
- **Alertas:** correo/Telegram al responsable ante caída > 2 min, 5xx > 1 %, disco > 80 %, fallo de respaldo.
- **Paneles:** uno de disponibilidad y otro de negocio (login, agentes, workflows).

---

## 15. Plan de reversión

**Criterios para revertir:** error 5xx sostenido > 5 min, fallo de autenticación masivo, migración destructiva, fuga de datos o indisponibilidad de BD.

**Pasos:**

1. Comunicar incidente y activar modo mantenimiento si aplica.
2. **Aplicación:** redeploy de la versión anterior en Render/Vercel (rollback del proveedor o `git revert` en `main`).
3. **Base de datos:** si la migración es incompatible, restaurar respaldo/PITR previo; usar `npm run migrate:undo` solo si está probado y con respaldo.
4. **Configuración:** revertir variables de entorno modificadas.
5. **DNS:** si el fallo es de un proveedor, conmutar a la copia/alternativa.
6. Verificar login, módulos críticos, agentes y workflows.
7. Documentar causa raíz y acciones preventivas.

**Tiempo objetivo:** aplicación < 15 min; BD < 4 h (RTO).

---

## 16. Pruebas posteriores con capturas

Registrar cada prueba con fecha, responsable, resultado y captura (`docs/evidencias/`).

| # | Prueba | Criterio de aceptación | Evidencia |
|---|---|---|---|
| 1 | Frontend escritorio | Carga, login y dashboard sin errores | Captura |
| 2 | Frontend móvil | Navegación usable en 375 px | Captura |
| 3 | Auth con bcrypt | Login válido/ inválido con mensajes claros | Captura |
| 4 | Expiración/logout | Token expira y logout redirige | Captura |
| 5 | Roles | Cada rol solo accede a lo permitido (probar URL directa) | Captura por rol |
| 6 | 8 agentes IA | Catálogo visible y ejecución autorizada/denegada | Captura |
| 7 | Bitácora de agentes | Registro en BD con proveedor y estado | Captura/consulta |
| 8 | BCCR | Tipo de cambio real o `SIN_DATOS` sin inventar | Captura |
| 9 | Hacienda | Consulta válida y manejo de error | Captura |
| 10 | Mercado | Cotizaciones reales con fuente | Captura |
| 11 | WF-01 | Webhook firmado → ingesta → registro | Captura n8n |
| 12 | WF-02 | Cron → resumen ejecutivo → correo | Captura n8n |
| 13 | WF-03 | Registro/baja → constancia | Captura n8n |
| 14 | Privacidad/Términos | Páginas accesibles y versionadas | Captura |
| 15 | Eliminación de cuenta | Confirmación, anonimización y bitácora | Captura |
| 16 | HTTPS | Candado válido y sin contenido mixto | Captura |
| 17 | Secretos | Bundle sin claves (`VITE_*` solo URL) | Captura DevTools |
| 18 | Respaldos | Restauración de prueba exitosa | Registro |

---

## 17. Limitaciones y riesgos

| Riesgo | Impacto | Mitigación |
|---|---|---|
| Bugs P0 de aislamiento/roles | Alto | Corregir antes de publicar (sección 12) |
| Archivos sin commit | Alto | Revisar y commitear antes de la entrega |
| n8n no validado en instancia real | Medio | Importar y probar los 3 workflows |
| Cobertura de pruebas limitada | Medio | Añadir pruebas HTTP/finanzas/gobernanza |
| Free tier con suspensión (Render) | Medio | Plan pago o ping programado |
| Dependencia de BCCR/Hacienda/IA | Medio | Timeouts, fallback y modo heurístico ya implementados |
| Costos variables de IA | Medio | Límite de tokens y cuota mensual |
| Correos a spam | Medio | Dominio verificado en Resend (SPF/DKIM) |
| Cookies entre dominios distintos | Medio | Probar `SameSite`/`Secure` y CORS exacto |
| Textos legales incompletos | Alto (Ley 8968) | Ampliar y validar con criterio legal |
| Accesibilidad incompleta | Bajo/Medio | Menú móvil, ids de skip-link, pruebas de teclado |

**Fuera de alcance:** alta disponibilidad multi-región, WAF empresarial, cumplimiento PCI y soporte 24/7.

---

## 18. Conclusiones

El proyecto tiene una base técnica adecuada para el objetivo académico y una arquitectura coherente con el levantamiento: capas separadas, ORM, seguridad, trazabilidad, agentes y workflows. El camino a producción no requiere reescribir, sino **cerrar brechas puntuales de aislamiento y autorización, completar la documentación y ejecutar un despliegue controlado con respaldos y monitoreo**. Con las correcciones P0 y las pruebas de la sección 16, MargenVivo CR puede presentarse como una demo pública verificable y defendible técnicamente.
