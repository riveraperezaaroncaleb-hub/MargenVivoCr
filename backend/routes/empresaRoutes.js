'use strict';

const express = require('express');
const router = express.Router();
const ctrl = require('../controllers/empresaController');
const { requireAuth, requireRoles, enforceTenantIsolation } = require('../middlewares/authMiddleware');
const { validateIdParam, validateCreateEmpresa } = require('../middlewares/validateMiddleware');

router.use(requireAuth);

router.get('/', requireRoles('ADMIN', 'FINANZAS', 'AUDITOR'), ctrl.getAll);
router.get('/:id', validateIdParam, enforceTenantIsolation, ctrl.getById);
router.post('/', requireRoles('ADMIN'), validateCreateEmpresa, ctrl.create);
router.put('/:id', validateIdParam, requireRoles('ADMIN'), ctrl.update);
router.delete('/:id', validateIdParam, requireRoles('ADMIN'), ctrl.remove);

module.exports = router;
