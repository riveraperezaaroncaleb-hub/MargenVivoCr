'use strict';

const express = require('express');
const router = express.Router();
const ctrl = require('../controllers/bitacoraAuditoriaAccesoController');
const { requireAuth, requireRoles } = require('../middlewares/authMiddleware');
const { validateIdParam } = require('../middlewares/validateMiddleware');

router.use(requireAuth);

router.get('/', requireRoles('ADMIN', 'AUDITOR'), ctrl.getAll);
router.get('/:id', validateIdParam, requireRoles('ADMIN', 'AUDITOR'), ctrl.getById);
router.post('/', requireRoles('ADMIN'), ctrl.create);

module.exports = router;
