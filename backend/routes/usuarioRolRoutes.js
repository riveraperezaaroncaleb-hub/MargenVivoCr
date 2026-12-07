'use strict';

const express = require('express');
const router = express.Router();
const ctrl = require('../controllers/usuarioRolController');
const { requireAuth, requireRoles } = require('../middlewares/authMiddleware');
const { validateIdParam } = require('../middlewares/validateMiddleware');

router.use(requireAuth, requireRoles('Administrador'));

router.get('/', ctrl.getAll);
router.post('/', ctrl.assign);
router.delete('/:id', validateIdParam, ctrl.remove);

module.exports = router;
