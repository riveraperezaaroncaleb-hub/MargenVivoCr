'use strict';

const { Op } = require('sequelize');
const {
  ItemCatalogo,
  CategoriaOperativa,
  IndicadorEconomico,
  Venta,
  DetalleVenta,
  Tercero,
  Usuario,
} = require('../models');
const { indiceCiego } = require('../utils/fieldCrypto');
const { handleSequelizeError } = require('../utils/handleError');
const agenteIaService = require('../services/agenteIaService');

async function obtenerIdsClienteDelUsuario(req) {
  const usuario = await Usuario.findOne({
    where: { id_usuario: req.user.id_usuario, id_empresa: req.user.id_empresa },
    attributes: ['id_usuario', 'identificacion'],
  });

  if (!usuario || !usuario.identificacion) return [];

  const identificacionHash = indiceCiego(usuario.identificacion, 'identificacion');
  const terceros = await Tercero.findAll({
    where: {
      id_empresa: req.user.id_empresa,
      tipo_tercero: 'CLIENTE',
      identificacion_hash: identificacionHash,
    },
    attributes: ['id_tercero'],
  });

  return terceros.map((t) => t.id_tercero);
}

function filtroPropioCliente(idUsuario, idEmpresa, terceroIds) {
  if (terceroIds.length > 0) {
    return {
      id_empresa: idEmpresa,
      [Op.or]: [
        { id_usuario: idUsuario },
        { id_cliente: { [Op.in]: terceroIds } },
      ],
    };
  }
  return {
    id_empresa: idEmpresa,
    id_usuario: idUsuario,
  };
}

exports.obtenerCatalogo = async (req, res) => {
  try {
    const [items, indicador] = await Promise.all([
      ItemCatalogo.findAll({
        where: { id_empresa: req.user.id_empresa, activo: true },
        attributes: [
          'id_item',
          'sku',
          'codigo_cabys',
          'nombre',
          'tipo_item',
          'unidad_medida',
          'precio_venta_actual',
          'stock_actual',
        ],
        include: [
          {
            model: CategoriaOperativa,
            as: 'categoria',
            attributes: ['id_categoria', 'nombre'],
            required: false,
          },
        ],
        order: [['nombre', 'ASC']],
      }),
      IndicadorEconomico.findOne({
        where: {
          [Op.or]: [{ id_empresa: req.user.id_empresa }, { id_empresa: null }],
        },
        attributes: ['tipo_cambio_compra', 'tipo_cambio_venta', 'fecha_referencia', 'fuente'],
        order: [
          ['fecha_referencia', 'DESC'],
          ['consultado_en', 'DESC'],
        ],
      }),
    ]);

    const tipoCambioVenta = indicador ? Number(indicador.tipo_cambio_venta) : null;
    const productos = items.map((item) => {
      const precioCrc = Number(item.precio_venta_actual || 0);
      const precioUsd =
        tipoCambioVenta && tipoCambioVenta > 0
          ? Number((precioCrc / tipoCambioVenta).toFixed(2))
          : null;

      return {
        id_item: item.id_item,
        sku: item.sku,
        codigo_cabys: item.codigo_cabys,
        nombre: item.nombre,
        tipo_item: item.tipo_item,
        unidad_medida: item.unidad_medida,
        categoria: item.categoria ? item.categoria.nombre : null,
        precio_crc: precioCrc,
        precio_usd: precioUsd,
        disponible: item.tipo_item === 'SERVICIO' || Number(item.stock_actual || 0) > 0,
      };
    });

    return res.status(200).json({
      tipo_cambio: indicador
        ? {
            compra: Number(indicador.tipo_cambio_compra),
            venta: tipoCambioVenta,
            fecha_referencia: indicador.fecha_referencia,
            fuente: indicador.fuente,
          }
        : null,
      items: productos,
    });
  } catch (err) {
    return handleSequelizeError(res, err);
  }
};

