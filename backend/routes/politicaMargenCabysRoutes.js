'use strict';

const express = require('express');
const router = express.Router();
const ctrl = require('../controllers/politicaMargenCabysController');
const { requireAuth, requireRoles, enforceTenantIsolation } = require('../middlewares/authMiddleware');
const { validateIdParam, validateCreatePoliticaCabys } = require('../middlewares/validateMiddleware');

router.use(requireAuth, enforceTenantIsolation);

router.get('/', ctrl.getAll);
router.get('/:id', validateIdParam, ctrl.getById);
router.post('/', requireRoles('ADMIN', 'FINANZAS'), validateCreatePoliticaCabys, ctrl.create);
router.put('/:id', validateIdParam, requireRoles('ADMIN', 'FINANZAS'), ctrl.update);
router.delete('/:id', validateIdParam, requireRoles('ADMIN'), ctrl.remove);

module.exports = router;
