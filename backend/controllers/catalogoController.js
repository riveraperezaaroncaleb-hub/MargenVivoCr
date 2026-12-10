'use strict';

const {
  sequelize,
  ItemCatalogo,
  CategoriaOperativa,
  MovimientoInventario,
  GastoOperativo,
  AlertaAnomalia,
} = require('../models');
const { handleSequelizeError } = require('../utils/handleError');
const { reevaluarMargenItem } = require('../services/financeEngineService');

const CAMPOS_ORDEN_ITEM = {
  nombre: 'nombre',
  stock_actual: 'stock_actual',
  costo_promedio_ponderado: 'costo_promedio_ponderado',
  precio_venta_actual: 'precio_venta_actual',
  dias_cobertura_estimados: 'dias_cobertura_estimados',
  actualizado_en: 'actualizado_en',
};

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
    const campoOrden = CAMPOS_ORDEN_ITEM[req.query.sortBy] || 'nombre';
    const direccion = String(req.query.order || 'ASC').toUpperCase() === 'DESC' ? 'DESC' : 'ASC';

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
      order: [[campoOrden, direccion]],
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

    const skuLimpio = String(sku).trim();
    const cabysLimpio = String(codigo_cabys).trim();
    if (!/^\d{13}$/.test(cabysLimpio)) {
      return res.status(400).json({ error: 'codigo_cabys debe tener 13 dígitos' });
    }
    const existente = await ItemCatalogo.findOne({ where: { id_empresa: req.user.id_empresa, sku: skuLimpio } });
    if (existente) return res.status(409).json({ error: 'Ya existe un ítem con ese SKU en la empresa' });

    const item = await ItemCatalogo.create({
      id_empresa: req.user.id_empresa,
      id_categoria,
      sku: skuLimpio,
      codigo_cabys: cabysLimpio,
      nombre: String(nombre).trim(),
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
          attributes: ['id_item', 'sku', 'nombre', 'precio_venta_actual', 'costo_promedio_ponderado'],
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

exports.actualizarCategoria = async (req, res) => {
  try {
    const categoria = await CategoriaOperativa.findOne({
      where: { id_categoria: req.params.id, id_empresa: req.user.id_empresa },
    });
    if (!categoria) return res.status(404).json({ error: 'Categoría no encontrada' });

    const { nombre, tipo, presupuesto_mensual, umbral_desviacion_pct } = req.body;
    await categoria.update({
      nombre: nombre !== undefined ? String(nombre).trim() : categoria.nombre,
      tipo: tipo !== undefined ? tipo : categoria.tipo,
      presupuesto_mensual:
        presupuesto_mensual !== undefined ? Number(presupuesto_mensual) : categoria.presupuesto_mensual,
      umbral_desviacion_pct:
        umbral_desviacion_pct !== undefined ? Number(umbral_desviacion_pct) : categoria.umbral_desviacion_pct,
    });
    return res.status(200).json(categoria);
  } catch (err) {
    return handleSequelizeError(res, err);
  }
};

exports.eliminarCategoria = async (req, res) => {
  try {
    const categoria = await CategoriaOperativa.findOne({
      where: { id_categoria: req.params.id, id_empresa: req.user.id_empresa },
    });
    if (!categoria) return res.status(404).json({ error: 'Categoría no encontrada' });

    const [itemsEnUso, gastosEnUso] = await Promise.all([
      ItemCatalogo.count({ where: { id_categoria: categoria.id_categoria, id_empresa: req.user.id_empresa } }),
      GastoOperativo.count({ where: { id_categoria: categoria.id_categoria, id_empresa: req.user.id_empresa } }),
    ]);

    if (itemsEnUso > 0 || gastosEnUso > 0) {
      return res.status(409).json({
        error: `No se puede eliminar la categoría porque tiene ${itemsEnUso} ítem(s) y ${gastosEnUso} gasto(s) asociados.`,
      });
    }

    await categoria.destroy();
    return res.status(200).json({ message: 'Categoría eliminada correctamente' });
  } catch (err) {
    return handleSequelizeError(res, err);
  }
};

exports.actualizarItem = async (req, res) => {
  try {
    const item = await ItemCatalogo.findOne({
      where: { id_item: req.params.id, id_empresa: req.user.id_empresa },
    });
    if (!item) return res.status(404).json({ error: 'Ítem no encontrado' });

    const {
      id_categoria,
      sku,
      codigo_cabys,
      nombre,
      tipo_item,
      unidad_medida,
      precio_venta_actual,
      stock_minimo,
      activo,
    } = req.body;

    if (id_categoria !== undefined) {
      const cat = await CategoriaOperativa.findOne({
        where: { id_categoria, id_empresa: req.user.id_empresa },
      });
      if (!cat) return res.status(404).json({ error: 'Categoría no encontrada' });
    }

    const skuNuevo = sku !== undefined ? String(sku).trim() : item.sku;
    const cabysNuevo = codigo_cabys !== undefined ? String(codigo_cabys).trim() : item.codigo_cabys;
    if (codigo_cabys !== undefined && !/^d{13}$/.test(cabysNuevo)) {
      return res.status(400).json({ error: 'codigo_cabys debe tener 13 dígitos' });
    }
    if (sku !== undefined && skuNuevo !== item.sku) {
      const dup = await ItemCatalogo.findOne({ where: { id_empresa: req.user.id_empresa, sku: skuNuevo } });
      if (dup && dup.id_item !== item.id_item) return res.status(409).json({ error: 'Ya existe un ítem con ese SKU en la empresa' });
    }
    const precioAntes = Number(item.precio_venta_actual);
    await item.update({
      id_categoria: id_categoria !== undefined ? id_categoria : item.id_categoria,
      sku: skuNuevo,
      codigo_cabys: cabysNuevo,
      nombre: nombre !== undefined ? String(nombre).trim() : item.nombre,
      tipo_item: tipo_item !== undefined ? tipo_item : item.tipo_item,
      unidad_medida: unidad_medida !== undefined ? unidad_medida : item.unidad_medida,
      precio_venta_actual:
        precio_venta_actual !== undefined ? Number(precio_venta_actual) : item.precio_venta_actual,
      stock_minimo: stock_minimo !== undefined ? Number(stock_minimo) : item.stock_minimo,
      activo: activo !== undefined ? Boolean(activo) : item.activo,
    });
    if (precio_venta_actual !== undefined && Number(precio_venta_actual) !== precioAntes) {
      await reevaluarMargenItem({ id_empresa: req.user.id_empresa, id_item: item.id_item }).catch(() => null);
    }
    return res.status(200).json(item);
  } catch (err) {
    return handleSequelizeError(res, err);
  }
};

exports.eliminarItem = async (req, res) => {
  try {
    const item = await ItemCatalogo.findOne({
      where: { id_item: req.params.id, id_empresa: req.user.id_empresa },
    });
    if (!item) return res.status(404).json({ error: 'Ítem no encontrado' });

    const movimientos = await MovimientoInventario.count({
      where: { id_item: item.id_item },
    });
    if (movimientos > 0) {
      return res.status(409).json({
        error: `No se puede eliminar el ítem porque posee ${movimientos} movimiento(s) auditado(s). Puede desactivarlo en su lugar.`,
      });
    }

    await item.destroy();
    return res.status(200).json({ message: 'Ítem eliminado correctamente' });
  } catch (err) {
    return handleSequelizeError(res, err);
  }
};

exports.crearAjuste = async (req, res) => {
  const t = await sequelize.transaction();
  try {
    const { id_item, cantidad_nueva, motivo } = req.body;
    const nuevoStock = Number(cantidad_nueva);
    if (!id_item || !Number.isFinite(nuevoStock) || nuevoStock < 0 || !String(motivo || '').trim()) {
      await t.rollback();
      return res.status(400).json({
        error: 'id_item, cantidad_nueva (>= 0) y motivo son obligatorios para auditar el ajuste.',
      });
    }

    const item = await ItemCatalogo.findOne({
      where: { id_item, id_empresa: req.user.id_empresa },
      transaction: t,
      lock: t.LOCK.UPDATE,
    });
    if (!item) {
      await t.rollback();
      return res.status(404).json({ error: 'Ítem no encontrado' });
    }

    const stockAnterior = Number(item.stock_actual || 0);
    const delta = Number((nuevoStock - stockAnterior).toFixed(4));
    const costoUnitario = Number(item.costo_promedio_ponderado || 0);
    const impactoMonetario = Number((delta * costoUnitario).toFixed(2));
    const consumoDiarioBase = Math.max(Number(item.stock_minimo || 1) / 7, 0.5);
    const nuevosDiasCobertura = Math.round(nuevoStock / consumoDiarioBase);

    await item.update(
      {
        stock_actual: nuevoStock,
        dias_cobertura_estimados: nuevosDiasCobertura,
      },
      { transaction: t }
    );

    const movimiento = await MovimientoInventario.create(
      {
        id_item: item.id_item,
        id_usuario_responsable: req.user.id_usuario,
        tipo_movimiento: 'AJUSTE',
        cantidad: Math.abs(delta),
        stock_anterior: stockAnterior,
        stock_resultante: nuevoStock,
        costo_unitario_historico: costoUnitario,
        motivo: `${String(motivo).trim()} (Impacto: ₡${impactoMonetario.toLocaleString('es-CR')})`,
      },
      { transaction: t }
    );

    if (nuevoStock <= Number(item.stock_minimo || 0) || nuevosDiasCobertura < 7) {
      await AlertaAnomalia.create(
        {
          id_empresa: req.user.id_empresa,
          tipo_alerta: delta < 0 ? 'FUGA' : 'RUNWAY',
          severidad: nuevoStock === 0 ? 'ALTA' : 'MEDIA',
          entidad_referencia: 'ItemCatalogo',
          id_referencia: item.id_item,
          descripcion: `Ajuste auditado en "${item.nombre}": stock ${stockAnterior} → ${nuevoStock} (${nuevosDiasCobertura}d cobertura). Impacto: ₡${impactoMonetario.toLocaleString('es-CR')}.`,
          estado: 'ABIERTA',
        },
        { transaction: t }
      );
    }

    await t.commit();
    return res.status(201).json({
      movimiento,
      item,
      impacto_monetario: impactoMonetario,
    });
  } catch (err) {
    await t.rollback();
    return handleSequelizeError(res, err);
  }
};
