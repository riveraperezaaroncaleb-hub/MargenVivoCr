'use strict';

const { Op } = require('sequelize');
const {
  Venta, CompraProveedor, GastoOperativo, ItemCatalogo, Tercero, CategoriaOperativa,
} = require('../models');
const { handleSequelizeError } = require('../utils/handleError');

function n(v) { const x = Number(v); return Number.isFinite(x) ? x : 0; }

exports.misOperacionesContables = async (req, res) => {
  try {
    const id_empresa = req.user.id_empresa;
    const id_usuario = req.user.id_usuario;
    const limite = Math.min(Math.max(Number(req.query.limite) || 50, 1), 200);

    const [ventas, compras, gastos] = await Promise.all([
      Venta.findAll({
        where: { id_empresa, id_usuario },
        include: [
          { model: Tercero, as: 'cliente', attributes: ['nombre_legal', 'identificacion'] },
          { model: ItemCatalogo, as: 'item', attributes: ['nombre', 'sku'] },
        ],
        order: [['creado_en', 'DESC']],
        limit: limite,
      }),
      CompraProveedor.findAll({
        where: { id_empresa, id_usuario },
        include: [
          { model: Tercero, as: 'proveedor', attributes: ['nombre_legal', 'identificacion'] },
        ],
        order: [['creado_en', 'DESC']],
        limit: limite,
      }),
      GastoOperativo.findAll({
        where: { id_empresa, id_usuario },
        include: [
          { model: CategoriaOperativa, as: 'categoria', attributes: ['nombre'] },
          { model: Tercero, as: 'proveedor', attributes: ['nombre_legal', 'identificacion'] },
        ],
        order: [['creado_en', 'DESC']],
        limit: limite,
      }),
    ]);

    const operaciones = [
      ...ventas.map((v) => ({
        tipo: 'VENTA',
        id: v.id_venta,
        fecha: v.fecha_venta,
        descripcion: v.item ? `${v.item.sku} - ${v.item.nombre}` : 'Venta',
        contraparte: v.cliente ? v.cliente.nombre_legal : 'Sin cliente',
        monto: n(v.total_venta),
        moneda: v.moneda || 'CRC',
        estado: v.estado,
        detalle: { cantidad: n(v.cantidad), subtotal: n(v.subtotal), impuesto: n(v.impuesto_monto) },
        creado_en: v.creado_en,
      })),
      ...compras.map((c) => ({
        tipo: 'COMPRA',
        id: c.id_compra,
        fecha: c.fecha_compra,
        descripcion: c.numero_factura_proveedor ? `Factura ${c.numero_factura_proveedor}` : 'Compra a proveedor',
        contraparte: c.proveedor ? c.proveedor.nombre_legal : 'Sin proveedor',
        monto: n(c.total_compra),
        moneda: c.moneda || 'CRC',
        estado: c.estado,
        detalle: { subtotal: n(c.subtotal), impuesto: n(c.impuesto_monto) },
        creado_en: c.creado_en,
      })),
      ...gastos.map((g) => ({
        tipo: 'GASTO',
        id: g.id_gasto,
        fecha: g.fecha_gasto,
        descripcion: g.descripcion || (g.categoria ? g.categoria.nombre : 'Gasto operativo'),
        contraparte: g.proveedor ? g.proveedor.nombre_legal : (g.categoria ? g.categoria.nombre : 'N/D'),
        monto: n(g.monto),
        moneda: g.moneda || 'CRC',
        estado: g.estado,
        detalle: { categoria: g.categoria ? g.categoria.nombre : null },
        creado_en: g.creado_en,
      })),
    ].sort((a, b) => new Date(b.creado_en || b.fecha) - new Date(a.creado_en || a.fecha));

    const resumen = {
      total_operaciones: operaciones.length,
      ventas: { cantidad: ventas.length, total: ventas.reduce((a, v) => a + n(v.total_venta), 0) },
      compras: { cantidad: compras.length, total: compras.reduce((a, c) => a + n(c.total_compra), 0) },
      gastos: { cantidad: gastos.length, total: gastos.reduce((a, g) => a + n(g.monto), 0) },
    };

    return res.status(200).json({ resumen, operaciones });
  } catch (err) {
    return handleSequelizeError(res, err);
  }
};

