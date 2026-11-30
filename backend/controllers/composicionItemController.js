'use strict';

const { ComposicionItem, ItemCatalogo } = require('../models');
const { handleSequelizeError } = require('../utils/handleError');

exports.listarPorPadre = async (req, res) => {
  try {
    const itemPadre = await ItemCatalogo.findOne({
      where: { id_item: req.params.itemPadreId, id_empresa: req.user.id_empresa },
    });
    if (!itemPadre) return res.status(404).json({ error: 'Ítem padre no encontrado' });

    const receta = await ComposicionItem.findAll({
      where: { item_padre_id: itemPadre.id_item },
      include: [
        {
          model: ItemCatalogo,
          as: 'itemInsumo',
          where: { id_empresa: req.user.id_empresa },
          attributes: ['id_item', 'sku', 'nombre', 'costo_promedio_ponderado', 'stock_actual'],
        },
      ],
    });
    return res.status(200).json(receta);
  } catch (err) {
    return handleSequelizeError(res, err);
  }
};

exports.crear = async (req, res) => {
  try {
    const { item_padre_id, item_insumo_id, cantidad_requerida, unidad_medida } = req.body;
    if (!item_padre_id || !item_insumo_id || !cantidad_requerida || !unidad_medida) {
      return res.status(400).json({
        error: 'item_padre_id, item_insumo_id, cantidad_requerida y unidad_medida son obligatorios',
      });
    }
    if (Number(item_padre_id) === Number(item_insumo_id)) {
      return res.status(400).json({ error: 'Un ítem no puede ser insumo de sí mismo' });
    }

    const [padre, insumo] = await Promise.all([
      ItemCatalogo.findOne({ where: { id_item: item_padre_id, id_empresa: req.user.id_empresa } }),
      ItemCatalogo.findOne({ where: { id_item: item_insumo_id, id_empresa: req.user.id_empresa } }),
    ]);
    if (!padre || !insumo) {
      return res.status(404).json({ error: 'Ítem padre o insumo no encontrado en la empresa' });
    }

    const nueva = await ComposicionItem.create({
      item_padre_id,
      item_insumo_id,
      cantidad_requerida,
      unidad_medida,
    });
    return res.status(201).json(nueva);
  } catch (err) {
    return handleSequelizeError(res, err);
  }
};

exports.eliminar = async (req, res) => {
  try {
    const comp = await ComposicionItem.findByPk(req.params.id, {
      include: [{ model: ItemCatalogo, as: 'itemPadre', where: { id_empresa: req.user.id_empresa } }],
    });
    if (!comp) return res.status(404).json({ error: 'Composición no encontrada' });

    await comp.destroy();
    return res.status(200).json({ message: 'Insumo removido de la composición' });
  } catch (err) {
    return handleSequelizeError(res, err);
  }
};
