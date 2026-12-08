'use strict';

const { Empresa, DocumentoRag } = require('../models');

/** @type {import('sequelize-cli').Migration} */
module.exports = {
  async up() {
    const empresa = await Empresa.findOne({ order: [['id_empresa', 'ASC']] });
    if (!empresa) return;

    const docs = [
      {
        titulo: 'Información General de MargenVivo PyME',
        categoria_doc: 'Producto y Plataforma',
        rol_minimo_acceso: 'Cliente',
        es_publico: true,
        fuente_referencia: 'DOC-PUB-00',
        contenido_texto:
          'MargenVivo es una plataforma financiera y operativa para PyMEs de Costa Rica. Controla inventario por Costo Promedio Ponderado (CPP), calcula márgenes reales por código CABYS, registra compras y ventas en colones (CRC) y dólares (USD) con tipo de cambio del BCCR, valida contribuyentes ante el Ministerio de Hacienda, detecta fugas y stock crítico con alertas tempranas e integra agentes de inteligencia artificial con cumplimiento de la Ley N.º 8968.',
      },
      {
        titulo: 'Política de Garantías, Devoluciones y Facturación',
        categoria_doc: 'Atención al Cliente',
        rol_minimo_acceso: 'Cliente',
        es_publico: true,
        fuente_referencia: 'DOC-CLI-01',
        contenido_texto:
          'Todos los productos comercializados por MargenVivo PyME cuentan con garantía legal de 30 días hábiles por defectos de fábrica presentando su comprobante electrónico. Las devoluciones se procesan en colones (CRC) o dólares (USD) según la moneda original de la factura. El horario de atención al cliente es de lunes a viernes de 8:00 a.m. a 5:00 p.m.',
      },
      {
        titulo: 'Manual Operativo de Inventario CPP y Reposición (Runway)',
        categoria_doc: 'Operaciones e Inventario',
        rol_minimo_acceso: 'Colaborador',
        fuente_referencia: 'MAN-INV-02',
        contenido_texto:
          'El inventario se valora mediante Costo Promedio Ponderado (CPP). Cada compra en USD se convierte a colones usando el tipo de cambio de venta BCCR del día. Si los días de cobertura estimados (runway) bajan de 7 días, el sistema genera una alerta automática RUNWAY para reposición urgente.',
      },
      {
        titulo: 'Política de Cumplimiento Ley N.º 8968 y Retención DGT',
        categoria_doc: 'Cumplimiento y Auditoría',
        rol_minimo_acceso: 'Auditor',
        fuente_referencia: 'POL-8968-03',
        contenido_texto:
          'Conforme a la Ley N.º 8968 de Costa Rica, todo registro de usuario exige consentimiento informado con hash probatorio SHA-256. Ante solicitud de baja, los datos personales se anonimizan de inmediato manteniendo únicamente los registros contables y tributarios por 5 años según normativa de la Dirección General de Tributación (DGT).',
      },
      {
        titulo: 'Política de Márgenes CABYS y Tipo de Cambio BCCR',
        categoria_doc: 'Dirección Financiera',
        rol_minimo_acceso: 'Administrador',
        fuente_referencia: 'DIR-FIN-04',
        contenido_texto:
          'El margen mínimo corporativo es de 18% sobre el precio de venta neto. Toda venta o compra que comprima el margen por debajo del umbral genera una alerta MARGEN. Los overrides manuales de tipo de cambio requieren justificación documentada y registro con hash SHA-256.',
      },
    ];

    for (const d of docs) {
      await DocumentoRag.findOrCreate({
        where: { id_empresa: empresa.id_empresa, titulo: d.titulo },
        defaults: {
          ...d,
          id_empresa: empresa.id_empresa,
          es_publico: Boolean(d.es_publico),
          activo: true,
          creado_en: new Date(),
        },
      });
    }
  },

  async down() {
    await DocumentoRag.destroy({ where: {} });
  },
};
