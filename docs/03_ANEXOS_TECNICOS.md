# Anexos técnicos — Agentes IA, workflows, APIs, datos y pruebas

Documento de apoyo al Plan de Producción y a la Matriz de Cumplimiento. Las rutas son relativas a la raíz del repositorio.

---

## 1. Agentes de IA (8)

Catálogo declarado en `backend/services/agenteIaService.js:23-96`; despacho y RBAC en `:296-309`; registro en `backend/services/agents/shared/iaModeloService.js:78-101`.

| Código | Nombre | Propósito | Roles permitidos | Entrada principal | Salida | Implementación | Protección de datos |
|---|---|---|---|---|---|---|---|
| AG-01 | Extractor de Facturas y Comprobantes | Extrae emisor, cédula, fecha, líneas, impuestos y total desde OCR/XML/PDF | Administrador, Colaborador | `texto_factura`, `nombre_archivo`, `tipo_mime`, `emisor` | Factura estructurada + confianza | `services/agents/ag01FacturaService.js` (`agenteIaService.js:105-112`) | Enmascara IBAN antes del LLM |
| AG-02 | Asistente Conversacional RAG | Responde con documentos internos autorizados y cita fuente | Administrador, Colaborador, Auditor, Cliente | `consulta` | Documentos autorizados, coincidencias y fragmento | `agenteIaService.js:120-156` | Filtra por `id_empresa` y jerarquía de rol |
| AG-03 | Generador de Campañas y Fichas Comerciales | Copy y ficha promocional para ítems con stock/margen | Administrador | `canal` | Productos destacados + texto de campaña | `agenteIaService.js:158-182` | Solo metadatos de catálogo, sin PII |
| AG-04 | Analista Contable y Clasificador de Gastos | Clasifica gastos y detecta desviaciones presupuestarias | Administrador, Colaborador, Auditor | `descripcion`, `monto` | Clasificación + desviaciones del mes | `agenteIaService.js:184-224` | Seudonimiza descripciones |
| AG-05 | Talento y Productividad Operativa | Recomienda ajustes de carga/turnos por área | Administrador | `perfil_o_metricas`, `area` | Resumen sin PII + recomendación | `agenteIaService.js:226-234` | Elimina teléfono, correo, cédula, dirección |
| AG-06 | Triaje y Respuesta de Atención al Cliente | Clasifica urgencia/sentimiento y redacta borrador | Administrador, Colaborador, Cliente | `mensaje_cliente` | Urgencia, sentimiento, mensaje minimizado y borrador | `agenteIaService.js:236-247` | Minimiza historial privado |
| AG-07 | Analista Ejecutivo de Márgenes y Fugas | Diagnóstico de márgenes, runway < 7 días y alertas | Administrador, Colaborador, Auditor | `id_empresa` | Márgenes, runway, alertas | `services/agents/ag07MargenesService.js` (`agenteIaService.js:249-251`) | Solo agregados numéricos |
| AG-08 | Auditor de Cumplimiento y Gobernanza (Ley 8968) | Evalúa consentimientos, bajas y bitácoras | Administrador, Auditor | `id_empresa` | Conteos y matriz de cumplimiento | `agenteIaService.js:253-271` | Metadatos agregados; **corregir fuga cross-tenant** |

**Modelo y ejecución:**

- Proveedor configurable: `IA_PROVIDER=deepseek|openai` (`iaModeloService.js:12-35`).
- Modelo por defecto: `deepseek-flash` o `gpt-4o-mini`.
- Timeout: `IA_TIMEOUT_MS` (15 s por defecto); tokens: `IA_MAX_TOKENS` (600).
- Sin clave: heurística local determinista (`proveedor_modelo=heuristica-local`).
- Toda ejecución se registra en `logs_agentes_ia` con resumen pseudonimizado y truncado a 4000 caracteres.
- Endpoints: `GET /api/agentes-ia`, `POST /api/agentes-ia/:numero/ejecutar`, `GET /api/agentes-ia/bitacora`, además de rutas dedicadas AG-01 y AG-07.

**Brechas de agentes:**

1. AG-08 no filtra `id_empresa` en consentimientos ni solicitudes (`agenteIaService.js:254-258`).
2. AG-02 depende de la calidad de los documentos RAG sembrados.
3. No hay pruebas de ejecución de AG-02..AG-06 ni de manejo de fallo del proveedor.

---

## 2. Workflows n8n (3)

