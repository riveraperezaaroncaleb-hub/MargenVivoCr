# Documentación Técnica Full Stack: Fuentes de Datos (APIs Externas) y Gobernanza (Ley N.º 8968)

**Proyecto:** MargenVivo PyME (`Proyecto Final Backend`)  
**Stack:** React + Vite + Tailwind CSS | Node.js + Express | MySQL 3FN + Sequelize ORM  

---

## 1. APIs Externas y Fuentes de Extracción de Información

La plataforma no inventa datos económicos ni tributarios: toda información externa se consulta en vivo mediante servicios dedicados en `backend/services/` con `timeouts` explícitos, caché controlado y registro de auditoría cuando corresponde.

| Dominio | Proveedor / Fuente | Endpoint Externo | Variables de Entorno | Servicio Backend | Endpoint Interno (`API`) |
| :--- | :--- | :--- | :--- | :--- | :--- |
| **Tipo de Cambio y TBP** | Banco Central de Costa Rica (BCCR) | `https://gee.bccr.fi.cr/Indicadores/Suscripciones/WS/wsindicadoreseconomicos.asmx/ObtenerIndicadoresEconomicosXML` | `BCCR_EMAIL`, `BCCR_TOKEN`, `BCCR_URL`, `BCCR_TBP_INDICADOR` (`423`) | `backend/services/bccrService.js` | `GET /api/integraciones/bccr/hoy` |
| **Respaldo Cambiario (FX)** | ExchangeRate API | `https://open.er-api.com/v6/latest/USD` | `FX_FALLBACK_URL` | `backend/services/bccrService.js` | `GET /api/integraciones/bccr/hoy` (cuando BCCR falla o sin credenciales) |
| **Validación Tributaria CR** | Ministerio de Hacienda CR (ATV) | `https://api.hacienda.go.cr/fe/ae?identificacion={id}` | — (`timeout: 6000 ms`) | `backend/services/haciendaService.js` | `GET /api/integraciones/hacienda/:identificacion` |
| **Bolsa y Materias Primas** | Yahoo Finance Chart API | `https://query1.finance.yahoo.com/v8/finance/chart/{simbolo}` (`^GSPC`, `^NDX`, `^DJI`, `GC=F`, `CL=F`) | `YAHOO_FINANCE_CHART_URL`, `MARKET_CACHE_TTL_MS`, `MARKET_TIMEOUT_MS` | `backend/services/mercadoService.js` | `GET /api/integraciones/mercado` |
| **Agentes de IA (LLM)** | DeepSeek / OpenAI | `https://api.deepseek.com/chat/completions` / `https://api.openai.com/v1/chat/completions` | `IA_PROVIDER`, `DEEPSEEK_API_KEY`, `DEEPSEEK_BASE_URL`, `DEEPSEEK_MODEL` (`deepseek-flash`), `OPENAI_API_KEY`, `OPENAI_MODEL`, `IA_MAX_TOKENS`, `IA_TIMEOUT_MS` | `backend/services/agents/shared/iaModeloService.js` | `POST /api/agentes-ia/:numero/ejecutar` |
| **Correo Transaccional** | Resend | `https://api.resend.com/emails` | `RESEND_API_KEY`, `MAIL_FROM`, `FRONTEND_URL` | `backend/services/emailService.js` | Flujos internos (recuperación de contraseña y constancia de gobernanza) |
| **Automatización / Webhooks** | n8n | Webhooks bidireccionales firmados | `API_BASE_URL`, `N8N_WEBHOOK_SECRET`, `N8N_ID_EMPRESA` | `backend/controllers/ejecucionN8nController.js` | `/api/webhooks/n8n/*` y `/api/ejecuciones-n8n` |

