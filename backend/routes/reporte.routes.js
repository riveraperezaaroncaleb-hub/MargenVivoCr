'use strict';

const express = require('express');
const router = express.Router();
const ctrl = require('../controllers/reporteContabilidadController');
const misCtrl = require('../controllers/misOperacionesController');
const { requireAuth, requireRoles } = require('../middlewares/authMiddleware');

router.use(requireAuth, requireRoles('Administrador', 'Colaborador', 'Auditor'));

// Solo roles internos; Cliente recibe 403.
router.get('/contabilidad-diaria', ctrl.reporteContabilidadDiario);
router.get('/mis-operaciones', misCtrl.misOperacionesContables);

module.exports = router;
