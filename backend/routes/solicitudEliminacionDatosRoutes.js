'use strict';

const express = require('express');
const router = express.Router();
const ctrl = require('../controllers/solicitudEliminacionDatosController');
const { requireAuth, requireRoles } = require('../middlewares/authMiddleware');
const { validateIdParam } = require('../middlewares/validateMiddleware');

router.use(requireAuth);

router.get('/', requireRoles('Administrador', 'Auditor'), ctrl.getAll);
router.get('/:id', validateIdParam, ctrl.getById);
router.post('/', ctrl.create);
router.patch('/:id/resolver', validateIdParam, requireRoles('Administrador'), ctrl.resolve);

module.exports = router;