Ubicación: `backend/n8n/workflows/`. Webhooks firmados con HMAC-SHA256 (`X-N8N-Signature`) en `backend/middlewares/n8nAuthMiddleware.js`; ejecuciones en `ejecuciones_n8n`.

### WF-01 — Ingesta automática de facturas (8 nodos)

| Campo | Detalle |
|---|---|
| Disparador | IMAP (correo) o webhook `POST /api/webhooks/n8n/facturas` |
| Pasos | Recibir adjunto → extraer texto/XML → llamar AG-01 → crear borrador de compra/gasto → notificar al colaborador → registrar ejecución |
| Endpoint backend | `POST /api/webhooks/n8n/facturas` |
| Problema de negocio | Elimina la captura manual de facturas y reduce errores de digitación |
| Secretos | `API_BASE_URL`, `N8N_WEBHOOK_SECRET`, `N8N_ID_EMPRESA`, `N8N_COLABORADOR_EMAIL` |

### WF-02 — Resumen ejecutivo diario de márgenes (4 nodos)

| Campo | Detalle |
|---|---|
| Disparador | Cron `30 7 * * *` (07:30, zona Costa Rica) |
| Pasos | Sincronizar BCCR compra/venta → ejecutar AG-07 → generar correo → enviar al Administrador |
| Endpoint backend | `POST /api/webhooks/n8n/resumen-ejecutivo` |
| Problema de negocio | Entrega cada mañana un diagnóstico accionable de márgenes y tipo de cambio |
| Secretos | `API_BASE_URL`, `N8N_WEBHOOK_SECRET`, `N8N_ID_EMPRESA`, `N8N_ADMIN_EMAIL`, `RESEND_API_KEY` |

### WF-03 — Gobernanza de datos Ley N.º 8968 (7 nodos)

| Campo | Detalle |
|---|---|
| Disparador | Webhook con `tipo_evento` = `ONBOARDING` o `BAJA` |
| Pasos | Validar firma → ramificar → onboarding: registrar consentimiento con hash SHA-256 / baja: verificar identidad + `confirmacion=ANONIMIZAR` → anonimizar → enviar constancia → registrar |
| Endpoints backend | `POST /api/webhooks/n8n/gobernanza/onboarding`, `POST /api/webhooks/n8n/gobernanza/baja` |
| Problema de negocio | Automatiza el consentimiento informado y la baja con anonimización y evidencia |
| Secretos | `API_BASE_URL`, `N8N_WEBHOOK_SECRET`, `N8N_ID_EMPRESA`, `RESEND_API_KEY` |

**Estado:** los 3 JSON son válidos e importables; no se han probado en una instancia n8n real (`README.md:427`). El flujo directo de baja del frontend no invoca WF-03, por lo que no envía constancia automática.

---

## 3. APIs externas consumidas

| Integración | Servicio | Uso | Timeout | Caché | Manejo de error |
|---|---|---|---|---|---|
| BCCR | `bccrService.js` | Tipo de cambio 317/318 y TBP 423 | 6 s | 5 min FX / 1 h TBP | Fallback real `open.er-api.com`; `SIN_DATOS` sin inventar |
| Hacienda CR | `haciendaService.js` | Validación de contribuyente | 6 s | — | 404/timeout controlado |
| Yahoo Finance | `mercadoService.js` | S&P 500, Nasdaq 100, Dow, oro, petróleo | 8 s (`MARKET_TIMEOUT_MS`) | `MARKET_CACHE_TTL_MS` | `no_disponibles` por símbolo |
| Resend | `emailService.js` | Correos transaccionales | 10 s | — | Fallback a consola solo en desarrollo |
| DeepSeek/OpenAI | `iaModeloService.js` | Agentes IA | 15 s (`IA_TIMEOUT_MS`) | — | Heurística local si falla o no hay clave |
| n8n | `n8nWebhook.routes.js` | Automatizaciones | — | — | HMAC-SHA256 + `timingSafeEqual` |

**Regla:** las claves viven solo en el backend (`.env` del proveedor). El frontend solo conoce `VITE_API_URL`.

---

## 4. Modelo de datos (resumen y diccionario)

**Motor:** MySQL 8, Sequelize con `underscored: true` y `freezeTableName: true`. 30 modelos y 33 migraciones versionadas. Renombres de auditoría en `migrations/20261201000000-renombrar-tablas-auditoria-agentes.js`.

### 4.1 Dominios y tablas

