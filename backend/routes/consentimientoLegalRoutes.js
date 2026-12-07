'use strict';

const express = require('express');
const router = express.Router();
const ctrl = require('../controllers/consentimientoLegalController');
const { requireAuth, requireRoles } = require('../middlewares/authMiddleware');
const { validateIdParam } = require('../middlewares/validateMiddleware');

router.use(requireAuth);

router.get('/', requireRoles('Administrador', 'Auditor'), ctrl.getAll);
router.get('/:id', validateIdParam, ctrl.getById);
router.post('/', ctrl.create);
router.patch('/:id/revocar', validateIdParam, ctrl.revoke);

module.exports = router;
