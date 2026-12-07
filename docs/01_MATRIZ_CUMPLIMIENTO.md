# Matriz de cumplimiento — MargenVivo CR

**Proyecto:** MargenVivo CR — plataforma multiempresa para gestión financiera y operativa de PyMEs costarricenses.
**Curso:** Proyecto Final — FWD Costa Rica.
**Fecha de auditoría:** 2026-12-03.
**Alcance:** repositorio completo (`backend`, `Frontend`, `.github`, docs). No se ejecutaron integraciones reales de BCCR, Hacienda, correo, IA ni n8n.

Leyenda: ✅ cumple · 🟡 parcial · ❌ falta · ⚠️ cumple con riesgo.

---

## 1. Veredicto ejecutivo

La base técnica es sólida: arquitectura por capas, ORM puro sin SQL crudo, bcrypt + JWT en cookie `HttpOnly`, CSRF, RBAC, aislamiento multiempresa, cifrado de PII, consentimiento con hash probatorio, 8 agentes con bitácora, 3 workflows n8n y 187 pruebas unitarias en 23 suites que pasan.

**No está listo para producción ni para demo pública** por cuatro bloqueos:

1. **Fuga/autenticación cross-tenant en login facial** (`backend/controllers/authController.js:297-354`): busca en perfiles de todas las empresas.
2. **AG-08 cuenta datos de otras empresas** (`backend/services/agenteIaService.js:254-258`).
3. **Rutas financieras sin guard de rol en frontend** (`Frontend/src/App.jsx:100-111`): un `Cliente` puede abrir `/inventario`, `/compras`, `/ventas`, `/gastos` y ver costos/stock.
4. **No existe despliegue público HTTPS ni documentación de producción** (`README.md:406-411`; no hay `docs/`, Dockerfile, `render.yaml`, `vercel.json`).

Además, hay **79 cambios sin commit** y archivos clave sin trackear (reconocimiento facial, páginas públicas, servicios). Si se entrega por Git, parte de la funcionalidad puede quedar fuera.

---

## 2. Stack y arquitectura

| Requisito | Estado | Evidencia | Brecha / acción |
|---|---|---|---|
| Frontend React con sesión, rutas protegidas, vistas por rol, responsivo y feedback | 🟡 | `Frontend/src/App.jsx:39-59` (auth), `AuthContext`, `Toaster`, Tailwind | Falta guard por rol; sidebar fijo sin menú móvil (`Sidebar.jsx:44`, `MainLayout.jsx:36-57`) |
| Backend Node.js + Express por capas | ✅ | `backend/app.js:41-94`; carpetas `config/models/controllers/routes/middlewares/services/tests` | Unificar convenciones de auth (`authenticateJWT` vs `requireAuth`) |
| BD SQL relacional normalizada ≥3FN | 🟡 | 30 modelos, 33 migraciones, FKs e índices; MySQL 8 | Excepciones: `ventas.turno_caja` string sin FK, `sku` único global, `borradores_factura.lineas` JSON, `roles.matriz_permisos_json`, `politicas_margen_cabys` sin catálogo CABYS |
| Scripts de creación y seed | ✅ | `backend/migrations/*`, `backend/seeders/*`, `npm run migrate`, `npm run seed` | Documentar orden y advertencia de no sembrar en producción |
| bcrypt + JWT (secreto `.env`, expiración, sin datos sensibles) | ✅ | `authController.js:23`, `:73-103`; payload solo `id_usuario` + `id_empresa`; `getJwtSecret()` en `app.js:16` | — |
| Pruebas unitarias con comando único | 🟡 | `backend/package.json:12` (Jest), 187 tests en 23 suites | Sin pruebas HTTP/e2e ni login/registro/reset; cobertura de líneas 40,94 % |
| Git/GitHub con ramas, commits, PR y README | 🟡 | `.github/workflows/ci.yml`; README completo | 79 cambios sin commit y archivos sin trackear; no hay evidencia de PRs/ramas en el repo auditado |

---

