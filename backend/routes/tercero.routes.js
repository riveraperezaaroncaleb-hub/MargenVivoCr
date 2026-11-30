'use strict';

const express = require('express');
const router = express.Router();
const ctrl = require('../controllers/terceroController');
const { authenticateJWT } = require('../middlewares/authMiddleware');
const { authorizeRoles } = require('../middlewares/roleMiddleware');
const { haciendaRateLimiter } = require('../middlewares/securityMiddleware');

router.use(authenticateJWT);

router.get('/', authorizeRoles('Administrador', 'Colaborador', 'Auditor'), ctrl.listar);
router.post('/', authorizeRoles('Administrador', 'Colaborador'), ctrl.crear);
router.get(
  '/hacienda/:identificacion',
  authorizeRoles('Administrador', 'Colaborador'),
  haciendaRateLimiter,
  ctrl.validarHacienda
);

module.exports = router;
