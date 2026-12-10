'use strict';

const { generarReporteContabilidadDiario } = require('../services/reporteContabilidadDiariaService');
const { handleSequelizeError } = require('../utils/handleError');

function esInterno(rol) {
  return ['Administrador', 'Colaborador', 'Auditor'].includes(rol);
}

exports.reporteContabilidadDiario = async (req, res) => {
  try {
    const id_empresa = req.user.id_empresa;
    const rol = req.user.rol || 'Cliente';
    const fecha = req.query.fecha ? new Date(req.query.fecha) : new Date();
    if (Number.isNaN(fecha.getTime())) {
      return res.status(400).json({ error: 'Fecha invalida' });
    }

    const resultado = await generarReporteContabilidadDiario({
      id_empresa,
      fecha,
      guardar: esInterno(rol), // solo roles internos persisten el archivo
    });

    const seccionPropia = (resultado.secciones_por_rol && resultado.secciones_por_rol[rol]) || '';

    if (!esInterno(rol)) {
      // Cliente: solo su seccion y resumen no sensible
      return res.status(200).json({
        rol,
        fecha: resultado.fecha,
        generado_en: resultado.generado_en,
        estado_ia: resultado.estado_ia,
        seccion: seccionPropia,
        resumen: {
          fecha: resultado.resumen.fecha,
          hay_movimientos:
            (resultado.resumen.cantidad_ventas +
              resultado.resumen.cantidad_compras +
              resultado.resumen.cantidad_gastos) > 0,
        },
      });
    }

    return res.status(200).json({
      rol,
      fecha: resultado.fecha,
      generado_en: resultado.generado_en,
      proveedor_modelo: resultado.proveedor_modelo,
      estado_ia: resultado.estado_ia,
      resumen: resultado.resumen,
      seccion: seccionPropia,
      secciones_por_rol: resultado.secciones_por_rol,
      ruta_archivo: resultado.rutaArchivo,
    });
  } catch (err) {
    return handleSequelizeError(res, err);
  }
};
