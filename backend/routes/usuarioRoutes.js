'use strict';

const express = require('express');
const router = express.Router();
const ctrl = require('../controllers/usuarioController');
const { requireAuth, requireRoles, enforceTenantIsolation } = require('../middlewares/authMiddleware');
const { validateIdParam, validateCreateUsuario } = require('../middlewares/validateMiddleware');

router.use(requireAuth);

router.get('/', requireRoles('Administrador', 'Auditor'), ctrl.getAll);
router.get('/:id', validateIdParam, ctrl.getById);
router.post('/', requireRoles('Administrador'), enforceTenantIsolation, validateCreateUsuario, ctrl.create);
router.put('/:id', validateIdParam, ctrl.update);
router.delete('/:id', validateIdParam, requireRoles('Administrador'), ctrl.remove);

module.exports = router;
