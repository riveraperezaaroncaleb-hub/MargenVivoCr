'use strict';

const express = require('express');
const router = express.Router();
const ctrl = require('../controllers/rolController');
const { requireAuth, requireRoles } = require('../middlewares/authMiddleware');
const { validateIdParam } = require('../middlewares/validateMiddleware');

router.use(requireAuth, requireRoles('Administrador'));

router.get('/', ctrl.getAll);
router.get('/:id', validateIdParam, ctrl.getById);
router.post('/', ctrl.create);
router.put('/:id', validateIdParam, ctrl.update);
router.delete('/:id', validateIdParam, ctrl.remove);

module.exports = router;
