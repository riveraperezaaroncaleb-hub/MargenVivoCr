'use strict';

const { GastoOperativo, CategoriaOperativa, Tercero } = require('../models');
const { evaluarAlertaGasto, evaluarGastoAtipico } = require('../services/financeEngineService');
const { handleSequelizeError } = require('../utils/handleError');
const { logAccess } = require('../utils/auditLogger');

const includeGasto = (id_empresa) => [
  { model: CategoriaOperativa, as: 'categoria', where: { id_empresa }, attributes: ['id_categoria', 'nombre'] },
  { model: Tercero, as: 'proveedor', where: { id_empresa }, required: false, attributes: ['id_tercero', 'nombre_legal'] },
];

exports.listar = async (req, res) => {
  try {
    const gastos = await GastoOperativo.findAll({
      where: { id_empresa: req.user.id_empresa },
      include: includeGasto(req.user.id_empresa),
      order: [['fecha_gasto', 'DESC']],
    });
    return res.status(200).json(gastos);
  } catch (err) {
    return handleSequelizeError(res, err);
  }
};

exports.obtener = async (req, res) => {
  try {
    const gasto = await GastoOperativo.findOne({
      where: { id_gasto: req.params.id, id_empresa: req.user.id_empresa },
      include: includeGasto(req.user.id_empresa),
    });
    if (!gasto) return res.status(404).json({ error: 'Gasto no encontrado' });
    return res.status(200).json(gasto);
  } catch (err) {
    return handleSequelizeError(res, err);
  }
};

exports.crear = async (req, res) => {
  try {
    const { id_categoria, id_proveedor = null, descripcion, monto, moneda = 'CRC', fecha_gasto, es_recurrente = false, url_respaldo_archivo = null } = req.body;
    if (!id_categoria || !descripcion || monto === undefined || !fecha_gasto) {
      return res.status(400).json({ error: 'id_categoria, descripcion, monto y fecha_gasto son obligatorios' });
    }
    const categoria = await CategoriaOperativa.findOne({ where: { id_categoria, id_empresa: req.user.id_empresa } });
    if (!categoria) return res.status(404).json({ error: 'Categoría no encontrada' });
    if (id_proveedor) {
      const proveedor = await Tercero.findOne({ where: { id_tercero: id_proveedor, id_empresa: req.user.id_empresa } });
      if (!proveedor) return res.status(404).json({ error: 'Proveedor no encontrado' });
    }
    const gasto = await GastoOperativo.create({
      id_empresa: req.user.id_empresa,
      id_categoria,
      id_proveedor,
      id_usuario: req.user.id_usuario,
      descripcion,
      monto,
      moneda,
      fecha_gasto,
      es_recurrente,
      url_respaldo_archivo,
    });
    const alerta = await evaluarAlertaGasto(gasto);
    const alertaAtipica = await evaluarGastoAtipico(gasto);
    await logAccess({ id_empresa: req.user.id_empresa, id_usuario: req.user.id_usuario, tipo_evento: 'GASTO_CREADO', req, detalle_cambio: { id_gasto: gasto.id_gasto, monto: gasto.monto, moneda: gasto.moneda } });
    return res.status(201).json({ gasto, alerta_generada: alerta, alerta_atipica_generada: alertaAtipica });
  } catch (err) {
    return handleSequelizeError(res, err);
  }
};

exports.actualizar = async (req, res) => {
  try {
    const gasto = await GastoOperativo.findOne({ where: { id_gasto: req.params.id, id_empresa: req.user.id_empresa } });
    if (!gasto) return res.status(404).json({ error: 'Gasto no encontrado' });

    const permitidos = ['id_categoria', 'id_proveedor', 'descripcion', 'monto', 'moneda', 'fecha_gasto', 'es_recurrente', 'url_respaldo_archivo'];
    const cambios = {};
    for (const k of permitidos) {
      if (req.body[k] !== undefined) cambios[k] = req.body[k];
    }
    if (cambios.id_categoria) {
      const categoria = await CategoriaOperativa.findOne({ where: { id_categoria: cambios.id_categoria, id_empresa: req.user.id_empresa } });
      if (!categoria) return res.status(404).json({ error: 'Categoría no encontrada' });
    }
    if (cambios.id_proveedor) {
      const proveedor = await Tercero.findOne({ where: { id_tercero: cambios.id_proveedor, id_empresa: req.user.id_empresa } });
      if (!proveedor) return res.status(404).json({ error: 'Proveedor no encontrado' });
    }
    await gasto.update(cambios);
    const actualizado = await GastoOperativo.findOne({ where: { id_gasto: gasto.id_gasto, id_empresa: req.user.id_empresa }, include: includeGasto(req.user.id_empresa) });
    await logAccess({ id_empresa: req.user.id_empresa, id_usuario: req.user.id_usuario, tipo_evento: 'GASTO_ACTUALIZADO', req, detalle_cambio: { id_gasto: gasto.id_gasto, campos: Object.keys(cambios) } });
    return res.status(200).json(actualizado);
  } catch (err) {
    return handleSequelizeError(res, err);
  }
};

exports.eliminar = async (req, res) => {
  try {
    const gasto = await GastoOperativo.findOne({ where: { id_gasto: req.params.id, id_empresa: req.user.id_empresa } });
    if (!gasto) return res.status(404).json({ error: 'Gasto no encontrado' });
    if (gasto.estado === 'ANULADO') return res.status(400).json({ error: 'El gasto ya está anulado' });
    const motivo = (req.body && req.body.motivo) || req.query.motivo || 'Anulación solicitada por usuario';
    await gasto.update({ estado: 'ANULADO', anulado_en: new Date(), motivo_anulacion: String(motivo).slice(0, 255) });
    await logAccess({ id_empresa: req.user.id_empresa, id_usuario: req.user.id_usuario, tipo_evento: 'GASTO_ANULADO', req, detalle_cambio: { id_gasto: gasto.id_gasto, motivo } });
    return res.status(200).json({ message: 'Gasto anulado', gasto });
  } catch (err) {
    return handleSequelizeError(res, err);
  }
};
