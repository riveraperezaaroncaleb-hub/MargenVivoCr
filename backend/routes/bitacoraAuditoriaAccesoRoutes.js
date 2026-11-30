'use strict';

const express = require('express');
const router = express.Router();
const ctrl = require('../controllers/bitacoraAuditoriaAccesoController');
const { requireAuth, requireRoles } = require('../middlewares/authMiddleware');
const { validateIdParam } = require('../middlewares/validateMiddleware');

router.use(requireAuth);

router.get('/', requireRoles('Administrador', 'Auditor'), ctrl.getAll);
router.get('/:id', validateIdParam, requireRoles('Administrador', 'Auditor'), ctrl.getById);
router.post('/', requireRoles('Administrador'), ctrl.create);

module.exports = router;