### Detalles de Operación por Integración
- **BCCR (`bccrService.js`):** Consulta indicadores de compra/venta USD y la Tasa Básica Pasiva (`BCCR_TBP_INDICADOR=423`), parsea el XML (`<NUM_VALOR>`), guarda histórico en la tabla `indicadores_economicos` y usa `open.er-api.com` (caché de 5 minutos) únicamente si BCCR no responde o faltan credenciales.
- **Hacienda CR (`haciendaService.js`):** Valida cédulas físicas/jurídicas (9 a 12 dígitos) extrayendo `nombre_legal`, `estado_tributario` y `actividad_hacienda`. Cada consulta registra un hash SHA-256 de la identificación en `bitacora_auditoria_accesos` (`CONSULTA_HACIENDA`) sin guardar la cédula consultada en texto plano en la bitácora, y aplica `haciendaRateLimiter`.
- **Yahoo Finance (`mercadoService.js`):** Consulta S&P 500, NASDAQ 100, Dow Jones, Oro y Petróleo WTI con caché en memoria (`MARKET_CACHE_TTL_MS = 300000`) y se muestra en `Frontend/src/components/shared/MercadoGlobalWidget.jsx`.
- **Agentes IA (`iaModeloService.js` y `agenteIaService.js`):** Ejecuta llamadas reales al proveedor configurado (`deepseek` u `openai`), propaga errores HTTP/timeout explícitos (`503` si falta clave, `504` en timeout, código real del proveedor en errores HTTP) y registra cada ejecución (`EXITOSA`, `PARCIAL` o `FALLIDA`) en `bitacora_agentes_ia`.

---

## 2. Documentación Full Stack de Gobernanza de Datos

### 2.1 Marco Normativo
1. **Ley N.º 8968 (Costa Rica):** Protección de la Persona frente al tratamiento de sus datos personales (consentimiento informado, derecho de acceso, rectificación y supresión/olvido).
2. **Normativa Tributaria DGT (Costa Rica):** Conservación obligatoria de registros contables, comprobantes y trazabilidad fiscal por **5 años**.

### 2.2 Arquitectura Backend (Seguridad, Privacidad y Trazabilidad)

#### A. Autenticación, Sesión y Seguridad de Transporte
- **JWT + Cookies `HttpOnly`:** `backend/middlewares/authMiddleware.js` (`authenticateJWT`) valida el token de sesión sin exponer secretos en `localStorage`.
- **Protección CSRF y Cabeceras:** `backend/app.js` aplica `verifyCsrfToken` (en métodos de escritura), `helmetMiddleware`, `corsMiddleware` (restringido por `CORS_ORIGINS`), `hppMiddleware`, `globalRateLimiter` y `Cache-Control: no-store` en toda la ruta `/api`.
- **Hashing de Contraseñas:** `bcrypt` (`SALT_ROUNDS = 10`) en registro, seeders y cambio de contraseña.

#### B. Control de Acceso Basado en Roles (RBAC) y Multi-Tenant
- **Jerarquía de roles (`backend/middlewares/roleMiddleware.js`):** `Administrador` (100), `Colaborador` (50), `Auditor` (40), `Cliente` (10).
- **Aislamiento por empresa (Multi-tenant):** Todos los controladores filtran estrictamente por `req.user.id_empresa` (los datos de inventario, costos, compras, ventas, gastos y bitácoras nunca se cruzan entre empresas).
- **Filtro RAG por rol (`agenteIaService.js` / `documentoRagController.js`):** El asistente `AG-02` filtra `documentos_rag` comparando el nivel jerárquico del usuario contra `rol_minimo_acceso` y bloquea la asignación de niveles superiores al propio rol.

#### C. Cifrado en Reposo y Protección de PII
- **AES-256-GCM e Índices Ciegos (`backend/utils/fieldCrypto.js`):** Cifra PII en reposo (`DATA_ENCRYPTION_KEY`) y genera índices ciegos deterministas HMAC-SHA256 (`DATA_HASH_KEY`) para búsquedas sin descifrar ni exponer datos sensibles.
- **Sanitización previa a IA (`backend/utils/piiSanitizer.js`):** `enmascararIban`, `eliminarContactoPii` y `seudonimizarTexto` eliminan o enmascaran IBAN, correos, teléfonos y cédulas antes de enviar contextos a proveedores externos de IA o guardar `resumen_entrada` / `resumen_salida` en `bitacora_agentes_ia`.

#### D. Consentimiento Informado y Hash Probatorio (`gobernanzaService.js`)
- Al aceptar términos y política de privacidad (`v1.0`, `v1.0-Ley8968`), `generarHashProbatorio` genera un digest **SHA-256** con `id_usuario`, versiones aceptadas, banderas de aceptación, marca temporal ISO e IP de registro, almacenado en `consentimientos_legales`.
- Endpoints:
  - `GET /api/consentimientos` y `POST /api/consentimientos` (`backend/routes/consentimientoLegalRoutes.js`)

