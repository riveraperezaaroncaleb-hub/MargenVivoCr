'use strict';

const express = require('express');
const router = express.Router();
const ctrl = require('../controllers/empresaController');
const reporteCtrl = require('../controllers/reporteEmpresasController');
const { requireAuth, requireRoles } = require('../middlewares/authMiddleware');
const { validateIdParam, validateCreateEmpresa } = require('../middlewares/validateMiddleware');

router.use(requireAuth);

router.get('/', requireRoles('Administrador', 'Auditor'), ctrl.getAll);
router.get('/reportes/ultimo-dia', requireRoles('Administrador', 'Auditor'), reporteCtrl.generarReporteEmpresasUltimoDia);
router.get('/:id', validateIdParam, requireRoles('Administrador', 'Auditor'), ctrl.getById);
router.post('/', requireRoles('Administrador'), validateCreateEmpresa, ctrl.create);
router.put('/:id', validateIdParam, requireRoles('Administrador'), ctrl.update);
router.delete('/:id', validateIdParam, requireRoles('Administrador'), ctrl.remove);

module.exports = router;