exports.listarMisCompras = async (req, res) => {
  try {
    const terceroIds = await obtenerIdsClienteDelUsuario(req);
    const ventas = await Venta.findAll({
      where: filtroPropioCliente(req.user.id_usuario, req.user.id_empresa, terceroIds),
      attributes: [
        'id_venta',
        'numero_comprobante',
        'fecha_venta',
        'moneda',
        'tipo_cambio_aplicado',
        'subtotal',
        'descuento_aplicado_pct',
        'impuestos',
        'total_venta',
      ],
      include: [
        {
          model: DetalleVenta,
          as: 'detalles',
          attributes: ['id_detalle_venta', 'id_item', 'cantidad', 'precio_unitario', 'subtotal_linea'],
          include: [
            {
              model: ItemCatalogo,
              as: 'item',
              attributes: ['id_item', 'sku', 'nombre', 'unidad_medida'],
            },
          ],
        },
      ],
      order: [['fecha_venta', 'DESC']],
      limit: 50,
    });

    return res.status(200).json(ventas);
  } catch (err) {
    return handleSequelizeError(res, err);
  }
};

exports.obtenerMiCompraPorId = async (req, res) => {
  try {
    const terceroIds = await obtenerIdsClienteDelUsuario(req);
    const venta = await Venta.findOne({
      where: {
        id_venta: req.params.id,
        id_empresa: req.user.id_empresa,
      },
      attributes: [
        'id_venta',
        'id_usuario',
        'id_cliente',
        'numero_comprobante',
        'fecha_venta',
        'moneda',
        'tipo_cambio_aplicado',
        'subtotal',
        'descuento_aplicado_pct',
        'impuestos',
        'total_venta',
      ],
      include: [
        {
          model: DetalleVenta,
          as: 'detalles',
          attributes: ['id_detalle_venta', 'id_item', 'cantidad', 'precio_unitario', 'subtotal_linea'],
          include: [
            {
              model: ItemCatalogo,
              as: 'item',
              attributes: ['id_item', 'sku', 'nombre', 'unidad_medida'],
            },
          ],
        },
      ],
    });

    if (!venta) {
      return res.status(404).json({ error: 'Compra no encontrada' });
    }

    const esPropia =
      Number(venta.id_usuario) === Number(req.user.id_usuario) ||
      (venta.id_cliente && terceroIds.includes(Number(venta.id_cliente)));

    if (!esPropia) {
      return res.status(403).json({ error: 'No tienes permiso para acceder a esta compra' });
    }

    return res.status(200).json({
      id_venta: venta.id_venta,
      numero_comprobante: venta.numero_comprobante,
      fecha_venta: venta.fecha_venta,
      moneda: venta.moneda,
      tipo_cambio_aplicado: venta.tipo_cambio_aplicado,
      subtotal: venta.subtotal,
      descuento_aplicado_pct: venta.descuento_aplicado_pct,
      impuestos: venta.impuestos,
      total_venta: venta.total_venta,
      detalles: venta.detalles,
    });
  } catch (err) {
    return handleSequelizeError(res, err);
  }
};

exports.consultarRag = async (req, res) => {
  const consulta = String(req.query.consulta || '').trim();
  if (!consulta) {
    return res.status(400).json({ error: 'Debe indicar una consulta para el asistente' });
  }

  try {
    const resultado = await agenteIaService.ejecutarAgente({
      numero: 2,
      id_empresa: req.user.id_empresa,
      id_usuario: req.user.id_usuario,
      contexto: { consulta },
      roles: ['Cliente'],
    });

    const status = resultado.estado_ejecucion === 'FALLIDA' ? resultado.codigo_http || 502 : 200;
    return res.status(status).json({
      consulta,
      diagnostico: resultado.diagnostico,
      coincidencias: resultado.datos?.coincidencias || [],
      proveedor_modelo: resultado.proveedor_modelo,
      estado_ejecucion: resultado.estado_ejecucion,
    });
  } catch (err) {
    return handleSequelizeError(res, err);
  }
};
