'use strict';

const fs = require('fs');
const path = require('path');
const { Op } = require('sequelize');
const { Empresa, Rol } = require('../models');
const { consultarModelo } = require('./agents/shared/iaModeloService');

function inicioUltimoDia(fecha = new Date()) {
  return new Date(fecha.getTime() - 24 * 60 * 60 * 1000);
}

function formatearFecha(fecha) {
  return new Date(fecha).toISOString().replace('T', ' ').slice(0, 19) + ' UTC';
}

async function obtenerRoles() {
  const roles = await Rol.findAll({
    attributes: ['nombre_rol', 'descripcion', 'nivel_acceso'],
    order: [['nivel_acceso', 'DESC']],
  });
  if (roles.length) {
    return roles.map((r) => ({
      nombre: r.nombre_rol,
      descripcion: r.descripcion || '',
      nivel_acceso: r.nivel_acceso,
    }));
  }
  return [
    { nombre: 'Administrador', descripcion: 'Acceso total operativo', nivel_acceso: 100 },
    { nombre: 'Colaborador', descripcion: 'Operacion diaria', nivel_acceso: 50 },
    { nombre: 'Auditor', descripcion: 'Lectura y auditoria', nivel_acceso: 40 },
    { nombre: 'Cliente', descripcion: 'Acceso limitado', nivel_acceso: 10 },
  ];
}

async function obtenerEmpresasUltimoDia(desde) {
  return Empresa.findAll({
    where: { creado_en: { [Op.gte]: desde } },
    order: [['creado_en', 'DESC']],
  });
}

function serializarEmpresa(empresa) {
  return {
    id_empresa: empresa.id_empresa,
    cedula_juridica: empresa.cedula_juridica,
    razon_social: empresa.razon_social,
    nombre_comercial: empresa.nombre_comercial,
    rubro_negocio: empresa.rubro_negocio,
    regimen_tributario_dgt: empresa.regimen_tributario_dgt,
    moneda_base: empresa.moneda_base,
    estado: empresa.estado,
    creado_en: formatearFecha(empresa.creado_en),
  };
}

function construirReporteBase({ generadoEn, desde, empresas, roles, seccionesPorRol, proveedor, estadoIa }) {
  const lineas = [];
  lineas.push('# Reporte de empresas registradas (último día)');
  lineas.push('');
  lineas.push(`- **Generado en:** ${formatearFecha(generadoEn)}`);
  lineas.push(`- **Ventana:** desde ${formatearFecha(desde)} hasta ${formatearFecha(generadoEn)}`);
  lineas.push(`- **Total empresas nuevas:** ${empresas.length}`);
  lineas.push(`- **Proveedor IA:** ${proveedor || 'N/D'}`);
  lineas.push(`- **Estado IA:** ${estadoIa || 'N/D'}`);
  lineas.push('');
  lineas.push('## Roles destinatarios');
  lineas.push('');
  for (const rol of roles) {
    lineas.push(`- **${rol.nombre}** (nivel ${rol.nivel_acceso})${rol.descripcion ? `: ${rol.descripcion}` : ''}`);
  }
  lineas.push('');
  lineas.push('## Detalle de empresas');
  lineas.push('');
  if (!empresas.length) {
    lineas.push('_No se registraron empresas en el último día._');
  } else {
    empresas.forEach((e, i) => {
      lineas.push(`### ${i + 1}. ${e.nombre_comercial} (${e.razon_social})`);
      lineas.push(`- **ID:** ${e.id_empresa}`);
      lineas.push(`- **Cédula jurídica:** ${e.cedula_juridica}`);
      lineas.push(`- **Rubro:** ${e.rubro_negocio || 'No indicado'}`);
      lineas.push(`- **Régimen DGT:** ${e.regimen_tributario_dgt}`);
      lineas.push(`- **Moneda base:** ${e.moneda_base}`);
      lineas.push(`- **Estado:** ${e.estado}`);
      lineas.push(`- **Creado en:** ${e.creado_en}`);
      lineas.push('');
    });
  }
  lineas.push('## Resumen por rol (IA)');
  lineas.push('');
  lineas.push(seccionesPorRol || '_No se pudo generar el resumen por rol._');
  lineas.push('');
  lineas.push('---');
  lineas.push('_Fin del reporte_');
  return lineas.join('\n');
}