| Dominio | Tablas |
|---|---|
| Identidad y acceso | `empresas`, `roles`, `usuarios`, `usuarios_roles`, `password_reset_tokens`, `solicitudes_registro_cuentas`, `perfiles_faciales` |
| Operación | `categorias_operativas`, `items_catalogo`, `movimientos_inventario`, `composicion_items`, `terceros`, `sucursales`, `turnos_caja` |
| Finanzas | `compras_proveedores`, `detalle_compras`, `ventas`, `detalle_ventas`, `gastos_operativos`, `borradores_factura`, `overrides_cambiarios` |
| Indicadores | `indicadores_economicos`, `politicas_margen_cabys` |
| Alertas e IA | `alertas_anomalias`, `logs_agentes_ia` |
| Integraciones | `ejecuciones_n8n`, `documentos_rag` |
| Gobernanza y auditoría | `consentimientos_legales`, `solicitudes_eliminacion_datos`, `bitacora_auditoria` |

### 4.2 Campos clave y relaciones

| Tabla | Clave primaria | Campos clave | Relaciones |
|---|---|---|---|
| `empresas` | `id_empresa` | `nombre`, `cedula_juridica`, `estado` | 1:N con casi todas las tablas de negocio |
| `usuarios` | `id_usuario` | `id_empresa`, `nombre_completo`, `correo`, `identificacion`, `password_hash`, `estado` | N:M con `roles`; 1:N consentimientos, solicitudes, perfiles |
| `roles` | `id_rol` | `nombre_rol`, `matriz_permisos_json` | N:M con `usuarios` |
| `items_catalogo` | `id_item` | `id_empresa`, `sku`, `nombre`, `stock_actual`, `costo_promedio_ponderado`, `precio_venta_actual` | 1:N movimientos, composición, detalles |
| `compras_proveedores` | `id_compra` | `id_empresa`, `id_tercero`, `fecha_compra`, `total_compra`, `tipo_cambio_aplicado` | 1:N `detalle_compras` |
| `ventas` | `id_venta` | `id_empresa`, `id_tercero`, `fecha_venta`, `total_venta`, `margen_neto_calculado`, `turno_caja` | 1:N `detalle_ventas` |
| `gastos_operativos` | `id_gasto` | `id_empresa`, `id_categoria`, `monto`, `fecha_gasto` | N:1 categoría |
| `indicadores_economicos` | `id_indicador` | `id_empresa`, `fecha_referencia`, `tipo_cambio_compra`, `tipo_cambio_venta`, `fuente` | N:1 empresa |
| `logs_agentes_ia` | `id_log` | `id_empresa`, `id_usuario`, `numero_agente`, `proveedor_modelo`, `tokens_consumidos`, `estado_ejecucion` | N:1 empresa/usuario |
| `bitacora_auditoria` | `id_bitacora` | `id_empresa`, `id_usuario`, `tipo_evento`, `detalle_cambio`, `ocurrido_en` | N:1 empresa/usuario |
| `consentimientos_legales` | `id_consentimiento` | `id_usuario`, `version_terminos`, `version_privacidad`, `hash_probatorio_sha256` | N:1 usuario |
| `solicitudes_eliminacion_datos` | `id_solicitud` | `id_usuario`, `estado`, `datos_anonimizados`, `retencion_legal_contable` | N:1 usuario |
| `perfiles_faciales` | `id_perfil_facial` | `id_usuario`, `descriptor`, `consentimiento_biometrico`, `version_consentimiento` | N:1 usuario |
| `ejecuciones_n8n` | `id_ejecucion` | `id_empresa`, `workflow`, `estado`, `payload_resumen` | N:1 empresa |

### 4.3 Excepciones a 3FN y remediación

| Hallazgo | Ubicación | Impacto | Remediacción propuesta |
|---|---|---|---|
| `ventas.turno_caja` es `STRING(40)` sin FK | `models/venta.js:23`; `migrations/...000017:38-41` | Dependencia redundante, sin integridad | FK a `turnos_caja.id_turno` o tabla puente |
| `items_catalogo.sku` único global | `migrations/...000011` | Colisión entre empresas | Índice único compuesto `(id_empresa, sku)` |
| `borradores_factura.lineas` JSON | `models/borradorFactura.js` | Líneas de detalle en JSON (1FN) | Tabla `detalle_borrador_factura` |
| `roles.matriz_permisos_json` | `migrations/...000002` | Permisos no normalizados | Tablas `permisos` y `roles_permisos` |
| `politicas_margen_cabys.codigo_cabys_familia` + `nombre_familia` | `models/politicaMargenCabys.js` | Duplicación/dependencia transitiva | Catálogo `familias_cabys` |
| `documentos_rag.categoria_doc` string libre | `models/documentoRag.js` | Sin integridad | Catálogo de categorías |
| `alertas_anomalias` con múltiples FK nullable | `migrations/...000020` | Origen polimórfico sin CHECK | CHECK de exclusividad o tabla de origen |
| Totales derivados duplicados | compras/ventas/detalle | Desnormalización intencional | Documentar y validar por triggers/servicio |

