'use strict';

const { TurnoCaja, Sucursal } = require('../models');
const { handleSequelizeError } = require('../utils/handleError');

exports.listar = async (req, res) => {
  try {
    const where = { id_empresa: req.user.id_empresa };
    if (req.query.estado) where.estado = req.query.estado;
    const turnos = await TurnoCaja.findAll({
      where,
      include: [{ model: Sucursal, as: 'sucursal', attributes: ['id_sucursal', 'codigo_sucursal', 'nombre'] }],
      order: [['fecha_apertura', 'DESC']],
    });
    return res.status(200).json(turnos);
  } catch (err) {
    return handleSequelizeError(res, err);
  }
};

exports.abrir = async (req, res) => {
  try {
    const { id_sucursal, monto_apertura_crc = 0 } = req.body;
    if (!id_sucursal) {
      return res.status(400).json({ error: 'id_sucursal es obligatorio' });
    }

    const sucursal = await Sucursal.findOne({
      where: { id_sucursal, id_empresa: req.user.id_empresa, activa: true },
    });
    if (!sucursal) return res.status(404).json({ error: 'Sucursal activa no encontrada' });

    const turnoAbierto = await TurnoCaja.findOne({
      where: {
        id_sucursal,
        id_usuario: req.user.id_usuario,
        id_empresa: req.user.id_empresa,
        estado: 'ABIERTA',
      },
    });
    if (turnoAbierto) {
      return res.status(400).json({ error: 'Ya existe un turno abierto para este usuario en la sucursal' });
    }

    const nuevo = await TurnoCaja.create({
      id_empresa: req.user.id_empresa,
      id_sucursal,
      id_usuario: req.user.id_usuario,
      fecha_apertura: new Date(),
      monto_apertura_crc,
      estado: 'ABIERTA',
    });
    return res.status(201).json(nuevo);
  } catch (err) {
    return handleSequelizeError(res, err);
  }
};

exports.cerrar = async (req, res) => {
  try {
    const turno = await TurnoCaja.findOne({
      where: { id_turno: req.params.id, id_empresa: req.user.id_empresa },
    });
    if (!turno) return res.status(404).json({ error: 'Turno de caja no encontrado' });
    if (turno.estado === 'CERRADA') {
      return res.status(400).json({ error: 'El turno ya se encuentra cerrado' });
    }

    if (
      turno.id_usuario !== req.user.id_usuario &&
      !(req.user.roles || []).includes('Administrador')
    ) {
      return res.status(403).json({ error: 'Solo el titular del turno o un Administrador puede cerrarlo' });
    }

    const { monto_cierre_crc } = req.body;
    if (monto_cierre_crc === undefined) {
      return res.status(400).json({ error: 'monto_cierre_crc es obligatorio' });
    }

    await turno.update({
      monto_cierre_crc,
      fecha_cierre: new Date(),
      estado: 'CERRADA',
    });
    return res.status(200).json(turno);
  } catch (err) {
    return handleSequelizeError(res, err);
  }
};