## 3. Requerimientos funcionales

### 3.1 Autenticación y roles

| Requisito | Estado | Evidencia | Brecha |
|---|---|---|---|
| Registro con aceptación explícita de política y términos | 🟡 | `RegisterPage.jsx` → `POST /api/solicitudes-registro/solicitar`; consentimiento en `authController.js:188-203` | El endpoint público acepta `id_empresa` y `rol_solicitado` arbitrarios (`solicitudRegistroController.js:23-32`); sin verificación de correo/captcha; `id_empresa=1` por defecto |
| Login con validaciones y mensajes claros | ✅ | `authController.js` login + `validateMiddleware` | — |
| Logout y expiración de token | ✅ | `authController.js`, cookie `HttpOnly`, `JWT_EXPIRES_IN` | — |
| Autorización por roles frontend y backend | 🟡 | Backend `roleMiddleware.js`; frontend solo oculta enlaces (`Sidebar.jsx:18-29`) | Falta `RoleRoute`/guard en `App.jsx`; catálogo permite cualquier autenticado (`catalogo.routes.js:11-13`) |
| Registro/gestión de consentimiento | ✅ | `gobernanzaService.js:29-62`, `consentimientoLegalController.js` | — |

### 3.2 Módulos y trazabilidad

| Requisito | Estado | Evidencia |
|---|---|---|
| Entidades del negocio | ✅ | empresas, usuarios, roles, catálogo, compras, ventas, gastos, terceros, sucursales, turnos, inventario |
| Bitácoras/historial de agentes e integraciones | ✅ | `logs_agentes_ia`, `bitacora_auditoria`, `ejecuciones_n8n` |
| Gestión de archivos/multimedia | 🟡 | OCR de facturas (`ag01FacturaService.js`), modelos faciales en `Frontend/public/models/` | No hay almacenamiento de archivos ni política de retención documentada |

### 3.3 Ocho agentes de IA

| Requisito | Estado | Evidencia | Brecha |
|---|---|---|---|
| Mínimo 8 agentes en `services` accesibles por rol | ✅ | `agenteIaService.js:23-96` (catálogo), `:296-309` (RBAC) | — |
| Entradas/salidas definidas | ✅ | Implementaciones `:105-271`; detalle en `docs/03_ANEXOS_TECNICOS.md` | — |
| Registro de uso en BD | ✅ | `iaModeloService.js:78-101` → `logs_agentes_ia`; resumen pseudonimizado y truncado | — |
| Aislamiento por empresa en todos los agentes | ⚠️ | AG-01..AG-07 filtran `id_empresa` | **AG-08 no filtra** (`agenteIaService.js:254-258`) |

### 3.4 APIs externas reales

| Requisito | Estado | Evidencia |
|---|---|---|
| BCCR con timeout/errores sin inventar datos | ✅ | `bccrService.js` indicadores 317/318/423, timeout 6 s, caché, fallback real `open.er-api.com`, `SIN_DATOS` |
| Hacienda | ✅ | `haciendaService.js`, timeout 6 s | 
| Mercado real (Yahoo Finance) | ✅ | `mercadoService.js`, timeout configurable, 5 tickers, caché |
| Correo transaccional | ✅ | `emailService.js`, timeout 10 s, escape HTML |
| Claves solo en backend | ✅ | `.env.example`; sin secretos en `Frontend` | 
| Manejo de error uniforme | 🟡 | Hacienda responde 200 con `validado:false` (`integracionController.js:45-50`) | 

### 3.5 Workflows n8n

| Requisito | Estado | Evidencia |
|---|---|---|
| 3 workflows exportados | ✅ | `backend/n8n/workflows/WF-01..WF-03.json` |
| Disparador, pasos y problema de negocio documentados | 🟡 | README + JSON; detalle en `docs/03_ANEXOS_TECNICOS.md` | 
| Endpoints asociados | ✅ | `n8nWebhook.routes.js`, `ejecucionN8n.routes.js` |
| Importados/validados en instancia real | ❌ | `README.md:427` | 

