'use strict';

const express = require('express');
const router = express.Router();
const ctrl = require('../controllers/dashboardController');
const { authenticateJWT } = require('../middlewares/authMiddleware');
const { authorizeRoles } = require('../middlewares/roleMiddleware');

// Solo roles internos; Cliente recibe 403.
router.get('/resumen', authenticateJWT, authorizeRoles('Administrador', 'Colaborador', 'Auditor'), ctrl.resumen);

module.exports = router;
