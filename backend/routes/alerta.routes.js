'use strict';

const express = require('express');
const router = express.Router();
const ctrl = require('../controllers/alertaController');
const { authenticateJWT } = require('../middlewares/authMiddleware');
const { authorizeRoles } = require('../middlewares/roleMiddleware');
const { validateIdParam } = require('../middlewares/validateMiddleware');

router.use(authenticateJWT);

router.get('/', authorizeRoles('Administrador', 'Colaborador', 'Auditor'), ctrl.listar);
router.patch('/:id/resolver', validateIdParam, authorizeRoles('Administrador', 'Colaborador'), ctrl.resolver);

module.exports = router;
