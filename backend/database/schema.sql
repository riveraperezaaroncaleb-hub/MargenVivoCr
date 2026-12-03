-- ============================================================================
-- Esquema MargenVivo CR (MySQL 8.0, utf8mb4).
-- Generado automáticamente desde la base "margenvivo_schema_check" con scripts/export-schema.js.
-- Fuente de verdad: migraciones de backend/migrations ejecutadas sobre MySQL 8.
-- No editar a mano: regenerar tras cada migración nueva.
-- ============================================================================

SET NAMES utf8mb4;
SET FOREIGN_KEY_CHECKS = 0;

-- Tabla: alertas_anomalias
CREATE TABLE IF NOT EXISTS `alertas_anomalias` (
  `id_alerta` int NOT NULL AUTO_INCREMENT,
  `id_empresa` int NOT NULL,
  `id_item` int DEFAULT NULL,
  `id_gasto` int DEFAULT NULL,
  `id_venta` int DEFAULT NULL,
  `id_ejecucion_ia` int DEFAULT NULL,
  `tipo_alerta` enum('FUGA','MARGEN','RUNWAY') COLLATE utf8mb4_unicode_ci NOT NULL,
  `severidad` enum('BAJA','MEDIA','ALTA','CRITICA') COLLATE utf8mb4_unicode_ci NOT NULL DEFAULT 'MEDIA',
  `impacto_economico_estimado` decimal(14,2) NOT NULL DEFAULT '0.00',
  `diagnostico_detalle` text COLLATE utf8mb4_unicode_ci NOT NULL,
  `estado` enum('ABIERTA','EN_REVISION','RESUELTA') COLLATE utf8mb4_unicode_ci NOT NULL DEFAULT 'ABIERTA',
  `resuelta_por` int DEFAULT NULL,
  `justificacion_cierre` text COLLATE utf8mb4_unicode_ci,
  `creada_en` datetime NOT NULL,
  `resuelta_en` datetime DEFAULT NULL,
  PRIMARY KEY (`id_alerta`),
  KEY `id_item` (`id_item`),
  KEY `id_gasto` (`id_gasto`),
  KEY `id_venta` (`id_venta`),
  KEY `id_ejecucion_ia` (`id_ejecucion_ia`),
  KEY `resuelta_por` (`resuelta_por`),
  KEY `idx_alertas_empresa_estado` (`id_empresa`,`estado`),
  CONSTRAINT `alertas_anomalias_ibfk_1` FOREIGN KEY (`id_empresa`) REFERENCES `empresas` (`id_empresa`) ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT `alertas_anomalias_ibfk_2` FOREIGN KEY (`id_item`) REFERENCES `items_catalogo` (`id_item`) ON DELETE SET NULL ON UPDATE CASCADE,
  CONSTRAINT `alertas_anomalias_ibfk_3` FOREIGN KEY (`id_gasto`) REFERENCES `gastos_operativos` (`id_gasto`) ON DELETE SET NULL ON UPDATE CASCADE,
  CONSTRAINT `alertas_anomalias_ibfk_4` FOREIGN KEY (`id_venta`) REFERENCES `ventas` (`id_venta`) ON DELETE SET NULL ON UPDATE CASCADE,
  CONSTRAINT `alertas_anomalias_ibfk_5` FOREIGN KEY (`id_ejecucion_ia`) REFERENCES `logs_agentes_ia` (`id_ejecucion`) ON DELETE SET NULL ON UPDATE CASCADE,
  CONSTRAINT `alertas_anomalias_ibfk_6` FOREIGN KEY (`resuelta_por`) REFERENCES `usuarios` (`id_usuario`) ON DELETE SET NULL ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Tabla: bitacora_auditoria
CREATE TABLE IF NOT EXISTS `bitacora_auditoria` (
  `id_evento_acceso` int NOT NULL AUTO_INCREMENT,
  `id_empresa` int DEFAULT NULL,
  `id_usuario` int DEFAULT NULL,
  `tipo_evento` varchar(80) COLLATE utf8mb4_unicode_ci NOT NULL,
  `ip_origen` varchar(45) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `detalle_cambio` json DEFAULT NULL,
  `ocurrido_en` datetime NOT NULL,
  PRIMARY KEY (`id_evento_acceso`),
  KEY `idx_bitacora_empresa` (`id_empresa`),
  KEY `idx_bitacora_usuario` (`id_usuario`),
  KEY `idx_bitacora_evento_fecha` (`tipo_evento`,`ocurrido_en`),
  CONSTRAINT `bitacora_auditoria_ibfk_1` FOREIGN KEY (`id_empresa`) REFERENCES `empresas` (`id_empresa`) ON DELETE SET NULL ON UPDATE CASCADE,
  CONSTRAINT `bitacora_auditoria_ibfk_2` FOREIGN KEY (`id_usuario`) REFERENCES `usuarios` (`id_usuario`) ON DELETE SET NULL ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Tabla: borradores_factura
CREATE TABLE IF NOT EXISTS `borradores_factura` (
  `id_borrador` int NOT NULL AUTO_INCREMENT,
  `id_empresa` int NOT NULL,
  `id_usuario` int DEFAULT NULL,
  `numero_factura` varchar(60) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `emisor` varchar(180) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `identificacion_emisor` varchar(30) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `fecha_emision` date DEFAULT NULL,
  `moneda` enum('CRC','USD') COLLATE utf8mb4_unicode_ci NOT NULL DEFAULT 'CRC',
  `subtotal` decimal(14,2) NOT NULL DEFAULT '0.00',
  `impuestos` decimal(14,2) NOT NULL DEFAULT '0.00',
  `total` decimal(14,2) NOT NULL DEFAULT '0.00',
  `lineas` json NOT NULL,
  `estado` enum('PENDIENTE','APROBADO','RECHAZADO') COLLATE utf8mb4_unicode_ci NOT NULL DEFAULT 'PENDIENTE',
  `origen_archivo` varchar(255) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `diagnostico_ia` text COLLATE utf8mb4_unicode_ci,
  `proveedor_modelo` varchar(80) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `fecha_creacion` datetime NOT NULL,
  PRIMARY KEY (`id_borrador`),
  KEY `id_usuario` (`id_usuario`),
  KEY `idx_borrador_empresa_estado` (`id_empresa`,`estado`),
  CONSTRAINT `borradores_factura_ibfk_1` FOREIGN KEY (`id_empresa`) REFERENCES `empresas` (`id_empresa`) ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT `borradores_factura_ibfk_2` FOREIGN KEY (`id_usuario`) REFERENCES `usuarios` (`id_usuario`) ON DELETE SET NULL ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Tabla: categorias_operativas
CREATE TABLE IF NOT EXISTS `categorias_operativas` (
  `id_categoria` int NOT NULL AUTO_INCREMENT,
  `id_empresa` int NOT NULL,
  `nombre` varchar(120) COLLATE utf8mb4_unicode_ci NOT NULL,
  `tipo` enum('INGRESO','GASTO','INV') COLLATE utf8mb4_unicode_ci NOT NULL,
  `presupuesto_mensual` decimal(14,2) NOT NULL DEFAULT '0.00',
  `umbral_desviacion_pct` decimal(6,2) NOT NULL DEFAULT '15.00',
  PRIMARY KEY (`id_categoria`),
  UNIQUE KEY `uq_categorias_empresa_nombre` (`id_empresa`,`nombre`),
  CONSTRAINT `categorias_operativas_ibfk_1` FOREIGN KEY (`id_empresa`) REFERENCES `empresas` (`id_empresa`) ON DELETE CASCADE ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Tabla: composicion_items
CREATE TABLE IF NOT EXISTS `composicion_items` (
  `id_composicion` int NOT NULL AUTO_INCREMENT,
  `item_padre_id` int NOT NULL,
  `item_insumo_id` int NOT NULL,
  `cantidad_requerida` decimal(14,4) NOT NULL,
  `unidad_medida` varchar(20) COLLATE utf8mb4_unicode_ci NOT NULL,
  PRIMARY KEY (`id_composicion`),
  UNIQUE KEY `uq_composicion_padre_insumo` (`item_padre_id`,`item_insumo_id`),
  KEY `item_insumo_id` (`item_insumo_id`),
  CONSTRAINT `composicion_items_ibfk_1` FOREIGN KEY (`item_padre_id`) REFERENCES `items_catalogo` (`id_item`) ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT `composicion_items_ibfk_2` FOREIGN KEY (`item_insumo_id`) REFERENCES `items_catalogo` (`id_item`) ON DELETE RESTRICT ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Tabla: compras_proveedores
CREATE TABLE IF NOT EXISTS `compras_proveedores` (
  `id_compra` int NOT NULL AUTO_INCREMENT,
  `id_empresa` int NOT NULL,
  `id_proveedor` int NOT NULL,
  `id_usuario` int NOT NULL,
  `numero_factura` varchar(60) COLLATE utf8mb4_unicode_ci NOT NULL,
  `clave_numerica_hacienda` varchar(50) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `fecha_emision` date NOT NULL,
  `moneda` enum('CRC','USD') COLLATE utf8mb4_unicode_ci NOT NULL DEFAULT 'CRC',
  `tipo_cambio_aplicado` decimal(10,4) NOT NULL DEFAULT '1.0000',
  `subtotal` decimal(14,2) NOT NULL,
  `impuestos` decimal(14,2) NOT NULL DEFAULT '0.00',
  `total_compra` decimal(14,2) NOT NULL,
  `origen_registro` enum('XML','IA','MANUAL') COLLATE utf8mb4_unicode_ci NOT NULL DEFAULT 'MANUAL',
  `url_respaldo_archivo` varchar(255) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  PRIMARY KEY (`id_compra`),
  KEY `id_proveedor` (`id_proveedor`),
  KEY `id_usuario` (`id_usuario`),
  KEY `idx_compras_empresa_fecha` (`id_empresa`,`fecha_emision`),
  CONSTRAINT `compras_proveedores_ibfk_1` FOREIGN KEY (`id_empresa`) REFERENCES `empresas` (`id_empresa`) ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT `compras_proveedores_ibfk_2` FOREIGN KEY (`id_proveedor`) REFERENCES `terceros` (`id_tercero`) ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT `compras_proveedores_ibfk_3` FOREIGN KEY (`id_usuario`) REFERENCES `usuarios` (`id_usuario`) ON DELETE RESTRICT ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Tabla: consentimientos_legales
CREATE TABLE IF NOT EXISTS `consentimientos_legales` (
  `id_consentimiento` int NOT NULL AUTO_INCREMENT,
  `id_usuario` int NOT NULL,
  `version_terminos` varchar(30) COLLATE utf8mb4_unicode_ci NOT NULL,
  `version_privacidad` varchar(30) COLLATE utf8mb4_unicode_ci NOT NULL,
  `acepto_terminos` tinyint(1) NOT NULL,
  `acepto_privacidad` tinyint(1) NOT NULL,
  `hash_probatorio_sha256` varchar(64) COLLATE utf8mb4_unicode_ci NOT NULL,
  `ip_registro` varchar(45) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `fecha_aceptacion` datetime NOT NULL,
  PRIMARY KEY (`id_consentimiento`),
  KEY `idx_consentimientos_usuario` (`id_usuario`),
  CONSTRAINT `consentimientos_legales_ibfk_1` FOREIGN KEY (`id_usuario`) REFERENCES `usuarios` (`id_usuario`) ON DELETE CASCADE ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Tabla: detalle_compras
CREATE TABLE IF NOT EXISTS `detalle_compras` (
  `id_detalle_compra` int NOT NULL AUTO_INCREMENT,
  `id_compra` int NOT NULL,
  `id_item` int NOT NULL,
  `cantidad` decimal(14,4) NOT NULL,
  `costo_unitario_compra` decimal(14,4) NOT NULL,
  `subtotal_linea` decimal(14,2) NOT NULL,
  PRIMARY KEY (`id_detalle_compra`),
  KEY `id_item` (`id_item`),
  KEY `idx_det_compra` (`id_compra`),
  CONSTRAINT `detalle_compras_ibfk_1` FOREIGN KEY (`id_compra`) REFERENCES `compras_proveedores` (`id_compra`) ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT `detalle_compras_ibfk_2` FOREIGN KEY (`id_item`) REFERENCES `items_catalogo` (`id_item`) ON DELETE RESTRICT ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Tabla: detalle_ventas
CREATE TABLE IF NOT EXISTS `detalle_ventas` (
  `id_detalle_venta` int NOT NULL AUTO_INCREMENT,
  `id_venta` int NOT NULL,
  `id_item` int NOT NULL,
  `cantidad` decimal(14,4) NOT NULL,
  `precio_unitario` decimal(14,4) NOT NULL,
  `costo_unitario_momento` decimal(14,4) NOT NULL,
  `subtotal_linea` decimal(14,2) NOT NULL,
  `margen_linea` decimal(14,2) NOT NULL,
  PRIMARY KEY (`id_detalle_venta`),
  KEY `id_item` (`id_item`),
  KEY `idx_det_venta` (`id_venta`),
  CONSTRAINT `detalle_ventas_ibfk_1` FOREIGN KEY (`id_venta`) REFERENCES `ventas` (`id_venta`) ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT `detalle_ventas_ibfk_2` FOREIGN KEY (`id_item`) REFERENCES `items_catalogo` (`id_item`) ON DELETE RESTRICT ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Tabla: documentos_rag
CREATE TABLE IF NOT EXISTS `documentos_rag` (
  `id_documento` int NOT NULL AUTO_INCREMENT,
  `id_empresa` int NOT NULL,
  `titulo` varchar(180) COLLATE utf8mb4_unicode_ci NOT NULL,
  `categoria_doc` varchar(80) COLLATE utf8mb4_unicode_ci NOT NULL,
  `rol_minimo_acceso` enum('Administrador','Colaborador','Auditor','Cliente') COLLATE utf8mb4_unicode_ci NOT NULL DEFAULT 'Colaborador',
  `contenido_texto` longtext COLLATE utf8mb4_unicode_ci NOT NULL,
  `fuente_referencia` varchar(255) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `activo` tinyint(1) NOT NULL DEFAULT '1',
  `creado_en` datetime NOT NULL,
  PRIMARY KEY (`id_documento`),
  KEY `idx_doc_rag_empresa_cat` (`id_empresa`,`categoria_doc`),
  CONSTRAINT `documentos_rag_ibfk_1` FOREIGN KEY (`id_empresa`) REFERENCES `empresas` (`id_empresa`) ON DELETE CASCADE ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Tabla: ejecuciones_n8n
CREATE TABLE IF NOT EXISTS `ejecuciones_n8n` (
  `id_ejecucion_n8n` int NOT NULL AUTO_INCREMENT,
  `id_empresa` int NOT NULL,
  `workflow_codigo` enum('WF-01','WF-02','WF-03') COLLATE utf8mb4_unicode_ci NOT NULL,
  `nombre_workflow` varchar(120) COLLATE utf8mb4_unicode_ci NOT NULL,
  `disparador` varchar(80) COLLATE utf8mb4_unicode_ci NOT NULL,
  `estado` enum('EXITOSO','FALLIDO') COLLATE utf8mb4_unicode_ci NOT NULL,
  `latencia_ms` int NOT NULL DEFAULT '0',
  `resumen_resultado` text COLLATE utf8mb4_unicode_ci,
  `ejecutada_en` datetime NOT NULL,
  PRIMARY KEY (`id_ejecucion_n8n`),
  KEY `idx_n8n_empresa_wf_fecha` (`id_empresa`,`workflow_codigo`,`ejecutada_en`),
  CONSTRAINT `ejecuciones_n8n_ibfk_1` FOREIGN KEY (`id_empresa`) REFERENCES `empresas` (`id_empresa`) ON DELETE CASCADE ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Tabla: empresas
CREATE TABLE IF NOT EXISTS `empresas` (
  `id_empresa` int NOT NULL AUTO_INCREMENT,
  `cedula_juridica` varchar(512) COLLATE utf8mb4_unicode_ci NOT NULL,
  `razon_social` varchar(512) COLLATE utf8mb4_unicode_ci NOT NULL,
  `nombre_comercial` varchar(512) COLLATE utf8mb4_unicode_ci NOT NULL,
  `rubro_negocio` varchar(512) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `regimen_tributario_dgt` enum('TRADICIONAL','SIMPLIFICADO','EXENTO') COLLATE utf8mb4_unicode_ci NOT NULL DEFAULT 'TRADICIONAL',
  `moneda_base` enum('CRC','USD') COLLATE utf8mb4_unicode_ci NOT NULL DEFAULT 'CRC',
  `umbral_alerta_margen` decimal(6,2) NOT NULL DEFAULT '15.00',
  `dias_cobertura_minima` int NOT NULL DEFAULT '15',
  `estado` enum('ACTIVA','INACTIVA','SUSPENDIDA') COLLATE utf8mb4_unicode_ci NOT NULL DEFAULT 'ACTIVA',
  `creado_en` datetime NOT NULL,
  `cedula_juridica_hash` varchar(64) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  PRIMARY KEY (`id_empresa`),
  UNIQUE KEY `cedula_juridica` (`cedula_juridica`),
  UNIQUE KEY `uq_empresas_cedula_hash` (`cedula_juridica_hash`),
  KEY `idx_empresas_estado` (`estado`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Tabla: gastos_operativos
CREATE TABLE IF NOT EXISTS `gastos_operativos` (
  `id_gasto` int NOT NULL AUTO_INCREMENT,
  `id_empresa` int NOT NULL,
  `id_categoria` int NOT NULL,
  `id_proveedor` int DEFAULT NULL,
  `id_usuario` int NOT NULL,
  `descripcion` varchar(255) COLLATE utf8mb4_unicode_ci NOT NULL,
  `monto` decimal(14,2) NOT NULL,
  `moneda` enum('CRC','USD') COLLATE utf8mb4_unicode_ci NOT NULL DEFAULT 'CRC',
  `fecha_gasto` date NOT NULL,
  `es_recurrente` tinyint(1) NOT NULL DEFAULT '0',
  `estado_reconciliacion` enum('PENDIENTE','CONCILIADO','OBSERVADO') COLLATE utf8mb4_unicode_ci NOT NULL DEFAULT 'PENDIENTE',
  `url_respaldo_archivo` varchar(255) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  PRIMARY KEY (`id_gasto`),
  KEY `id_categoria` (`id_categoria`),
  KEY `id_proveedor` (`id_proveedor`),
  KEY `id_usuario` (`id_usuario`),
  KEY `idx_gastos_empresa_fecha` (`id_empresa`,`fecha_gasto`),
  CONSTRAINT `gastos_operativos_ibfk_1` FOREIGN KEY (`id_empresa`) REFERENCES `empresas` (`id_empresa`) ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT `gastos_operativos_ibfk_2` FOREIGN KEY (`id_categoria`) REFERENCES `categorias_operativas` (`id_categoria`) ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT `gastos_operativos_ibfk_3` FOREIGN KEY (`id_proveedor`) REFERENCES `terceros` (`id_tercero`) ON DELETE SET NULL ON UPDATE CASCADE,
  CONSTRAINT `gastos_operativos_ibfk_4` FOREIGN KEY (`id_usuario`) REFERENCES `usuarios` (`id_usuario`) ON DELETE RESTRICT ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Tabla: indicadores_economicos
CREATE TABLE IF NOT EXISTS `indicadores_economicos` (
  `id_indicador` int NOT NULL AUTO_INCREMENT,
  `id_empresa` int DEFAULT NULL,
  `fuente` varchar(60) COLLATE utf8mb4_unicode_ci NOT NULL DEFAULT 'BCCR',
  `fecha_referencia` date NOT NULL,
  `tipo_cambio_compra` decimal(10,4) NOT NULL,
  `tipo_cambio_venta` decimal(10,4) NOT NULL,
  `es_override_manual` tinyint(1) NOT NULL DEFAULT '0',
  `id_usuario_override` int DEFAULT NULL,
  `justificacion_override` varchar(255) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `estado_sincronizacion` enum('SINCRONIZADO','MANUAL','ERROR') COLLATE utf8mb4_unicode_ci NOT NULL DEFAULT 'SINCRONIZADO',
  `consultado_en` datetime NOT NULL,
  PRIMARY KEY (`id_indicador`),
  UNIQUE KEY `uq_indicadores_empresa_fecha` (`id_empresa`,`fecha_referencia`),
  KEY `id_usuario_override` (`id_usuario_override`),
  KEY `idx_indicadores_empresa` (`id_empresa`),
  CONSTRAINT `indicadores_economicos_ibfk_1` FOREIGN KEY (`id_empresa`) REFERENCES `empresas` (`id_empresa`) ON DELETE SET NULL ON UPDATE CASCADE,
  CONSTRAINT `indicadores_economicos_ibfk_2` FOREIGN KEY (`id_usuario_override`) REFERENCES `usuarios` (`id_usuario`) ON DELETE SET NULL ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Tabla: items_catalogo
CREATE TABLE IF NOT EXISTS `items_catalogo` (
  `id_item` int NOT NULL AUTO_INCREMENT,
  `id_empresa` int NOT NULL,
  `id_categoria` int NOT NULL,
  `sku` varchar(60) COLLATE utf8mb4_unicode_ci NOT NULL,
  `codigo_cabys` varchar(13) COLLATE utf8mb4_unicode_ci NOT NULL,
  `nombre` varchar(150) COLLATE utf8mb4_unicode_ci NOT NULL,
  `tipo_item` enum('PRODUCTO','INSUMO','SERVICIO') COLLATE utf8mb4_unicode_ci NOT NULL DEFAULT 'PRODUCTO',
  `unidad_medida` varchar(20) COLLATE utf8mb4_unicode_ci NOT NULL DEFAULT 'Unid',
  `precio_venta_actual` decimal(14,4) NOT NULL DEFAULT '0.0000',
  `costo_promedio_ponderado` decimal(14,4) NOT NULL DEFAULT '0.0000',
  `stock_actual` decimal(14,4) NOT NULL DEFAULT '0.0000',
  `stock_minimo` decimal(14,4) NOT NULL DEFAULT '0.0000',
  `dias_cobertura_estimados` int NOT NULL DEFAULT '0',
  `activo` tinyint(1) NOT NULL DEFAULT '1',
  PRIMARY KEY (`id_item`),
  UNIQUE KEY `sku` (`sku`),
  KEY `id_categoria` (`id_categoria`),
  KEY `idx_items_empresa` (`id_empresa`),
  KEY `idx_items_cabys` (`codigo_cabys`),
  CONSTRAINT `items_catalogo_ibfk_1` FOREIGN KEY (`id_empresa`) REFERENCES `empresas` (`id_empresa`) ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT `items_catalogo_ibfk_2` FOREIGN KEY (`id_categoria`) REFERENCES `categorias_operativas` (`id_categoria`) ON DELETE RESTRICT ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Tabla: logs_agentes_ia
CREATE TABLE IF NOT EXISTS `logs_agentes_ia` (
  `id_ejecucion` int NOT NULL AUTO_INCREMENT,
  `id_empresa` int NOT NULL,
  `id_usuario` int DEFAULT NULL,
  `numero_agente` int NOT NULL,
  `nombre_agente` varchar(100) COLLATE utf8mb4_unicode_ci NOT NULL,
  `proveedor_modelo` varchar(80) COLLATE utf8mb4_unicode_ci NOT NULL,
  `resumen_entrada` text COLLATE utf8mb4_unicode_ci,
  `resumen_salida` text COLLATE utf8mb4_unicode_ci,
  `tokens_consumidos` int NOT NULL DEFAULT '0',
  `estado_ejecucion` enum('EXITOSA','FALLIDA','PARCIAL') COLLATE utf8mb4_unicode_ci NOT NULL DEFAULT 'EXITOSA',
  `ejecutada_en` datetime NOT NULL,
  PRIMARY KEY (`id_ejecucion`),
  KEY `id_usuario` (`id_usuario`),
  KEY `idx_ia_empresa_fecha` (`id_empresa`,`ejecutada_en`),
  CONSTRAINT `logs_agentes_ia_ibfk_1` FOREIGN KEY (`id_empresa`) REFERENCES `empresas` (`id_empresa`) ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT `logs_agentes_ia_ibfk_2` FOREIGN KEY (`id_usuario`) REFERENCES `usuarios` (`id_usuario`) ON DELETE SET NULL ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Tabla: movimientos_inventario
CREATE TABLE IF NOT EXISTS `movimientos_inventario` (
  `id_movimiento` int NOT NULL AUTO_INCREMENT,
  `id_item` int NOT NULL,
  `id_usuario` int NOT NULL,
  `tipo_movimiento` enum('ENTRADA','SALIDA','AJUSTE') COLLATE utf8mb4_unicode_ci NOT NULL,
  `cantidad` decimal(14,4) NOT NULL,
  `stock_anterior` decimal(14,4) NOT NULL,
  `stock_resultante` decimal(14,4) NOT NULL,
  `costo_unitario_historico` decimal(14,4) NOT NULL,
  `motivo_auditoria` varchar(255) COLLATE utf8mb4_unicode_ci NOT NULL,
  `fecha_movimiento` datetime NOT NULL,
  PRIMARY KEY (`id_movimiento`),
  KEY `id_usuario` (`id_usuario`),
  KEY `idx_mov_item_fecha` (`id_item`,`fecha_movimiento`),
  CONSTRAINT `movimientos_inventario_ibfk_1` FOREIGN KEY (`id_item`) REFERENCES `items_catalogo` (`id_item`) ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT `movimientos_inventario_ibfk_2` FOREIGN KEY (`id_usuario`) REFERENCES `usuarios` (`id_usuario`) ON DELETE RESTRICT ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Tabla: overrides_cambiarios
CREATE TABLE IF NOT EXISTS `overrides_cambiarios` (
  `id_override` int NOT NULL AUTO_INCREMENT,
  `id_indicador` int NOT NULL,
  `id_empresa` int NOT NULL,
  `id_usuario` int NOT NULL,
  `tc_oficial_venta` decimal(10,4) NOT NULL,
  `tc_override_venta` decimal(10,4) NOT NULL,
  `diferencial_crc` decimal(10,4) NOT NULL,
  `motivo` varchar(255) COLLATE utf8mb4_unicode_ci NOT NULL,
  `url_respaldo` varchar(255) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `hash_sha256` varchar(64) COLLATE utf8mb4_unicode_ci NOT NULL,
  `creado_en` datetime NOT NULL,
  PRIMARY KEY (`id_override`),
  KEY `id_indicador` (`id_indicador`),
  KEY `id_usuario` (`id_usuario`),
  KEY `idx_overrides_empresa_fecha` (`id_empresa`,`creado_en`),
  CONSTRAINT `overrides_cambiarios_ibfk_1` FOREIGN KEY (`id_indicador`) REFERENCES `indicadores_economicos` (`id_indicador`) ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT `overrides_cambiarios_ibfk_2` FOREIGN KEY (`id_empresa`) REFERENCES `empresas` (`id_empresa`) ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT `overrides_cambiarios_ibfk_3` FOREIGN KEY (`id_usuario`) REFERENCES `usuarios` (`id_usuario`) ON DELETE RESTRICT ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Tabla: password_reset_tokens
CREATE TABLE IF NOT EXISTS `password_reset_tokens` (
  `id_token` int NOT NULL AUTO_INCREMENT,
  `id_usuario` int NOT NULL,
  `token_hash` varchar(64) COLLATE utf8mb4_unicode_ci NOT NULL,
  `expira_en` datetime NOT NULL,
  `usado_en` datetime DEFAULT NULL,
  `ip_solicitud` varchar(45) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `creado_en` datetime NOT NULL,
  PRIMARY KEY (`id_token`),
  UNIQUE KEY `token_hash` (`token_hash`),
  KEY `idx_password_reset_usuario` (`id_usuario`),
  KEY `idx_password_reset_expira` (`expira_en`),
  CONSTRAINT `password_reset_tokens_ibfk_1` FOREIGN KEY (`id_usuario`) REFERENCES `usuarios` (`id_usuario`) ON DELETE CASCADE ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Tabla: perfiles_faciales
CREATE TABLE IF NOT EXISTS `perfiles_faciales` (
  `id_perfil_facial` int NOT NULL AUTO_INCREMENT,
  `id_empresa` int NOT NULL,
  `id_usuario` int DEFAULT NULL,
  `nombre` varchar(512) COLLATE utf8mb4_unicode_ci NOT NULL,
  `descriptor` json NOT NULL,
  `consentimiento_biometrico` tinyint(1) NOT NULL DEFAULT '0',
  `version_consentimiento` varchar(30) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `creado_en` datetime NOT NULL,
  `actualizado_en` datetime DEFAULT NULL,
  PRIMARY KEY (`id_perfil_facial`),
  KEY `idx_perfiles_faciales_empresa` (`id_empresa`),
  KEY `idx_perfiles_faciales_usuario` (`id_usuario`),
  CONSTRAINT `perfiles_faciales_ibfk_1` FOREIGN KEY (`id_empresa`) REFERENCES `empresas` (`id_empresa`) ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT `perfiles_faciales_ibfk_2` FOREIGN KEY (`id_usuario`) REFERENCES `usuarios` (`id_usuario`) ON DELETE SET NULL ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Tabla: politicas_margen_cabys
CREATE TABLE IF NOT EXISTS `politicas_margen_cabys` (
  `id_politica` int NOT NULL AUTO_INCREMENT,
  `id_empresa` int NOT NULL,
  `codigo_cabys_familia` varchar(13) COLLATE utf8mb4_unicode_ci NOT NULL,
  `nombre_familia` varchar(150) COLLATE utf8mb4_unicode_ci NOT NULL,
  `margen_minimo_pct` decimal(6,2) NOT NULL,
  `margen_objetivo_pct` decimal(6,2) NOT NULL,
  `dias_runway_minimo` int NOT NULL DEFAULT '15',
  `activo` tinyint(1) NOT NULL DEFAULT '1',
  PRIMARY KEY (`id_politica`),
  UNIQUE KEY `uq_politicas_empresa_cabys` (`id_empresa`,`codigo_cabys_familia`),
  CONSTRAINT `politicas_margen_cabys_ibfk_1` FOREIGN KEY (`id_empresa`) REFERENCES `empresas` (`id_empresa`) ON DELETE CASCADE ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Tabla: roles
CREATE TABLE IF NOT EXISTS `roles` (
  `id_rol` int NOT NULL AUTO_INCREMENT,
  `nombre_rol` enum('Administrador','Colaborador','Auditor','Cliente') COLLATE utf8mb4_unicode_ci NOT NULL,
  `descripcion` varchar(255) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `nivel_acceso` int NOT NULL DEFAULT '1',
  `matriz_permisos_json` json NOT NULL,
  `es_rol_operativo` tinyint(1) NOT NULL DEFAULT '1',
  PRIMARY KEY (`id_rol`),
  UNIQUE KEY `nombre_rol` (`nombre_rol`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Tabla: sequelizemeta
CREATE TABLE IF NOT EXISTS `sequelizemeta` (
  `name` varchar(255) COLLATE utf8mb3_unicode_ci NOT NULL,
  PRIMARY KEY (`name`),
  UNIQUE KEY `name` (`name`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb3 COLLATE=utf8mb3_unicode_ci;

-- Tabla: solicitudes_eliminacion_datos
CREATE TABLE IF NOT EXISTS `solicitudes_eliminacion_datos` (
  `id_solicitud` int NOT NULL AUTO_INCREMENT,
  `id_usuario` int NOT NULL,
  `motivo` text COLLATE utf8mb4_unicode_ci NOT NULL,
  `estado` enum('PENDIENTE','EN_REVISION','COMPLETADA','RECHAZADA') COLLATE utf8mb4_unicode_ci NOT NULL DEFAULT 'PENDIENTE',
  `datos_anonimizados` tinyint(1) NOT NULL DEFAULT '0',
  `retencion_legal_contable` varchar(255) COLLATE utf8mb4_unicode_ci NOT NULL DEFAULT 'Retención fiscal y contable obligatoria por 5 años según normativa DGT/CR',
  `fecha_solicitud` datetime NOT NULL,
  `fecha_resolucion` datetime DEFAULT NULL,
  PRIMARY KEY (`id_solicitud`),
  KEY `idx_solicitudes_usuario` (`id_usuario`),
  KEY `idx_solicitudes_estado` (`estado`),
  CONSTRAINT `solicitudes_eliminacion_datos_ibfk_1` FOREIGN KEY (`id_usuario`) REFERENCES `usuarios` (`id_usuario`) ON DELETE RESTRICT ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Tabla: solicitudes_registro_cuentas
CREATE TABLE IF NOT EXISTS `solicitudes_registro_cuentas` (
  `id_solicitud` int NOT NULL AUTO_INCREMENT,
  `id_empresa` int NOT NULL,
  `nombre_completo` varchar(512) COLLATE utf8mb4_unicode_ci NOT NULL,
  `correo` varchar(512) COLLATE utf8mb4_unicode_ci NOT NULL,
  `identificacion` varchar(512) COLLATE utf8mb4_unicode_ci NOT NULL,
  `departamento_area` varchar(512) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `rol_solicitado` enum('Colaborador','Auditor','Cliente') COLLATE utf8mb4_unicode_ci NOT NULL DEFAULT 'Cliente',
  `password_hash` varchar(255) COLLATE utf8mb4_unicode_ci NOT NULL,
  `acepto_terminos` tinyint(1) NOT NULL,
  `acepto_privacidad` tinyint(1) NOT NULL,
  `ip_registro` varchar(45) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `estado` enum('PENDIENTE','APROBADA','RECHAZADA') COLLATE utf8mb4_unicode_ci NOT NULL DEFAULT 'PENDIENTE',
  `revisado_por` int DEFAULT NULL,
  `motivo_rechazo` varchar(512) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `creado_en` datetime NOT NULL,
  `resuelto_en` datetime DEFAULT NULL,
  `correo_hash` varchar(64) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  PRIMARY KEY (`id_solicitud`),
  KEY `revisado_por` (`revisado_por`),
  KEY `idx_sol_reg_empresa_estado` (`id_empresa`,`estado`),
  KEY `idx_sol_reg_correo` (`correo`),
  KEY `idx_sol_reg_correo_hash` (`correo_hash`),
  CONSTRAINT `solicitudes_registro_cuentas_ibfk_1` FOREIGN KEY (`id_empresa`) REFERENCES `empresas` (`id_empresa`) ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT `solicitudes_registro_cuentas_ibfk_2` FOREIGN KEY (`revisado_por`) REFERENCES `usuarios` (`id_usuario`) ON DELETE SET NULL ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Tabla: sucursales
CREATE TABLE IF NOT EXISTS `sucursales` (
  `id_sucursal` int NOT NULL AUTO_INCREMENT,
  `id_empresa` int NOT NULL,
  `codigo_sucursal` varchar(30) COLLATE utf8mb4_unicode_ci NOT NULL,
  `nombre` varchar(120) COLLATE utf8mb4_unicode_ci NOT NULL,
  `ubicacion` varchar(255) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `activa` tinyint(1) NOT NULL DEFAULT '1',
  PRIMARY KEY (`id_sucursal`),
  UNIQUE KEY `uq_sucursales_empresa_codigo` (`id_empresa`,`codigo_sucursal`),
  CONSTRAINT `sucursales_ibfk_1` FOREIGN KEY (`id_empresa`) REFERENCES `empresas` (`id_empresa`) ON DELETE CASCADE ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Tabla: terceros
CREATE TABLE IF NOT EXISTS `terceros` (
  `id_tercero` int NOT NULL AUTO_INCREMENT,
  `id_empresa` int NOT NULL,
  `tipo_tercero` enum('CLIENTE','PROVEEDOR') COLLATE utf8mb4_unicode_ci NOT NULL,
  `identificacion` varchar(512) COLLATE utf8mb4_unicode_ci NOT NULL,
  `nombre_legal` varchar(512) COLLATE utf8mb4_unicode_ci NOT NULL,
  `actividad_hacienda` varchar(512) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `estado_tributario` varchar(512) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `correo` varchar(512) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `telefono` varchar(512) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `validado_hacienda` tinyint(1) NOT NULL DEFAULT '0',
  `ultima_consulta_atv` datetime DEFAULT NULL,
  `identificacion_hash` varchar(64) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  PRIMARY KEY (`id_tercero`),
  UNIQUE KEY `uq_terceros_empresa_tipo_id` (`id_empresa`,`tipo_tercero`,`identificacion`),
  UNIQUE KEY `uq_terceros_empresa_tipo_ident_hash` (`id_empresa`,`tipo_tercero`,`identificacion_hash`),
  CONSTRAINT `terceros_ibfk_1` FOREIGN KEY (`id_empresa`) REFERENCES `empresas` (`id_empresa`) ON DELETE CASCADE ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Tabla: turnos_caja
CREATE TABLE IF NOT EXISTS `turnos_caja` (
  `id_turno` int NOT NULL AUTO_INCREMENT,
  `id_empresa` int NOT NULL,
  `id_sucursal` int NOT NULL,
  `id_usuario` int NOT NULL,
  `fecha_apertura` datetime NOT NULL,
  `fecha_cierre` datetime DEFAULT NULL,
  `monto_apertura_crc` decimal(14,2) NOT NULL DEFAULT '0.00',
  `monto_cierre_crc` decimal(14,2) DEFAULT NULL,
  `estado` enum('ABIERTA','CERRADA') COLLATE utf8mb4_unicode_ci NOT NULL DEFAULT 'ABIERTA',
  PRIMARY KEY (`id_turno`),
  KEY `id_sucursal` (`id_sucursal`),
  KEY `id_usuario` (`id_usuario`),
  KEY `idx_turnos_empresa_sucursal_estado` (`id_empresa`,`id_sucursal`,`estado`),
  CONSTRAINT `turnos_caja_ibfk_1` FOREIGN KEY (`id_empresa`) REFERENCES `empresas` (`id_empresa`) ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT `turnos_caja_ibfk_2` FOREIGN KEY (`id_sucursal`) REFERENCES `sucursales` (`id_sucursal`) ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT `turnos_caja_ibfk_3` FOREIGN KEY (`id_usuario`) REFERENCES `usuarios` (`id_usuario`) ON DELETE RESTRICT ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Tabla: usuarios
CREATE TABLE IF NOT EXISTS `usuarios` (
  `id_usuario` int NOT NULL AUTO_INCREMENT,
  `id_empresa` int NOT NULL,
  `nombre_completo` varchar(512) COLLATE utf8mb4_unicode_ci NOT NULL,
  `correo` varchar(512) COLLATE utf8mb4_unicode_ci NOT NULL,
  `password_hash` varchar(255) COLLATE utf8mb4_unicode_ci NOT NULL,
  `identificacion` varchar(512) COLLATE utf8mb4_unicode_ci NOT NULL,
  `estado` enum('ACTIVO','INACTIVO','BLOQUEADO','ANONIMIZADO') COLLATE utf8mb4_unicode_ci NOT NULL DEFAULT 'ACTIVO',
  `ultimo_acceso` datetime DEFAULT NULL,
  `creado_en` datetime NOT NULL,
  `departamento_area` varchar(512) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `correo_hash` varchar(64) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  PRIMARY KEY (`id_usuario`),
  UNIQUE KEY `correo` (`correo`),
  UNIQUE KEY `uq_usuarios_correo_hash` (`correo_hash`),
  KEY `idx_usuarios_empresa` (`id_empresa`),
  KEY `idx_usuarios_estado` (`estado`),
  CONSTRAINT `usuarios_ibfk_1` FOREIGN KEY (`id_empresa`) REFERENCES `empresas` (`id_empresa`) ON DELETE RESTRICT ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Tabla: usuarios_roles
CREATE TABLE IF NOT EXISTS `usuarios_roles` (
  `id_usuario_rol` int NOT NULL AUTO_INCREMENT,
  `id_usuario` int NOT NULL,
  `id_rol` int NOT NULL,
  `asignado_por_usuario` int DEFAULT NULL,
  `asignado_en` datetime NOT NULL,
  PRIMARY KEY (`id_usuario_rol`),
  UNIQUE KEY `uq_usuarios_roles` (`id_usuario`,`id_rol`),
  KEY `id_rol` (`id_rol`),
  KEY `asignado_por_usuario` (`asignado_por_usuario`),
  CONSTRAINT `usuarios_roles_ibfk_1` FOREIGN KEY (`id_usuario`) REFERENCES `usuarios` (`id_usuario`) ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT `usuarios_roles_ibfk_2` FOREIGN KEY (`id_rol`) REFERENCES `roles` (`id_rol`) ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT `usuarios_roles_ibfk_3` FOREIGN KEY (`asignado_por_usuario`) REFERENCES `usuarios` (`id_usuario`) ON DELETE SET NULL ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Tabla: ventas
CREATE TABLE IF NOT EXISTS `ventas` (
  `id_venta` int NOT NULL AUTO_INCREMENT,
  `id_empresa` int NOT NULL,
  `id_cliente` int DEFAULT NULL,
  `id_usuario` int NOT NULL,
  `numero_comprobante` varchar(60) COLLATE utf8mb4_unicode_ci NOT NULL,
  `turno_caja` varchar(40) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `fecha_venta` datetime NOT NULL,
  `moneda` enum('CRC','USD') COLLATE utf8mb4_unicode_ci NOT NULL DEFAULT 'CRC',
  `tipo_cambio_aplicado` decimal(10,4) NOT NULL DEFAULT '1.0000',
  `subtotal` decimal(14,2) NOT NULL,
  `descuento_aplicado_pct` decimal(6,2) NOT NULL DEFAULT '0.00',
  `impuestos` decimal(14,2) NOT NULL DEFAULT '0.00',
  `total_venta` decimal(14,2) NOT NULL,
  `costo_total_operativo` decimal(14,2) NOT NULL DEFAULT '0.00',
  `margen_neto_calculado` decimal(14,2) NOT NULL DEFAULT '0.00',
  `porcentaje_margen` decimal(6,2) NOT NULL DEFAULT '0.00',
  PRIMARY KEY (`id_venta`),
  KEY `id_cliente` (`id_cliente`),
  KEY `id_usuario` (`id_usuario`),
  KEY `idx_ventas_empresa_fecha` (`id_empresa`,`fecha_venta`),
  CONSTRAINT `ventas_ibfk_1` FOREIGN KEY (`id_empresa`) REFERENCES `empresas` (`id_empresa`) ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT `ventas_ibfk_2` FOREIGN KEY (`id_cliente`) REFERENCES `terceros` (`id_tercero`) ON DELETE SET NULL ON UPDATE CASCADE,
  CONSTRAINT `ventas_ibfk_3` FOREIGN KEY (`id_usuario`) REFERENCES `usuarios` (`id_usuario`) ON DELETE RESTRICT ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

SET FOREIGN_KEY_CHECKS = 1;
