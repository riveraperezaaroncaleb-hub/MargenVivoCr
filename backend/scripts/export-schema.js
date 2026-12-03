'use strict';

/**
 * Exporta el esquema REAL de la base indicada en DB_NAME a database/schema.sql,
 * usando SHOW CREATE TABLE (fuente de verdad del motor, no una transcripción manual).
 *
 * Uso: DB_NAME=margenvivo_schema_check node scripts/export-schema.js
 */

require('dotenv').config();
const fs = require('fs');
const path = require('path');
const mysql = require('mysql2/promise');

const SALIDA = path.join(__dirname, '..', 'database', 'schema.sql');
const TABLA_MIGRACIONES = 'SequelizeMeta';

async function exportarEsquema() {
  const nombreBd = process.env.DB_NAME;
  if (!nombreBd) {
    throw new Error('DB_NAME es obligatorio para exportar el esquema');
  }

  const conexion = await mysql.createConnection({
    host: process.env.DB_HOST || 'localhost',
    port: Number(process.env.DB_PORT) || 3306,
    user: process.env.DB_USER,
    password: process.env.DB_PASSWORD,
    database: nombreBd,
  });

  try {
    const [filas] = await conexion.query(
      'SELECT table_name AS nombre FROM information_schema.tables WHERE table_schema = ? AND table_type = "BASE TABLE" ORDER BY table_name',
      [nombreBd]
    );
    const tablas = filas.map((f) => f.nombre).filter((n) => n !== TABLA_MIGRACIONES);

    const bloques = [];
    for (const tabla of tablas) {
      const [[creacion]] = await conexion.query(`SHOW CREATE TABLE \`${tabla}\``);
      const sentencia = creacion['Create Table']
        .replace(/^CREATE TABLE/, 'CREATE TABLE IF NOT EXISTS')
        .replace(/ AUTO_INCREMENT=\d+/, '');
      bloques.push(`-- Tabla: ${tabla}\n${sentencia};`);
    }

    const cabecera = [
      '-- ============================================================================',
      '-- Esquema MargenVivo CR (MySQL 8.0, utf8mb4).',
      `-- Generado automáticamente desde la base "${nombreBd}" con scripts/export-schema.js.`,
      '-- Fuente de verdad: migraciones de backend/migrations ejecutadas sobre MySQL 8.',
      '-- No editar a mano: regenerar tras cada migración nueva.',
      '-- ============================================================================',
      '',
      'SET NAMES utf8mb4;',
      'SET FOREIGN_KEY_CHECKS = 0;',
      '',
    ];
    const pie = ['', 'SET FOREIGN_KEY_CHECKS = 1;', ''];

    fs.mkdirSync(path.dirname(SALIDA), { recursive: true });
    fs.writeFileSync(SALIDA, [...cabecera, bloques.join('\n\n'), ...pie].join('\n'), 'utf8');
    console.log(`ESQUEMA_EXPORTADO tablas=${tablas.length} archivo=database/schema.sql`);
  } finally {
    await conexion.end();
  }
}

exportarEsquema().catch((err) => {
  console.error('ERROR_EXPORTACION', err.code || err.message);
  process.exit(1);
});