async function generarResumenPorRoles({ empresas, roles, desde, generadoEn }) {
  const datos = {
    ventana: {
      desde: formatearFecha(desde),
      hasta: formatearFecha(generadoEn),
      zona_horaria: 'UTC',
    },
    total_empresas: empresas.length,
    empresas,
    roles,
  };

  const sistema = [
    'Eres un analista operativo de MargenVivoCR.',
    'Genera un reporte en formato Markdown (usa encabezados ##/###, listas y negritas; sin emojis).',
    'Debes producir una seccion para CADA rol indicado: Administrador, Colaborador, Auditor y Cliente.',
    'Para cada rol adapta el enfoque:',
    '- Administrador: vision ejecutiva, riesgos, acciones de seguimiento y control.',
    '- Colaborador: tareas operativas y datos de contacto/alta relevantes para operar.',
    '- Auditor: trazabilidad, cumplimiento, datos de registro y puntos de verificacion.',
    '- Cliente: resumen informativo limitado y seguro, sin exponer datos sensibles innecesarios.',
    'Si no hay empresas nuevas, indicalo claramente en cada seccion y sugiere siguiente accion.',
    'No inventes datos. Usa solo la informacion proporcionada.',
    'Formato requerido (usa exactamente estos encabezados):',
    '### ROL: Administrador',
    '...contenido...',
    '### ROL: Colaborador',
    '...contenido...',
    '### ROL: Auditor',
    '...contenido...',
    '### ROL: Cliente',
    '...contenido...',
  ].join(' ');

  const usuario = `Genera el reporte solicitado con estos datos JSON:\n${JSON.stringify(datos)}`;

  const respuesta = await consultarModelo({ sistema, usuario });
  return {
    texto: respuesta.texto,
    proveedor: respuesta.proveedor,
    estado: respuesta.parcial ? 'PARCIAL' : 'EXITOSA',
  };
}

async function generarReporteEmpresasUltimoDia({ guardar = true } = {}) {
  const generadoEn = new Date();
  const desde = inicioUltimoDia(generadoEn);
  const [roles, empresasRows] = await Promise.all([obtenerRoles(), obtenerEmpresasUltimoDia(desde)]);
  const empresas = empresasRows.map(serializarEmpresa);

  let seccionesPorRol = '';
  let proveedor = 'sin-ia';
  let estadoIa = 'NO_EJECUTADA';

  try {
    const ia = await generarResumenPorRoles({ empresas, roles, desde, generadoEn });
    seccionesPorRol = ia.texto;
    proveedor = ia.proveedor;
    estadoIa = ia.estado;
  } catch (err) {
    proveedor = err && err.proveedor ? err.proveedor : 'deepseek:no-disponible';
    estadoIa = 'FALLIDA';
    const motivo = err && err.message ? err.message : 'Error desconocido';
    seccionesPorRol = [
      'ROL: Administrador',
      `No se pudo generar el resumen con IA. Motivo: ${motivo}`,
      '',
      'ROL: Colaborador',
      `No se pudo generar el resumen con IA. Motivo: ${motivo}`,
      '',
      'ROL: Auditor',
      `No se pudo generar el resumen con IA. Motivo: ${motivo}`,
      '',
      'ROL: Cliente',
      'No hay resumen IA disponible en este momento.',
    ].join('\n');
  }

  const contenido = construirReporteBase({
    generadoEn,
    desde,
    empresas,
    roles,
    seccionesPorRol,
    proveedor,
    estadoIa,
  });

  let rutaArchivo = null;
  if (guardar) {
    const dir = path.join(__dirname, '..', 'reports');
    fs.mkdirSync(dir, { recursive: true });
    const nombre = `empresas-ultimo-dia-${generadoEn.toISOString().slice(0, 10)}.md`;
    rutaArchivo = path.join(dir, nombre);
    fs.writeFileSync(rutaArchivo, contenido, 'utf8');
  }

  return {
    rutaArchivo,
    contenido,
    total_empresas: empresas.length,
    desde: desde.toISOString(),
    hasta: generadoEn.toISOString(),
    proveedor_modelo: proveedor,
    estado_ia: estadoIa,
  };
}

module.exports = {
  generarReporteEmpresasUltimoDia,
  obtenerEmpresasUltimoDia,
  inicioUltimoDia,
};
