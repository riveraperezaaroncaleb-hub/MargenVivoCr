'use strict';

const { ItemCatalogo, CategoriaOperativa, MovimientoInventario } = require('../models');
const { handleSequelizeError } = require('../utils/handleError');

exports.listarCategorias = async (req, res) => {
  try {
    const categorias = await CategoriaOperativa.findAll({
      where: { id_empresa: req.user.id_empresa },
      order: [['nombre', 'ASC']],
    });
    return res.status(200).json(categorias);
  } catch (err) {
    return handleSequelizeError(res, err);
  }
};

exports.crearCategoria = async (req, res) => {
  try {
    const { nombre, tipo, presupuesto_mensual, umbral_desviacion_pct } = req.body;
    if (!nombre || !tipo) {
      return res.status(400).json({ error: 'nombre y tipo son obligatorios' });
    }
    const nueva = await CategoriaOperativa.create({
      id_empresa: req.user.id_empresa,
      nombre,
      tipo,
      presupuesto_mensual: presupuesto_mensual || 0,
      umbral_desviacion_pct: umbral_desviacion_pct || 15,
    });
    return res.status(201).json(nueva);
  } catch (err) {
    return handleSequelizeError(res, err);
  }
};

exports.listarItems = async (req, res) => {
  try {
    const where = { id_empresa: req.user.id_empresa };
    if (req.query.activo !== undefined) where.activo = req.query.activo === 'true';
    const items = await ItemCatalogo.findAll({
      where,
      include: [
        {
          model: CategoriaOperativa,
          as: 'categoria',
          where: { id_empresa: req.user.id_empresa },
          attributes: ['id_categoria', 'nombre', 'tipo'],
        },
      ],
      order: [['nombre', 'ASC']],
    });
    return res.status(200).json(items);
  } catch (err) {
    return handleSequelizeError(res, err);
  }
};

exports.crearItem = async (req, res) => {
  try {
    const {
      id_categoria,
      sku,
      codigo_cabys,
      nombre,
      tipo_item,
      unidad_medida,
      precio_venta_actual,
      costo_promedio_ponderado,
      stock_actual,
      stock_minimo,
    } = req.body;
    if (!id_categoria || !sku || !codigo_cabys || !nombre) {
      return res.status(400).json({ error: 'id_categoria, sku, codigo_cabys y nombre son obligatorios' });
    }
    const categoria = await CategoriaOperativa.findOne({
      where: { id_categoria, id_empresa: req.user.id_empresa },
    });
    if (!categoria) return res.status(404).json({ error: 'Categoría no encontrada' });

    const item = await ItemCatalogo.create({
      id_empresa: req.user.id_empresa,
      id_categoria,
      sku,
      codigo_cabys,
      nombre,
      tipo_item: tipo_item || 'PRODUCTO',
      unidad_medida: unidad_medida || 'Unid',
      precio_venta_actual: precio_venta_actual || 0,
      costo_promedio_ponderado: costo_promedio_ponderado || 0,
      stock_actual: stock_actual || 0,
      stock_minimo: stock_minimo || 0,
    });
    return res.status(201).json(item);
  } catch (err) {
    return handleSequelizeError(res, err);
  }
};

exports.listarMovimientos = async (req, res) => {
  try {
    const movimientos = await MovimientoInventario.findAll({
      include: [
        {
          model: ItemCatalogo,
          as: 'item',
          where: { id_empresa: req.user.id_empresa },
          attributes: ['id_item', 'sku', 'nombre'],
        },
      ],
      order: [['fecha_movimiento', 'DESC']],
      limit: 100,
    });
    return res.status(200).json(movimientos);
  } catch (err) {
    return handleSequelizeError(res, err);
  }
};
