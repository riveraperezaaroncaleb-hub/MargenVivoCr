'use strict';

const express = require('express');
const router = express.Router();
const { obtenerTipoCambioActual } = require('../services/bccrService');
const { authenticateJWT } = require('../middlewares/authMiddleware');

router.get('/tipo-cambio', authenticateJWT, async (req, res) => {
  try {
    const indicador = await obtenerTipoCambioActual(req.user.id_empresa);
    return res.status(200).json(indicador);
  } catch (err) {
    return res.status(500).json({ error: 'No se pudo obtener el tipo de cambio BCCR' });
  }
});

module.exports = router;
