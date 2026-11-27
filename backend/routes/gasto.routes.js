'use strict';

const express = require('express');
const router = express.Router();
const ctrl = require('../controllers/gastoController');
const { authenticateJWT } = require('../middlewares/authMiddleware');
const { authorizeRoles } = require('../middlewares/roleMiddleware');

router.use(authenticateJWT);

router.get('/', authorizeRoles('Administrador', 'Colaborador', 'Auditor'), ctrl.listar);
router.post('/', authorizeRoles('Administrador', 'Colaborador'), ctrl.crear);

module.exports = router;
