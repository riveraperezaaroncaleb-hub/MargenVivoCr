'use strict';

const express = require('express');
const router = express.Router();
const ctrl = require('../controllers/politicaMargenCabysController');
const { requireAuth, requireRoles, enforceTenantIsolation } = require('../middlewares/authMiddleware');
const { validateIdParam, validateCreatePoliticaCabys } = require('../middlewares/validateMiddleware');

router.use(requireAuth);

router.get('/', enforceTenantIsolation, ctrl.getAll);
router.get('/:id', validateIdParam, ctrl.getById);
router.post('/', requireRoles('Administrador', 'Colaborador'), enforceTenantIsolation, validateCreatePoliticaCabys, ctrl.create);
router.put('/:id', validateIdParam, requireRoles('Administrador', 'Colaborador'), ctrl.update);
router.delete('/:id', validateIdParam, requireRoles('Administrador'), ctrl.remove);

module.exports = router;