#### E. Derecho al Olvido y Anonimización vs. Retención Contable
- Endpoint de solicitud de baja: `POST /api/gobernanza/solicitud-baja` (`backend/routes/gobernanza.routes.js`, validado por `validateSolicitudBaja`).
- Consulta de solicitudes (solo `Administrador` y `Auditor`): `GET /api/solicitudes-eliminacion` (ruta canónica única).
- Ejecución transaccional en `backend/services/gobernanzaService.js`:
  - **Datos eliminados / anonimizados (`DATOS_ELIMINADOS`):** `nombre_completo`, `correo`, `identificacion`, `departamento_area`, `contrasena_hash`, `perfiles_faciales` (biometría facial) y `tokens_recuperacion_contrasena`.
  - **Datos conservados por obligación legal (`DATOS_CONSERVADOS`):**
    1. `consentimientos_legales`: prueba de aceptación (versiones, fecha y hash SHA-256).
    2. `registros_contables_fiscales`: ventas, compras, gastos y movimientos de inventario ligados a la empresa por 5 años (DGT), sin PII del titular.
    3. `bitacora_auditoria`: eventos de acceso y gobernanza con referencia al usuario anonimizado.
  - Emite constancia por correo (`sendConstanciaGobernanzaEmail` vía Resend) antes de purgar el correo del titular.

#### F. Bitácoras de Auditoría y Agente Auditor (`AG-08`)
- `GET /api/bitacora-accesos` (`backend/routes/bitacoraAuditoriaAccesoRoutes.js`): registra accesos, consultas a Hacienda (`identificacion_hash`), overrides cambiarios y acciones de gobernanza.
- `GET /api/agentes-ia/bitacora`: trazabilidad de ejecuciones de los 8 agentes IA.
- **Agente AG-08 (`Auditor de Cumplimiento y Gobernanza Ley 8968`):** Disponible para `Administrador` y `Auditor`; evalúa métricas agregadas de consentimientos, solicitudes de baja y bitácoras sin exponer PII.

---

### 2.3 Capa Frontend (React) de Gobernanza y Cumplimiento

| Ruta / Archivo Frontend | Función de Gobernanza |
| :--- | :--- |
| `/privacidad` (`Frontend/src/pages/PrivacidadPage.jsx`) | Política de privacidad conforme a la Ley N.º 8968 |
| `/terminos` (`Frontend/src/pages/TerminosPage.jsx`) | Términos y condiciones de uso de la plataforma |
| `/seguridad` (`Frontend/src/pages/SeguridadPage.jsx`) | Detalle público de cifrado, RBAC, auditoría y cumplimiento CR |
| `/register` (`Frontend/src/pages/RegisterPage.jsx`) | Captura explícita de aceptación de términos y privacidad |
| `/perfil` (`Frontend/src/pages/PerfilPage.jsx`) | Consulta de datos propios, consentimientos y solicitud de baja/anonimización |
| `/dashboard` (`Frontend/src/pages/DashboardPage.jsx`) | Vista de bitácoras de acceso e IA para `Administrador` y `Auditor` |
| `RoleRoute` (`Frontend/src/App.jsx`) | Control de navegación por rol en UI (respaldado por `authorizeRoles` en backend) |
| `AccessibilityContext.jsx` y `AccessibilityToolbar.jsx` | Accesibilidad inclusiva (alto contraste, reducción de movimiento, tipografía legible, atajos y lector) |

---

### 2.4 Verificación Automatizada de Gobernanza
Los controles de gobernanza y aislamiento multi-tenant están cubiertos por las pruebas unitarias en `backend/tests/`:
- `tests/services/gobernanzaService.test.js`
- `tests/controllers/solicitudEliminacionDatosController.test.js`
- `tests/security/idorControllers.test.js` (aislamiento multiempresa en ventas, compras, gastos, terceros, catálogo, alertas y agentes IA)
- `tests/seguridadTenant.test.js`
- `tests/authMiddleware.test.js`
- `tests/middlewares/csrfMiddleware.test.js`
- `tests/middlewares/n8nAuthMiddleware.test.js` (fail-closed sin `N8N_WEBHOOK_SECRET`)
- `tests/services/agenteIaService.test.js` (aislamiento por `id_empresa` y bloqueo RBAC en `AG-08`)
- `tests/services/financeEngineService.test.js` (CPP, márgenes, runway y alertas)
- `tests/utils/fieldCrypto.test.js` (cifrado AES-256-GCM e índices ciegos)

Comando de ejecución desde `backend/`:
```powershell
npm test
```
