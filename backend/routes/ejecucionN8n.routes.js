'use strict';

const express = require('express');
const router = express.Router();
const ctrl = require('../controllers/ejecucionN8nController');
const { authenticateJWT } = require('../middlewares/authMiddleware');
const { authorizeRoles } = require('../middlewares/roleMiddleware');

router.use(authenticateJWT);

router.get('/workflows', authorizeRoles('Administrador', 'Auditor'), ctrl.listarWorkflows);
router.get('/workflows/:codigo', authorizeRoles('Administrador', 'Auditor'), ctrl.obtenerWorkflow);
router.get('/', authorizeRoles('Administrador', 'Auditor'), ctrl.listar);
router.post('/', authorizeRoles('Administrador', 'Colaborador'), ctrl.registrar);

module.exports = router;