---

## 5. Seguridad implementada (evidencia)

| Control | Archivo |
|---|---|
| bcrypt costo 10 | `controllers/authController.js:23`, `usuarioController.js:9`, `solicitudRegistroController.js:18` |
| JWT con issuer/audience/expiración | `authController.js:73-103`; `middlewares/authMiddleware.js` |
| Cookie `HttpOnly` + `SameSite` + `secure` | `authController.js:96-103` |
| CSRF double-submit | `middlewares/csrfMiddleware.js:8-40` |
| RBAC por jerarquía | `middlewares/roleMiddleware.js`; `agenteIaService.js:98-103` |
| Helmet/CORS/HPP/rate limit | `middlewares/securityMiddleware.js:13-86` |
| Cifrado PII AES-256-GCM + HMAC | `utils/fieldCrypto.js`; `migrations/20261202000002-encrypt-pii-fields.js` |
| Pseudonimización antes de LLM | `utils/piiSanitizer.js` |
| HMAC en webhooks n8n | `middlewares/n8nAuthMiddleware.js` |
| Reset de contraseña de un solo uso | `authController.js:368-521` |
| Aislamiento multiempresa | `middlewares/enforceTenantIsolation` + filtros `id_empresa` |

---

## 6. Inventario de pruebas

**Comando único:** `cd backend && npm test` (Jest 30). Resultado actual: **187/187** en 23 suites.

| Grupo | Suites | Cobertura principal |
|---|---|---|
| Seguridad y middleware | `authMiddleware`, `n8nAuthMiddleware`, `csrfMiddleware`, `seguridadTenant`, `security/idorControllers` | RBAC, aislamiento multiempresa/IDOR, CSRF, firma HMAC fail-closed |
| Controladores | `authController.loginFacial`, `authController.logout`, `catalogoController`, `dashboardController`, `healthController`, `solicitudEliminacionDatosController` | Login facial 2FA, revocación de sesión, catálogo, dashboard, salud y baja de datos |
| Servicios de negocio | `financeEngineService`, `simulationService`, `gobernanzaService`, `bccrService`, `haciendaService`, `agenteIaService` | CPP, márgenes, runway, alertas, simulador read-only, gobernanza, FX e IA |
| Agentes y workflows | `ag01Factura`, `agentes`, `wf02Wf03`, `n8n` | Extracción de facturas, catálogo de agentes, workflows y webhook |
| Utilidades | `fieldCrypto`, `handleError` | Cifrado AES-256-GCM, índices ciegos HMAC y mapeo seguro de errores |

**Cobertura actual:** 40,94 % de líneas (Jest `--coverage`), con foco en seguridad, motor financiero y servicios críticos.

**Brechas:** sin pruebas HTTP/e2e (`supertest`), sin login/registro/reset completos, sin ejecución de AG-02..AG-06 ni integraciones externas reales.

**CI:** `.github/workflows/ci.yml` ejecuta lint/build del frontend y `npm test` + carga de app en backend sobre Node 20.

---

## 7. Checklist de entregables

- [x] Repositorio GitHub con CI
- [x] README raíz, backend y frontend
- [x] `.env.example` (backend y frontend)
- [x] 3 workflows n8n exportados
- [x] 8 agentes IA en `services`
- [x] Textos legales (borrador)
- [x] Matriz de cumplimiento (este repositorio)
- [x] Plan de Producción (borrador)
- [ ] Diagrama ER formal (Mermaid/dbdiagram)
- [ ] Diccionario de datos completo por columna
- [ ] Docs de API con ejemplos request/response
- [ ] URLs públicas HTTPS
- [ ] Capturas de pruebas en producción
- [ ] Credenciales de prueba por rol (entrega privada al profesor)
- [ ] Commit de archivos faltantes y árbol limpio