### 3.6 Gobernanza Ley N.º 8968

| Requisito | Estado | Evidencia | Brecha |
|---|---|---|---|
| Política de Privacidad y Términos | 🟡 | `PrivacidadPage.jsx`, `TerminosPage.jsx` | Textos mínimos de dos párrafos |
| Solicitud de eliminación desde perfil | ✅ | `PerfilPage.jsx:14-28` → `POST /api/gobernanza/solicitud-baja` | — |
| Confirmación de identidad | ✅ | Contraseña + verificación en `gobernanzaController.js:19-26` | — |
| Eliminación/anonimización | 🟡 | `gobernanzaService.js:64-129` | No anonimiza `PerfilFacial`, `ConsentimientoLegal` ni `detalle_cambio` |
| Retención legal justificada | 🟡 | `RETENCION_LEGAL` (`gobernanzaService.js:12-13`) | Solo texto; no hay job de purga |
| Notificación y registro | 🟡 | WF-03 envía constancia; bitácora en BD | El flujo directo del frontend no envía constancia |
| Solicitudes administrativas con tenant | ❌ | `solicitudEliminacionDatosController.js:18-38,101-120` | Admin ve/resuelve solicitudes de otra empresa |

---

## 4. Requerimientos no funcionales

| Requisito | Estado | Evidencia | Brecha |
|---|---|---|---|
| Validación en middlewares con códigos/mensajes claros | ✅ | `validateMiddleware.js`, `handleError.js` | Todo error Sequelize → 400 |
| CORS restringido | ✅ | `securityMiddleware.js`, allowlist `CORS_ORIGINS` | — |
| Protección de datos personales en agentes | ✅ | `piiSanitizer.js`, cifrado AES-256-GCM | Algunos campos PII sin cifrar (`borradores_factura`) |
| Cero credenciales reales en repo | ⚠️ | `.env`/`credentials/` ignorados; sin secretos en bundle | `.env` y credencial JSON existen localmente; no empaquetar |
| Timeouts en APIs externas | ✅ | BCCR 6 s, Hacienda 6 s, Yahoo 8 s, IA 15 s, correo 10 s | — |
| Interfaz responsiva | 🟡 | Tailwind en páginas; `PublicNavbar` móvil | Sidebar fijo sin menú móvil en área protegida |
| URL pública HTTPS | ❌ | `README.md:406-411` | Sin despliegue |
| Separación por capas/mantenibilidad | ✅ | Estructura backend y frontend | Dos convenciones de auth |
| Usabilidad y accesibilidad | 🟡 | Skip-link, toolbar accesibilidad | Ids faltantes en páginas públicas; sin pruebas a11y |
| Cumplimiento Ley 8968 | 🟡 | Consentimiento, baja, bitácora | Ver 3.6 |

---

## 5. Plan de Producción y entregables

| Entregable | Estado | Evidencia / acción |
|---|---|---|
| URL pública HTTPS frontend/API | ❌ | Pendiente (`README.md:406-409`) |
| Plan de Producción 18 apartados | 🟡 | Borrador generado en `docs/02_PLAN_PRODUCCION.md`; faltan datos reales (dominio, cuentas, capturas, costos definitivos) |
| Pruebas en producción con capturas | ❌ | No existen |
| Anteproyecto | ❌ | Se entrega aparte, no está en repo |
| ER y diccionario de datos | 🟡 | Resumen en `docs/03_ANEXOS_TECNICOS.md`; generar diagrama formal (Mermaid/dbdiagram) |
| Docs de agentes/APIs | 🟡 | `docs/03_ANEXOS_TECNICOS.md`, `backend/README.md` |
| `.env.example` | ✅ | `backend/.env.example`, `Frontend/.env.example` |
| Textos legales | 🟡 | Ampliar y versionar |
| Credenciales de prueba por rol | ❌ | Se entregan al profesor fuera del repo; documentar proceso |

---

## 6. Backlog priorizado

### P0 — bloquea producción/demo (corregir antes de desplegar)

