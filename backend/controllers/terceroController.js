'use strict';

const crypto = require('crypto');
const { Tercero, CompraProveedor, Venta, GastoOperativo } = require('../models');
const { consultarContribuyente } = require('../services/haciendaService');
const { logAccess } = require('../utils/auditLogger');
const { handleSequelizeError } = require('../utils/handleError');

exports.listar = async (req, res) => {
  try {
    const where = { id_empresa: req.user.id_empresa };
    if (req.query.tipo_tercero) where.tipo_tercero = req.query.tipo_tercero;
    const terceros = await Tercero.findAll({ where, order: [['id_tercero', 'ASC']] });
    return res.status(200).json(terceros);
  } catch (err) {
    return handleSequelizeError(res, err);
  }
};

exports.crear = async (req, res) => {
  try {
    const { tipo_tercero, identificacion, nombre_legal, correo, telefono, consultar_hacienda = true } = req.body;
    if (!tipo_tercero || !identificacion || !nombre_legal) {
      return res.status(400).json({ error: 'tipo_tercero, identificacion y nombre_legal son obligatorios' });
    }

    let infoHacienda = { validado_hacienda: false };
    if (consultar_hacienda) {
      infoHacienda = await consultarContribuyente(identificacion);
    }

    const nuevo = await Tercero.create({
      id_empresa: req.user.id_empresa,
      tipo_tercero,
      identificacion,
      nombre_legal: infoHacienda.nombre_legal || nombre_legal,
      actividad_hacienda: infoHacienda.actividad_hacienda || null,
      estado_tributario: infoHacienda.estado_tributario || null,
      correo: correo || null,
      telefono: telefono || null,
      validado_hacienda: Boolean(infoHacienda.validado_hacienda),
      ultima_consulta_atv: infoHacienda.ultima_consulta_atv || null,
    });

    return res.status(201).json(nuevo);
  } catch (err) {
    return handleSequelizeError(res, err);
  }
};

exports.validarHacienda = async (req, res) => {
  try {
    const identificacionHash = crypto
      .createHash('sha256')
      .update(String(req.params.identificacion))
      .digest('hex');
    await logAccess({
      id_empresa: req.user.id_empresa,
      id_usuario: req.user.id_usuario,
      tipo_evento: 'VALIDACION_HACIENDA_TERCERO',
      req,
      detalle_cambio: { identificacion_hash: identificacionHash },
    });
    const resultado = await consultarContribuyente(req.params.identificacion);
    return res.status(200).json(resultado);
  } catch (err) {
    return handleSequelizeError(res, err);
  }
};

exports.actualizar = async (req, res) => {
  try {
    const tercero = await Tercero.findOne({
      where: { id_tercero: req.params.id, id_empresa: req.user.id_empresa },
    });
    if (!tercero) return res.status(404).json({ error: 'Contacto no encontrado' });

    const { nombre_legal, actividad_hacienda, estado_tributario, correo, telefono, validado_hacienda } = req.body;
    await tercero.update({
      nombre_legal: nombre_legal !== undefined ? String(nombre_legal).trim() : tercero.nombre_legal,
      actividad_hacienda: actividad_hacienda !== undefined ? actividad_hacienda : tercero.actividad_hacienda,
      estado_tributario: estado_tributario !== undefined ? estado_tributario : tercero.estado_tributario,
      correo: correo !== undefined ? correo || null : tercero.correo,
      telefono: telefono !== undefined ? telefono || null : tercero.telefono,
      validado_hacienda: validado_hacienda !== undefined ? Boolean(validado_hacienda) : tercero.validado_hacienda,
    });
    return res.status(200).json(tercero);
  } catch (err) {
    return handleSequelizeError(res, err);
  }
};

exports.eliminar = async (req, res) => {
  try {
    const tercero = await Tercero.findOne({
      where: { id_tercero: req.params.id, id_empresa: req.user.id_empresa },
    });
    if (!tercero) return res.status(404).json({ error: 'Contacto no encontrado' });

    const [compras, ventas, gastos] = await Promise.all([
      CompraProveedor.count({ where: { id_proveedor: tercero.id_tercero, id_empresa: req.user.id_empresa } }),
      Venta.count({ where: { id_cliente: tercero.id_tercero, id_empresa: req.user.id_empresa } }),
      GastoOperativo.count({ where: { id_proveedor: tercero.id_tercero, id_empresa: req.user.id_empresa } }),
    ]);

    const totalReferencias = compras + ventas + gastos;
    if (totalReferencias > 0) {
      return res.status(409).json({
        error: `No se puede eliminar porque tiene ${compras} compra(s), ${ventas} venta(s) y ${gastos} gasto(s) asociados.`,
      });
    }

    await tercero.destroy();
    return res.status(200).json({ message: 'Contacto eliminado correctamente' });
  } catch (err) {
    return handleSequelizeError(res, err);
  }
};
