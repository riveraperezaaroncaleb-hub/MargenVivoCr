'use strict';

const { generarReporteEmpresasUltimoDia } = require('../services/reporteEmpresasDiariasService');

exports.generarReporteEmpresasUltimoDia = async (req, res) => {
  try {
    const incluirContenido = String(req.query.incluir_contenido || '1') !== '0';
    const resultado = await generarReporteEmpresasUltimoDia({ guardar: true });
    return res.status(200).json({
      message: 'Reporte diario de empresas generado',
      ruta_archivo: resultado.rutaArchivo,
      total_empresas: resultado.total_empresas,
      ventana: { desde: resultado.desde, hasta: resultado.hasta },
      proveedor_modelo: resultado.proveedor_modelo,
      estado_ia: resultado.estado_ia,
      contenido: incluirContenido ? resultado.contenido : undefined,
    });
  } catch (err) {
    return res.status(500).json({ error: 'No se pudo generar el reporte diario de empresas' });
  }
};