1. **Login facial cross-tenant** — `backend/controllers/authController.js:297-354`.
   Acción: exigir empresa/identificador del usuario o filtrar perfiles por `id_empresa` verificada; registrar intento fallido.
2. **AG-08 cross-tenant** — `backend/services/agenteIaService.js:254-258`.
   Acción: `ConsentimientoLegal.count` y `SolicitudEliminacionDatos.count` con filtro por empresa (join con `Usuario` si la tabla no tiene `id_empresa`).
3. **Guards de rol en frontend** — `Frontend/src/App.jsx:100-111`.
   Acción: `RoleRoute` con roles permitidos para `/inventario`, `/compras`, `/ventas`, `/gastos`, `/usuarios`, `/reconocimiento-facial`.
4. **Restringir catálogo/inventario** — `backend/routes/catalogo.routes.js:11-13`.
   Acción: `authorizeRoles('Administrador','Colaborador','Auditor')` en listados de costos/stock.
5. **Solicitudes de eliminación cross-tenant** — `backend/controllers/solicitudEliminacionDatosController.js:18-38,101-120`.
   Acción: filtrar y validar `id_empresa` para todos los roles, incluido Administrador.
6. **Archivos sin trackear** — `git status`.
   Acción: revisar, commitear y verificar árbol limpio antes de la entrega (no ejecutar sin autorización).

### P1 — seguridad/privacidad y funcionalidad

7. Borrar/anonymizar `PerfilFacial` al anonimizar usuario (`gobernanzaService.js:87-95`).
8. Corregir `user.id_usuario`/`user.nombre_completo` en `ReconocimientoFacialPage.jsx` (usar `user.id`/`user.nombre`).
9. Enviar constancia de baja también en el flujo directo (`gobernanzaController.js` o invocar WF-03).
10. `solicitudEliminacionDatosController.resolve` debe ejecutar anonimización real o derivar al flujo seguro.
11. `ventas.turno_caja` → FK a `turnos_caja`; `sku` único por empresa; `borradores_factura.lineas` a tabla detalle; `matriz_permisos_json` a tabla permisos.
12. Claves PII sin fallback a `JWT_SECRET` (`utils/fieldCrypto.js`).
13. Rate limit separado para webhooks n8n.
14. Hacienda: código HTTP coherente y `handleError` diferenciando 400/500.

### P2 — calidad, docs y operación

15. Pruebas de integración HTTP (supertest) para auth, roles, finanzas y gobernanza.
16. Menu móvil en layout protegido; completar skip-link en páginas públicas.
17. Ampliar textos legales y versionarlos.
18. Actualizar `Frontend/README.md` (rutas nuevas, registro, responsive).
19. Configuración de despliegue (Render/Vercel/Aiven/n8n), dominio, HTTPS y capturas.
20. Importar y probar los 3 workflows en una instancia n8n real.

---

## 7. Fortalezas verificadas

- ORM exclusivo (sin SQL crudo) y migraciones versionadas.
- bcrypt costo 10; JWT con `issuer`/`audience`; el rol se recarga desde BD en cada request.
- Cookie `HttpOnly`, `SameSite=strict`, CSRF double-submit con comparación en tiempo constante.
- Helmet, CORS allowlist, HPP, rate limiting global/auth/Hacienda.
- Cifrado AES-256-GCM + hash ciego HMAC para PII; pseudonimización antes de LLM.
- Webhooks n8n firmados con HMAC-SHA256 y `timingSafeEqual`.
- 8 agentes con RBAC y bitácora; 3 workflows documentados.
- 187 pruebas unitarias en 23 suites que pasan y CI con lint/build/test.

---

## 8. Limitaciones de esta auditoría

- No se probaron BCCR, Hacienda, correo, IA ni n8n reales.
- No hay URL pública ni base de datos de producción para pruebas de integración.
- No se ejecutó análisis de accesibilidad con lector de pantalla ni pruebas E2E.
- Los precios y proveedores del Plan de Producción son recomendaciones a confirmar.
