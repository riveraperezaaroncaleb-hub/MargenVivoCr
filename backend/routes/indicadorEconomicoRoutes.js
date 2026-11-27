'use strict';

const express = require('express');
const router = express.Router();
const ctrl = require('../controllers/indicadorEconomicoController');
const { requireAuth, requireRoles } = require('../middlewares/authMiddleware');
const { validateIdParam } = require('../middlewares/validateMiddleware');

router.use(requireAuth);

router.get('/', ctrl.getAll);
router.get('/:id', validateIdParam, ctrl.getById);
router.post('/', requireRoles('ADMIN', 'FINANZAS'), ctrl.create);
router.put('/:id', validateIdParam, requireRoles('ADMIN', 'FINANZAS'), ctrl.update);
router.delete('/:id', validateIdParam, requireRoles('ADMIN'), ctrl.remove);

module.exports = router;
