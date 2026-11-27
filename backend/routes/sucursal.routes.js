'use strict';

const express = require('express');
const router = express.Router();
const ctrl = require('../controllers/sucursalController');
const { authenticateJWT } = require('../middlewares/authMiddleware');
const { authorizeRoles } = require('../middlewares/roleMiddleware');
const { validateIdParam } = require('../middlewares/validateMiddleware');

router.use(authenticateJWT);

router.get('/', authorizeRoles('Administrador', 'Colaborador', 'Auditor'), ctrl.listar);
router.post('/', authorizeRoles('Administrador'), ctrl.crear);
router.put('/:id', validateIdParam, authorizeRoles('Administrador'), ctrl.actualizar);

module.exports = router;
