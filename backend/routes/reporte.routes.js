'use strict';

const express = require('express');
const router = express.Router();
const ctrl = require('../controllers/reporteContabilidadController');
const misCtrl = require('../controllers/misOperacionesController');
const { requireAuth } = require('../middlewares/authMiddleware');

router.use(requireAuth);

// Todos los roles autenticados: el controlador filtra por rol y por empresa del token
router.get('/contabilidad-diaria', ctrl.reporteContabilidadDiario);
router.get('/mis-operaciones', misCtrl.misOperacionesContables);

module.exports = router;
